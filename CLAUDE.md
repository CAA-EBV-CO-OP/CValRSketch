# CLAUDE.md — Developer Notes

This file briefs AI assistants and contributors on how to work in this codebase. Read before making changes.

---

## 1. Project Overview

CValRSketch is a vanilla-JavaScript web application split across two files:
- `index.html` — the desktop UI (formerly `sketch_walker.html`; a stub at that old path redirects).
- `core.js` — pure logic shared by the desktop UI and the upcoming `m/index.html` mobile UI. No DOM access, no global state; functions take everything they need as arguments.

There is no build pipeline, no package manager, no server-side component, and no external runtime dependencies. `core.js` is loaded via a plain `<script src="core.js">` tag from each HTML page.

Any architectural change beyond editing that single file (e.g. splitting into multiple files, adding a build step, introducing a framework or library) requires explicit approval from the project owner before proceeding.

---

## 2. Project Structure

```
.
├── index.html             ← desktop UI (canonical entry)
├── core.js                ← shared pure logic (parsing, geometry, edit ops)
├── floorplan.js           ← floor plan detail (interior walls, doors, room names, stairs): pure logic, plain script
├── lidar-import.mjs       ← CValRScan LiDAR scan import (.cvalrscan.json); lazy-loaded ES module
├── pdf-import.mjs         ← floor-plan PDF import (format profiles + tracing); lazy-loaded ES module
├── vendor/pdfjs/          ← Mozilla PDF.js (Apache-2.0), vendored unmodified; loaded only on PDF import
├── m/index.html           ← mobile-first touch UI
├── m/manifest.webmanifest ← mobile PWA manifest
├── sketch_walker.html     ← redirect stub for legacy URL
├── README.md
├── CHANGELOG.md
├── VERSION.md
├── CLAUDE.md            ← this file
├── CONTRIBUTING.md
├── LICENSE              ← AGPL-3.0
└── .gitignore
```

---

## 3. Code Layout Inside index.html

The single `<script>` block (approximately 2400 lines) is divided by `// ===== banner comments`. Major sections in order:

**CONFIGURATION** — `TYPES` (area type metadata: fill colour, dashed flag, label), `DIR_BASE` (direction → degrees), `SETTINGS_DEFAULTS`.

**STATE** — the single `state` object. Contains `segments`, `shapes`, `floors`, `activeFloor`, `selection`, `mode`, `nextShapeId`, `startPoint`, `preview`, `splitSelection`, `undoStack`, `redoStack`, `annotations`, `offsetPick`, `fenceDraw`, `fenceSelection`, `subject`, `subtitle`, `settings`. Also `viewTransform` (module-level snapshot of the most recent `fitView` output, used for screen↔world conversion outside `render()`).

**PARSING & FORMATTING** — `parseLength`, `parseSegment` (walk-mode input), `formatLength`, `headingDeg`, `findAlignedCandidates`, ray-cast helpers.

**EDIT OPERATIONS** — `setWallLength`, `moveWallByVector`, `moveVertexByVector`, `insertVertexOnWall`, `deleteVertex`, `syncClosure`, `rebuildSegments`.

**RENDER** — `fitView`, `render`, `renderShape`, `renderInProgress`, `renderAnnotations`, `renderFence`, `pathPoints`. All SVG element creation goes through `addEl(tag, attrs, text)`.

**SIDEBAR** — `renderSidebar`, `sidebarWalk`, `sidebarEdit`, `sidebarSplit`, `sidebarFence`, `sidebarOffsets`, `sidebarShapes`, `sidebarTotals`. Events delegated via `[data-act]` attributes routed through `sidebarAction`.

**WALK MODE COMMANDS** — `addCmd`, `closeShape`, `cancelShape`, `commitWalkPreview`.

**EDIT/SPLIT MODE COMMANDS** — `applyLengthEdit`, `moveSelectedWall`, `applyShapeEdit`, `copySelectedShape`, `confirmSplitProject`.

**OFFSET ANNOTATION TOOL** — `startOffsetPick`, `handleOffsetPick`, `removeAnnotation`, `clearAnnotations`, `formatGapBreakdown`.

**FENCE TOOL** — `screenToWorld`, `fenceMouseDown/Move/Up`, `finalizeFenceSelection`, `applyGroupMove`, `clearFenceSelection`.

**MODAL & SETTINGS** — `openSettings`, `applySettings`, `saveSettings`.

**EXPORT** — `EXPORT_PAGE_SIZES`, `svgForExport` (outer page SVG + nested canvas SVG), `exportSVG`, `exportPNG`.

**SAVE/LOAD** — `saveJSON`, load handler, `snapshotState`, `restoreState`, `pushUndo`, `undoHistory`, `redoHistory`.

**EVENT WIRING** — sidebar click delegation, SVG mouse handlers, global keyboard handler, IIFEs for floor-bar slider and subject input.

---

## 4. Critical Rules and Gotchas

### 4.1 Syntax Errors Kill the Entire Script

A single syntax error (missing parenthesis, mismatched brace, stray comma) silently prevents all event listeners from registering. The app appears frozen on reload — buttons, keyboard shortcuts, and even the file picker will not respond.

Always syntax-check after non-trivial JavaScript edits:

```bash
node scripts/check-inline.js index.html && node scripts/check-inline.js m/index.html && node --check core.js && node --check dictation.js && node --check floorplan.js
```

Run from the repository root. The helper extracts inline script blocks by tag, skips scripts with a `src` attribute, and runs `node --check` on a temporary file that it then removes. It fails if no inline script blocks are found. This checks both desktop and mobile pages without depending on line numbers. In Windows PowerShell 5.1, run each command separately and stop if one fails (`&&` requires PowerShell 7 or another compatible shell).

### 4.2 state.segments vs shape.segments

- `state.segments` — the in-progress walk (entered but not yet closed into a shape).
- `shape.segments` — walls of a completed shape, regenerated by `rebuildSegments()` from `shape.points`.

These are distinct and should not be mixed.

### 4.2a Curved Walls

A wall may carry a circular arc: `shape.arcs = { [wallIdx]: rise }` (feet; positive bows outward from the interior, negative inward). The vertices stay the chord endpoints, so every point-based edit keeps working; `wallArc()` re-derives radius, apex, SVG flags and the circular-segment area on demand. Use `shapeArea(shape)` (not `polygonArea(points)`) for anything user-facing, `shapePathD()` / `wallPathD()` for outlines, and `shapeExtentPoints()` when fitting or cropping. Like `dimOffsets`, `arcs` is keyed by wall index — any operation that inserts, removes or reorders vertices must re-key it (`remapByWall`).

### 4.2b Underlay (traced-over scan)

`state.underlay` is `{ src, w, h, x, y, ftPerPx, opacity, floor, locked, onTop, name }`. `src` is a downscaled JPEG data URL; `x`/`y` are the world position of the image's top-left corner in feet and `ftPerPx` its scale, so image pixel `(px, py)` is world `(x + px*ftPerPx, y + py*ftPerPx)`. `renderUnderlay(W, layer)` is called twice per render — once as `'below'` and once as `'above'` — and returns early unless the layer matches `onTop`. It is tagged `ui-overlay` so exports strip it. Keep it OUT of `snapshotState()` (undo must not carry hundreds of KB) and out of the localStorage autosave (quota); `serializeProject()` includes it, so project files carry it. `underlayDrag` and `underlayCal` are transient and stripped on save.

### 4.2c Floor plan detail

An area may carry `shape.detail` (`{ lines, rooms, stairs, ref }`, world feet, described at the top of `floorplan.js`): interior walls, doors, windows, room names and stairs, today only from a scan import. It is drawing only. Nothing that computes an area or a total may read it. `render()` calls `fpFollow()` on every shape: `detail.ref` is a copy of the corners when the detail was last placed, so a whole-area move (every corner shifted alike) slides the detail and a reshape leaves it in place, with no hook needed in the move code. A turn is not a slide: code that rotates an area must call `fpTransform(shape, pt)` after turning `shape.points`. Code that makes a new shape from an old one must not let two shapes share one detail object (`fpSplitDetail`, `fpMergeDetail`). `cleanLoadedProject()` passes it through `fpCleanDetail()`, so add any new detail field there or it is dropped on open. `renderDetail()` elements carry `fp-*` classes for the dark theme and must stay click-through. Plan mode (`state.mode === 'plan'`, `planClick()`, `planDo()`, `sidebarPlan()`) changes the detail by hand through the `fp*` edit functions, always on a copy via `planApply()` so a change that does nothing leaves no undo step; `state.planSel`, `planAdd` and `planHover` are transient and its overlay is `ui-overlay`. Plan mode takes its picks and drags from the capture-phase `mousedown` and the window `mouseup` (`planPress`), never from `click`: a press that reaches the area underneath is redrawn away before the click arrives. `detail.walls === true` marks an area with nothing inside it that is still drawn with walls at thickness (`fpWallsFor()`); `fpCleanDetail()` keeps such an otherwise empty detail. `detail.fixtures` (cabinets, appliances, bath fixtures, fireplace) come from a RoomPlan capture file through `fpReadCapture()` and `fpPlaceFixtures()`, which lays the capture on the area by matching wall ends, so it needs no stored registration; each fixture is four corners starting with its back edge. With `settings.wallStyle` `solid` or `double`, `renderDetailWalls()` draws from `fpWallPlan()`: the outline is the outside face, so the outside wall band goes inward by `detail.ext` and never changes the outline. The thickness functions are adapted from appraiser-sketch (MIT); keep the credit in `floorplan.js` and `NOTICE`.

### 4.3 Coordinate Systems

- **World coords (feet)** — used for `state.startPoint`, `state.segments[i].dx/dy`, `shape.points[i].{x,y}`, `state.annotations[i].{a,b}`. Y grows downward.
- **Screen coords (pixels)** — produced by `W(p)` inside `render()`, which closes over the current `fitView` output.
- `viewTransform` is a module-level snapshot so mouse handlers can call `screenToWorld(clientX, clientY)` without access to the render closure.
- **Zoom/pan:** `render()` uses `userView` (the reader's zoom/pan, same shape as `fitView()`'s result) when set, else `fitView()`. Anything that copies the live canvas for an export must see the automatic fit: `svgForExport`, `captureLivePanel`, `withFloorRendered` and `withBuildingRendered` re-enter themselves through `withFitView()`, guarded by `needsFitView()` (never a bare `if (userView)`: `withFitView()` ends with a `render()`, and that render must not be able to start another fit). Do the same for any new export path. Loading or starting a sketch clears `userView`; so does `render()` on entering the gallery, where each building is fitted to its own panel.

### 4.4 Cardinal Direction Conventions

`DIR_BASE = { r: 0, d: 90, l: 180, u: -90 }` (screen-angle degrees, CW from east).

`parseSegment` uses two angle conventions:
- First segment, or `u`/`d` with angle: angle is degrees CW from `DIR_BASE[dir]`.
- `r` or `l` with angle and a prior heading: angle is degrees of turn from the previous heading (right = CW, left = CCW).

The relative-angle convention is what makes perimeter walking intuitive. Do not change this behaviour without understanding the full impact.

### 4.5 Save/Load and Undo

- `snapshotState()` defines what is persisted in undo history and JSON saves. New state fields that should be undo-able must be added to both `snapshotState()` and `restoreState()`.
- Transient UI state (`fenceSelection`, `fenceDraw`, `offsetPick`, `selection`, `splitSelection`, `preview`, `splitPreview`) should be reset in `restoreState()` to avoid stale references.

### 4.6 Export Pipeline

The export builds a new outer SVG at page size, renders the title and legend at full page-coordinate font sizes, and embeds the live canvas content in a nested `<svg>` whose `viewBox` is the tight bounding box of actual content. This keeps title and legend readable regardless of how much the canvas is scaled to fit.

Elements with class `ui-overlay` are stripped from exports (fence rings, fence rectangle, offset-pick highlight). The export also strips `.hit-wall`, `.hit-vertex`, `.visible-vertex`, and the `.selected` class on walls. Any new visual-only overlay must be tagged `ui-overlay` to prevent it appearing in client-facing exports.

`<defs>` is copied to the outer SVG and removed from the inner clone so `url(#...)` references resolve correctly.

### 4.7 Canvas Is a Render Target

Each `render()` call sets `svg.innerHTML` and redraws everything. Do not attach persistent event listeners to canvas children — they are destroyed on the next render. Use `state` for persistence, not DOM references.

### 4.8 Floor and Building Isolation

`shapesOnFloor(floorName)` filters shapes by `sh.floor` **within `visibleShapes()`**, which applies the building view filter (`state.viewBuilding`: `'all'` or one name from `state.buildings`). `state.activeFloor` is the current editing context. Fence operations and edits should only affect active-floor shapes of the viewed building. Floor rename/delete, the Totals panel, `buildingsPresent()` and the basement helpers deliberately read `state.shapes` directly (every building).

`galleryActive()` is true when the view is `'all'` and more than one building has shapes; `render()` then hands off to `renderGallery()`, which renders each building alone through `withBuildingRendered()` and tiles the captured panels. Anything that converts screen to world coordinates must bail out while the gallery is up (`viewTransform` is `null`). `state.buildings` is undo-able (in `snapshotState`) and saved with the file; `normalizeBuildings()` reconciles it with the names shapes actually use.

---

## 5. Design Decisions

| Decision | Rationale |
|---|---|
| Single-file app, no build step | Must be portable — shareable as a standalone file |
| Vanilla JS, no framework | Keeps file size small (~100 KB); avoids dependency management |
| World coords in feet | Matches imperial field measurement conventions |
| Y-down coordinates | Aligns natively with SVG; avoids coordinate flipping |
| Magenta for annotations, orange for gap, blue for selection | Visually distinct by purpose |
| Imperial-only formatting | Matches the measurement conventions of the target workflow; metric support, if added, should be gated behind a setting |
| AGPL-3.0 license | Consistent with other CAA-EBV-CO-OP tools (see CAADataBridge) |

---

## 6. Known Incidents

**2026-05-19 — App frozen on reload.** A missing `)` in `svgForExport` silently killed the script. The file picker still worked (native input), but no JS handlers were registered. Fix: run `node --check` after any non-trivial JS edit.

**2026-05-19 — Vertex rings appearing in PNG exports.** Fence-selection highlight rings had no class and survived the export strip. Fix: tag any visual that should not export with `class: 'ui-overlay'`.

**2026-05-19 — Legend text too small in letter-fit exports.** The legend was inside the scaled canvas group and shrank with it. Fix: render legend in page coordinates on the outer SVG.

**2026-12-02 — Page froze on switching to the gallery while zoomed (0.52.1).** `withFitView()` restored `userView` and called `render()`; in gallery mode that render ran `renderGallery()` → `withBuildingRendered()` → `withFitView()` again, without end, until the stack overflowed. Fix: `render()` clears `userView` in the gallery branch, and `withFitView()` holds `fittingView` through its closing render so `needsFitView()` is false there.

**Multiple sessions — Angle convention confusion.** `r 45` after going east was interpreted as SE (45° CW from east), but the intuitive meaning in perimeter walking is a 45° right turn from the current heading. Fix: `r`/`l` with an explicit angle are always turns from the previous heading. See section 4.4.

---

## 7. Conventions

- **Comments** — add only where the reasoning is not obvious from the code. Do not narrate self-describing logic.
- **Commit messages** — describe the reason for the change, not a restatement of the diff.
- **Branches and PRs** — for any change beyond a one-line fix, open a PR rather than pushing directly to main.

---

## 8. Confirm with the Project Owner Before

- Splitting the single file into multiple files or introducing a build step
- Adding any runtime dependency (CDN script, library, external font)
- Changing the default measurement system
- Modifying the `parseSegment` angle convention
- Force-pushing, deleting branches, or rewriting history
- Changing the license
