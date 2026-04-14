# Timeline Viewer

An interactive trace/profiling timeline editor — inspired by [Langfuse](https://langfuse.com) and [Perfetto](https://perfetto.dev). Import traces from JSON, drag spans to reposition them, resize by dragging edges, and click any span to edit its details.

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The app loads with a built-in sample trace. Drag a `.json` file onto the window (or use **Import**) to load your own data.

---

## JSON Import Format

The file is a single JSON object with two keys: `lanes` and `spans`.

> **Times are relative (ms):** `startMs: 0` = timeline origin. `startMs: 1000` = 1000ms later. No Unix timestamps.

### Full Schema

```json
{
  "lanes": [
    { "id": "lane-1", "label": "HTTP",   "order": 0 },
    { "id": "lane-2", "label": "LLM",    "order": 1 }
  ],
  "spans": [
    {
      "id":       "span-1",
      "label":    "User Request",
      "startMs":  0,
      "endMs":    3200,
      "laneId":   "lane-1",
      "color":    "#678fff",
      "category": "http",
      "parentId": null,
      "metadata": { "method": "POST", "path": "/api/chat" }
    }
  ]
}
```

### Span fields

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | `string` | **Yes** | Unique identifier |
| `label` | `string` | **Yes** | Display label |
| `startMs` | `number` | **Yes** | Start relative to timeline origin (ms) |
| `endMs` | `number` | **Yes** | End relative to timeline origin (ms) |
| `laneId` | `string` | **Yes** | Which lane this span belongs to |
| `color` | `string` | No | Hex color, e.g. `"#678fff"` |
| `category` | `string` | No | Used for color-keying |
| `parentId` | `string` | No | Parent span id for hierarchical nesting |
| `metadata` | `object` | No | Arbitrary key/value data |

### Lane fields

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | `string` | **Yes** | Unique lane identifier |
| `label` | `string` | **Yes** | Display label in the sidebar |
| `order` | `number` | **Yes** | Sort order (0 = top lane) |

### Minimal JSON (just spans, lanes are inferred)

If you export a flat array of spans only, lanes are auto-created from unique `laneId` values:

```json
[
  { "id": "a", "label": "My Span", "startMs": 0, "endMs": 1000, "laneId": "lane-1" }
]
```

### Supported Categories & Colors

| Category | Color |
|---|---|
| `llm` | Violet `#a78bfa` |
| `openai` | Emerald `#34d399` |
| `anthropic` | Blue `#678fff` |
| `http` | Cyan `#22d3ee` |
| `database` / `db` / `sql` | Orange `#fb923c` |
| `render` / `frontend` | Pink `#f472b6` |
| `backend` | Green `#34d399` |
| `auth` | Yellow `#facc15` |
| `cache` | Mint `#86efac` |
| `queue` | Rose `#fb7185` |
| `infra` | Sky `#93c5fd` |

If no category or color is set, colors are auto-assigned from a 12-color palette.

---

## Interactions

| Action | How |
|---|---|
| **Move a span** | Drag the span body |
| **Resize a span** | Drag the left or right edge handle |
| **Edit a span** | Double-click the span body, or hover then press **E** |
| **Add a span** | Right-click on any lane → "Add span here" |
| **Move a span to a different lane** | Edit modal → Lane dropdown |
| **Edit a lane** | Click the lane label in the sidebar |
| **Add a lane** | Click **+ Add Lane** below the last lane row |
| **Delete a lane** | Edit lane modal → Delete Lane |
| **Pan the timeline** | Scroll horizontally |
| **Zoom** | `Ctrl`/`Cmd` + scroll, or toolbar +/− buttons |
| **Fit all spans** | **Fit All** button |
| **Import JSON** | Drag a `.json` file onto the window, or click **Import** |
| **Export JSON** | **Export** button — downloads `{ lanes, spans }` file |
| **Reset** | **Reset** restores the sample data |

---

## Tech Stack

- **React 18** with TypeScript
- **Vite 5** for dev server and build
- **CSS Modules** for scoped styling
- **Playwright** for E2E testing

---

## Building

```bash
npm run build    # production build → dist/
npm run preview  # preview the production build locally
```

---

## Project Structure

```
src/
├── main.tsx               # Entry point
├── App.tsx                # Root component, wires all state + interactions
├── schema.ts              # Types: TimelineSpan, Lane, Palette
├── components/
│   ├── CommandBar.tsx      # Command palette (search, shortcuts)
│   ├── ImportExportBar.tsx # Import/export toolbar
│   ├── LaneEditModal.tsx   # Edit lane label / delete lane
│   ├── SpanEditModal.tsx   # Click-to-edit span dialog
│   ├── TimelineLane.tsx   # Single lane row
│   ├── TimelineSpan.tsx   # Draggable/resizable span bar + tooltip
│   ├── TimelineView.tsx    # Scrollable canvas + sticky time-axis ruler
│   ├── ToastContainer.tsx  # Notification toasts
│   └── Toolbar.tsx         # Top bar
├── hooks/
│   ├── useDragSpan.ts      # Drag-move logic
│   ├── useResizeSpan.ts     # Edge-resize logic
│   ├── useTimelineState.ts  # Central state (spans, lanes, zoom, CRUD)
│   └── useZoom.ts          # Wheel zoom handler
├── utils/
│   ├── format.ts           # Timestamp/duration formatting, tick generation
│   └── time.ts             # Auto-color, lane grouping, fit-all
├── data/
│   └── sample.ts           # Built-in sample trace data
└── styles/
    ├── vars.css            # CSS custom properties
    └── *.module.css        # Component styles
```