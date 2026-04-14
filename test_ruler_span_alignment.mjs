/**
 * test_ruler_span_alignment.mjs
 * Tests: Do ruler tick marks align with span start positions?
 *   - Initial (no scroll)
 *   - After scrolling canvas 500px right
 */
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.setViewportSize({ width: 1400, height: 900 });
await page.goto('http://localhost:5174', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);

// ── TEST 1: Initial state (no scroll) ───────────────────────────
const initial = await page.evaluate(() => {
  // rulerInner: the inner div (position:relative, overflow:hidden) inside rulerContainer
  const rulerInner = document.querySelector('[class*="_rulerContainer_"] > div');
  const canvas = document.querySelector('[class*="_canvas_"]');
  if (!rulerInner || !canvas) return { error: `Missing elements: rulerInner=${!!rulerInner} canvas=${!!canvas}` };

  // Ticks: bare 1px-width divs (the vertical lines)
  const allTicks = Array.from(rulerInner.querySelectorAll(':scope > div')).filter(el =>
    window.getComputedStyle(el).position === 'absolute' &&
    window.getComputedStyle(el).width.replace('px','') <= 2
  );

  // Tick labels: separate <span> siblings with fontSize: 10
  const labelSpans = Array.from(rulerInner.querySelectorAll(':scope > span'));

  // Match ticks to labels by matching left position
  const ticks = allTicks.map(tick => {
    const tickLeft = Math.round(parseFloat(window.getComputedStyle(tick).left));
    const label = labelSpans.find(lbl => {
      const lblLeft = Math.round(parseFloat(window.getComputedStyle(lbl).left));
      return lblLeft === tickLeft;
    });
    return {
      left: tickLeft,
      label: label?.textContent || '',
      relRuler: Math.round(tick.getBoundingClientRect().left - rulerInner.getBoundingClientRect().left),
    };
  }).filter(t => t.label); // drop minor ticks without labels

  // Spans: any element with _span_ class
  const spans = Array.from(document.querySelectorAll('[class*="_span_"]')).map(el => ({
    label: el.querySelector('span')?.textContent?.trim().substring(0, 20) || '',
    relCanvas: Math.round(el.getBoundingClientRect().left - canvas.getBoundingClientRect().left),
  }));

  return { ticks, spans, canvasScrollLeft: canvas.scrollLeft };
});

console.log('=== TEST 1: INITIAL STATE (no scroll) ===');
if (initial.error) { console.log(`  ERROR: ${initial.error}`); }
else {
  console.log(`  Canvas scrollLeft: ${initial.canvasScrollLeft}`);
  const tick0 = initial.ticks.find(t => t.label === '0ms');
  const tick200 = initial.ticks.find(t => t.label === '200ms');
  const span0 = initial.spans.find(s => s.label === 'User Request'); // starts at 0ms

  console.log(`  "0ms" tick relRuler: ${tick0?.relRuler}px  |  "User Request" relCanvas: ${span0?.relCanvas}px`);
  const diff0 = Math.abs((tick0?.relRuler ?? 0) - (span0?.relCanvas ?? 0));
  console.log(`  Diff at 0ms: ${diff0}px  ${diff0 <= 2 ? '✓ OK' : '✗ MISMATCH'}`);

  // "LLM Call" starts at 220ms, tick at 200ms should be near it
  const llm = initial.spans.find(s => s.label === 'LLM Call');
  const tick200_val = initial.ticks.find(t => t.label === '200ms');
  if (llm && tick200) {
    console.log(`  "200ms" tick relRuler: ${tick200.relRuler}px  |  "LLM Call" relCanvas: ${llm.relCanvas}px`);
    const diff = Math.abs(tick200.relRuler - llm.relCanvas);
    console.log(`  Diff at 200ms vs "LLM Call" (220ms): ${diff}px  ${diff <= 10 ? '✓ OK (within 20ms)' : '✗ CHECK'}`);
  }
}

// ── TEST 2: After scrolling canvas ──────────────────────────────
console.log('\n=== TEST 2: AFTER SCROLLING CANVAS 500px ===');
await page.evaluate(() => {
  const canvas = document.querySelector('[class*="canvas"]');
  if (canvas) canvas.scrollLeft = 500;
});
await page.waitForTimeout(300);

const afterScroll = await page.evaluate(() => {
  const rulerInner = document.querySelector('[class*="_rulerContainer_"] > div');
  const canvas = document.querySelector('[class*="_canvas_"]');
  if (!rulerInner || !canvas) return { error: `Missing elements: rulerInner=${!!rulerInner} canvas=${!!canvas}` };

  const canvasScrollLeft = canvas.scrollLeft;

  // Ticks: bare 1px-width divs (the vertical lines), matched to sibling <span> labels by left position
  const allTicks = Array.from(rulerInner.querySelectorAll(':scope > div')).filter(el =>
    window.getComputedStyle(el).position === 'absolute' &&
    parseFloat(window.getComputedStyle(el).width) <= 2
  );
  const labelSpans = Array.from(rulerInner.querySelectorAll(':scope > span'));
  const ticks = allTicks.map(tick => {
    const tickLeft = Math.round(parseFloat(window.getComputedStyle(tick).left));
    const label = labelSpans.find(lbl => {
      const lblLeft = Math.round(parseFloat(window.getComputedStyle(lbl).left));
      return lblLeft === tickLeft;
    });
    return {
      left: tickLeft,
      label: label?.textContent || '',
      viewportLeft: Math.round(tick.getBoundingClientRect().left),
    };
  }).filter(t => t.label);

  // Spans: inside lanesWrapper (moves with canvas)
  const spans = Array.from(document.querySelectorAll('[class*="_span_"]')).slice(0, 3).map(el => ({
    label: el.querySelector('span')?.textContent?.trim().substring(0, 20) || '',
    viewportLeft: Math.round(el.getBoundingClientRect().left),
    relCanvas: Math.round(el.getBoundingClientRect().left - canvas.getBoundingClientRect().left),
  }));

  return { canvasScrollLeft, ticks, spans };
});

if (afterScroll.error) {
  console.log(`  ERROR: ${afterScroll.error}`);
} else {
  console.log(`  Canvas scrollLeft: ${afterScroll.canvasScrollLeft}`);
  const tick0 = afterScroll.ticks.find(t => t.label === '0ms');
  const span0 = afterScroll.spans.find(s => s.label === 'User Request');

  console.log(`  "0ms" tick viewport: ${tick0?.viewportLeft}px (stays fixed — ruler overflow:hidden)`);
  console.log(`  "User Request" viewport: ${span0?.viewportLeft}px (moves with canvas)`);
  console.log(`  "User Request" relCanvas: ${span0?.relCanvas}px (should = 0 if spans don't move relative to canvas)`);

  if (tick0 && span0) {
    const misalign = Math.abs(tick0.viewportLeft - span0.viewportLeft);
    console.log(`  Misalignment: ${misalign}px  ${misalign <= 2 ? '✓ OK — shared scroll container works!' : '✗ BROKEN — separate scroll contexts'}`);
    if (misalign > 2) {
      console.log('  FIX NEEDED: Wrap ruler and lanes in a shared horizontal scroll container');
    }
  }

  // relCanvas should be ~0 for "User Request" since spans are inside the scrolling canvas
  const llm = afterScroll.spans.find(s => s.label === 'LLM Call');
  const tick200 = afterScroll.ticks.find(t => t.label === '200ms');
  if (llm && tick200) {
    console.log(`  "200ms" tick viewport: ${tick200.viewportLeft}px`);
    console.log(`  "LLM Call" (220ms) viewport: ${llm.viewportLeft}px relCanvas: ${llm.relCanvas}px`);
    const diff = Math.abs(tick200.viewportLeft - llm.viewportLeft);
    console.log(`  Diff at 200ms tick vs LLM Call (220ms): ${diff}px`);
  }
}

await browser.close();
console.log('\nDone.');
