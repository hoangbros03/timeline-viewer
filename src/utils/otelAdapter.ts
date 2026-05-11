/**
 * OpenTelemetry (OTLP) trace adapter.
 *
 * Converts OpenTelemetry JSON format to the timeline viewer's internal
 * { lanes: Lane[], spans: TimelineSpan[] } format.
 *
 * Supports both direct OTLP JSON (resourceSpans array) and the
 * Jaeger-to-OTel conversion envelope format.
 */

import type { TimelineSpan, Lane } from '../schema';

// ─── OTel type definitions ────────────────────────────────────────────────

interface OtelSpan {
  traceId: string;
  spanId: string;
  name: string;
  kind: 0 | 1 | 2 | 3 | 4; // Unspecified=0, Server=1, Client=2, Producer=3, Consumer=4
  startTimeUnixNano: string; // nanoseconds as string
  endTimeUnixNano: string;
  parentSpanId: string;
  attributes?: OtelKeyValue[];
  status?: { code: number; message?: string };
  // Jaeger / Zipkin converted format
  scopeSpans?: Array<{
    scope?: { name?: string; version?: string; attributes?: OtelKeyValue[] };
    spans: OtelSpan[];
  }>;
}

interface OtelKeyValue {
  key: string;
  value: unknown;
}

interface OtelResource {
  attributes?: OtelKeyValue[];
}

interface OtelResourceSpan {
  resource?: OtelResource;
  scopeSpans?: Array<{
    scope?: { name?: string; version?: string; attributes?: OtelKeyValue[] };
    spans: OtelSpan[];
  }>;
  // Direct spans (no scope nesting) — some exporters flatten this
  spans?: OtelSpan[];
}

// ─── Normalize helpers ─────────────────────────────────────────────────────

function getAttr(attrs: OtelKeyValue[] | undefined, key: string): string | undefined {
  if (!attrs) return undefined;
  const found = attrs.find((a) => a.key === key);
  if (found === undefined) return undefined;
  if (typeof found.value === 'string') return found.value;
  if (typeof found.value === 'number') return String(found.value);
  return String(found.value ?? '');
}

/** Extract service.name from resource attributes. */
function getServiceName(resource: OtelResource | undefined): string {
  const attrs = resource?.attributes;
  return (
    getAttr(attrs, 'service.name') ||
    getAttr(attrs, 'service.name_override') ||
    getAttr(attrs, 'service.name (deprecated)') ||
    'unknown'
  );
}

/** Get scope name (plugin / instrumentation library name). */
function getScopeName(scope: { name?: string; version?: string; attributes?: OtelKeyValue[] } | undefined): string {
  return getAttr(scope?.attributes, 'instrumentation.name') || scope?.name || 'app';
}

// ─── Format detection ──────────────────────────────────────────────────────

export type DetectedFormat = 'otlp' | 'native' | 'unknown';

export interface ImportResult {
  format: DetectedFormat;
  lanes: Lane[];
  spans: TimelineSpan[];
  warning?: string;
}

const NANOS_PER_MS = 1_000_000;

/**
 * Detect whether the parsed JSON is OTLP format.
 * Checks for the presence of `resourceSpans` (OTLP) or `data` envelope (Jaeger->OTel).
 */
export function detectOtelFormat(data: unknown): DetectedFormat {
  if (!data || typeof data !== 'object') return 'unknown';

  // OTLP JSON — array of resourceSpans
  if (Array.isArray(data) && 'resourceSpans' in (data[0] as object | undefined)!) return 'otlp';

  // OTLP JSON — single object with resourceSpans
  if ('resourceSpans' in data) return 'otlp';

  // Jaeger agent / collector envelope: { "data": [...], "instrumentationLibrarySpans": [...] }
  if ('data' in data && Array.isArray((data as { data: unknown }).data)) return 'otlp';

  // Native format — check for our internal fields
  const d = data as Record<string, unknown>;
  if (d && ('lanes' in d || 'spans' in d || Array.isArray(d))) return 'native';

  return 'unknown';
}

/**
 * Convert OTLP trace JSON to the timeline viewer's internal format.
 */
function convertOtlp(data: unknown): ImportResult {
  let resourceSpans: OtelResourceSpan[] = [];

  if (Array.isArray(data)) {
    resourceSpans = data as OtelResourceSpan[];
  } else if (typeof data === 'object' && data !== null) {
    const obj = data as Record<string, unknown>;
    if ('resourceSpans' in obj) {
      resourceSpans = (obj.resourceSpans as OtelResourceSpan[]) ?? [];
    } else if ('data' in obj) {
      // Jaeger-style envelope
      resourceSpans = (obj.data as OtelResourceSpan[]) ?? [];
    }
  }

  if (!resourceSpans.length) {
    throw new Error('No resourceSpans found in OTel JSON');
  }

  const lanesByKey = new Map<string, Lane>();
  const spansOut: TimelineSpan[] = [];
  let spanIndex = 0;

  // Collect all spans with their service context
  interface SpanEntry {
    span: OtelSpan;
    serviceName: string;
    scopeName: string;
    traceStartNs: bigint;
  }
  const allSpans: SpanEntry[] = [];

  for (const rs of resourceSpans) {
    const serviceName = getServiceName(rs.resource);

    const scopeSpansList = rs.scopeSpans ?? [];
    for (const ss of scopeSpansList) {
      const scopeName = getScopeName(ss.scope);
      const spans: OtelSpan[] = ss.spans ?? [];

      if (!spans.length) continue;

      // Find trace start time (earliest span start) for relative ms calculation
      let traceStartNs = BigInt('9999999999999999');
      for (const s of spans) {
        const startNs = BigInt(s.startTimeUnixNano ?? '0');
        if (startNs < traceStartNs) traceStartNs = startNs;
      }

      for (const span of spans) {
        allSpans.push({ span, serviceName, scopeName, traceStartNs });
      }
    }

    // Handle direct spans (no scope nesting)
    const directSpans: OtelSpan[] = rs.spans ?? [];
    if (directSpans.length && !rs.scopeSpans?.length) {
      let traceStartNs = BigInt('9999999999999999');
      for (const s of directSpans) {
        const startNs = BigInt(s.startTimeUnixNano ?? '0');
        if (startNs < traceStartNs) traceStartNs = startNs;
      }
      for (const span of directSpans) {
        allSpans.push({ span, serviceName, scopeName: getScopeName(undefined), traceStartNs });
      }
    }
  }

  if (!allSpans.length) {
    throw new Error('No spans found in OTel trace');
  }

  // Build lanes from service names + optional scope partitioning
  // Group by service (and optionally by instrumentation library)
  // We'll create lanes from service.name, and use scopeName as a category label
  const serviceLanes = new Map<string, string>(); // serviceName → laneId
  let laneOrder = 0;

  for (const { serviceName } of allSpans) {
    if (!serviceLanes.has(serviceName)) {
      const laneId = `lane-${laneOrder++}`;
      serviceLanes.set(serviceName, laneId);
      lanesByKey.set(laneId, {
        id: laneId,
        label: serviceName,
        order: laneOrder - 1,
      });
    }
  }

  // Convert each OTel span
  for (const { span, serviceName, scopeName, traceStartNs } of allSpans) {
    const startNs = BigInt(span.startTimeUnixNano ?? '0');
    const endNs = BigInt(span.endTimeUnixNano ?? '0');
    const startMs = Number(startNs - traceStartNs) / NANOS_PER_MS;
    const endMs = Number(endNs - traceStartNs) / NANOS_PER_MS;

    if (endMs <= startMs) continue; // skip zero/negative duration spans

    const laneId = serviceLanes.get(serviceName) ?? 'lane-0';

    // Build metadata from OTel attributes
    const attrs = span.attributes ?? [];
    const metadata: Record<string, unknown> = {};

    for (const attr of attrs) {
      metadata[attr.key] = attr.value;
    }

    // Add OTel-specific metadata
    metadata['_otel.traceId'] = span.traceId;
    metadata['_otel.spanId'] = span.spanId;
    metadata['_otel.service'] = serviceName;
    metadata['_otel.scope'] = scopeName;
    if (span.status?.code !== undefined && span.status.code !== 0) {
      metadata['_otel.statusCode'] = span.status.code;
      metadata['_otel.statusMessage'] = span.status.message ?? '';
    }

    // Determine category from span.kind and OTel attributes
    const kindLabels = ['', 'server', 'client', 'producer', 'consumer'];
    const kind = span.kind ?? 0;

    let category = metadata['db.system'] as string;
    if (!category && metadata['http.target']) category = 'http';
    else if (!category && metadata['rpc.system']) category = 'rpc';
    else if (!category && metadata['messaging.system']) category = 'messaging';
    else if (!category && kindLabels[kind]) category = kindLabels[kind];
    else if (!category) category = 'otel';

    // Detect LLM spans
    if (
      (metadata['gen_ai.system'] as string) ||
      (metadata['llm.system'] as string) ||
      scopeName.toLowerCase().includes('genai') ||
      scopeName.toLowerCase().includes('openai') ||
      scopeName.toLowerCase().includes('anthropic') ||
      scopeName.toLowerCase().includes('llm')
    ) {
      category = 'llm';
    }

    spansOut.push({
      id: span.spanId,
      label: span.name,
      startMs: Math.max(0, startMs),
      endMs,
      laneId,
      category,
      metadata,
    });
    spanIndex++;
  }

  const warnings: string[] = [];
  if (spansOut.length > 1000) {
    warnings.push(`Large trace: ${spansOut.length} spans imported. Performance may degrade with >2000 spans.`);
  }

  return {
    format: 'otlp',
    lanes: [...lanesByKey.values()].sort((a, b) => a.order - b.order),
    spans: spansOut,
    warning: warnings.join(' ') || undefined,
  };
}

/**
 * Main entry point: parse and convert any JSON string to internal format.
 * Returns the detected format and converted data, or throws on failure.
 */
export function adaptJson(jsonString: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid JSON — could not parse input');
  }

  if (!data) throw new Error('Empty JSON input');

  const format = detectOtelFormat(data);

  if (format === 'otlp') {
    const result = convertOtlp(data);
    return result;
  }

  // Fall through to native format — return as-is via the lanes+spans structure
  // This maintains backward compatibility with the existing importSpans logic
  return { format: 'native', lanes: [], spans: [] };
}