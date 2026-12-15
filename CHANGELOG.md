# Changelog

All notable changes to **CValRSketch** are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

## [0.53.0] — 2026-12-15

### Added
- **Rotate 90°** (from OSASI feature request 177, first built in the OSASI site's copy of the app). **↺ 90°** and **↻ 90°** beside the Building selector turn the building; right-click a shape or the empty canvas, or use the Fence panel, to turn one shape or the fence selection. The pivot is the centre of what is turned, snapped to the inch. Walls are re-walked from the turned corners, so lengths, areas and totals do not change. Notes, measurements and moved label positions turn too, and so does an area's floor plan detail (rooms, doors, stairs). When other floors are affected it asks *All floors* or *This floor only*. One Undo step. (`rotateSketchParts` in `core.js`; `scripts/test-rotate.mjs`.)
- **Scan import (desktop).** **📐 Import PDF or scan…** (was *Import PDF…*) also reads a LiDAR scan from the CValRScan iPhone app (`.cvalrscan.json`), through the same import window as a PDF; **➕ Add files…** takes one too. Each floor comes in as one area. A scan is taken inside, so its outline is pushed out by the wall thickness (6″ unless the scan carries an outside walk) and the window says so; check a side against a tape measurement. The file is read on this computer and is not uploaded. Like PDF import it needs a served page, not one opened from disk. (`lidar-import.mjs`, brought over unchanged from the scan fork.)
- **Floor plan detail.** A scanned area carries its interior walls, doors with their swing, windows, openings, room names and stairs as *floor plan detail* (`shape.detail`, new file `floorplan.js`). It is drawing only: the area figures and totals are the same with it on, off or absent. It is saved in the sketch file, checked like everything else when a file is opened, kept by undo, tinted for the dark theme, and printed in exports. Turn it off in **⚙ Settings** (*Show floor plan detail…*) or with **Floor plan detail** in the export preview. The detail slides with its area when the area is moved, stays put when a corner or wall is reshaped, goes with the right piece on **Split**, and is combined when two areas are merged. With detail showing, an area's name and size sit under the outline instead of over the rooms. Not yet: editing the detail, and the phone page (which keeps the detail in the file but does not draw it).
- **Basic / Detailed switch.** Once any area has floor plan detail, **Plan: Basic | Detailed** appears in the bar under the header. Basic is the sketch as before (outlines and areas); Detailed adds the floor plan. The figures are the same in both.
- **Walls at their thickness.** In a detailed plan the outside walls are drawn in from the outline at their thickness (the outline stays the outside face, as measured) and interior walls at theirs; doors, windows and openings are cut through the wall they sit in, with a door's swing and a window's glass line. Choose **Solid**, **Double line** or the earlier **Single line, coloured** under *Floor plan walls* in **⚙ Settings**, or with **Walls** in the export preview. A scanned area carries the thickness its outline was made with (6″ outside unless the scan measured it, 4½″ inside). Where two detailed areas share a wall it is drawn once. Thickness is drawing only and changes no area. The wall geometry is adapted from the MIT-licensed appraiser-sketch (see `NOTICE`).
- **Cabinets and fixtures on a scanned plan.** CValRScan saves the phone's own room capture beside each scan (`.capturedstructure.json`). Pick it together with the scan in **📐 Import PDF or scan…**, or on its own afterwards, and the detailed plan gains what the scanner recognised: cabinet runs (wall cabinets dashed), fridge, range, dishwasher, sink, washer/dryer, toilet, tub and fireplace. Furniture is left out. The capture finds its place from the walls, so it also works on a plan that has since been moved or turned, and it is refused if its walls are not this plan's. These are the scanner's boxes, not measurements: check them against photos. Drawing only, no area changes; **Undo** takes them off, and *Show cabinets, appliances…* in **⚙ Settings** hides them.
- **Walls that are part outside wall, part interior.** A scanned wall that follows the outline for part of its length and carries on into the house past a jog was left out of the solid and double-line drawing altogether. The part along the outline is now the outside wall and the rest is drawn as an interior wall.
- **A door that swings into the area next door now shows.** A door in the wall between the house and a mudroom, swinging into the mudroom, was hidden under the mudroom's fill. Door swings are drawn after every area.
- **No second wall just inside an outside wall.** Where the outline was taped or squared up and the scan's wall sat a foot or so inside it, the plan drew both. A scanned wall running along an outside wall within two feet of the outline is now drawn as that outside wall, and its windows and doors go with it.
- **A door is picked by clicking its leaf or arc**, not only the gap in the wall.
- **Move and resize a cabinet or fixture.** In Plan mode, select it, then drag it to move it or drag a square handle to move that side. **↺ Turn 90°** / **↻ Turn 90°** turn it to face another wall. **Move by…** takes a distance and a direction (`6" r`), and **Set width…** / **Set depth…** take a size.
- **Solid outside walls on an area with no scan detail.** In Plan mode, under *Draw the outside walls at their thickness on:*, click the area (a mudroom or storage room beside the house). It also takes over any door, window or wall the house's scan recorded on it.
- **Plan mode picks things on the press and release**, so a click over a neighbouring area is no longer lost.
- **Room names.** In Plan mode, **Add: Room name** puts a name where you click. Click a name to **Rename…** or **Delete** it, and drag it to move it.
- **Export every building from any view.** The Export / Preview window's **Building** list has **All buildings — one sheet** while the canvas shows a single building, so there is no need to switch the canvas to the gallery first.
- **Plan mode: fix the floor plan by hand.** A **Plan** tab appears beside Walk, Edit and the rest once a sketch has floor plan detail. Click a stair to turn it 90°, send its arrow to the other end or switch UP and DN. Click an interior wall, door, window or opening to set its length, run an end on to the next wall, redraw it as another kind, flip a door's hinge or swing, or pick its style. **Add** a wall, opening, door or window with two clicks: the second point squares itself to the plan and stops on a wall it reaches. Click a fixture to redraw it as something else (a scanner's "range" in the family room is usually a **Wood stove**) or delete it. Every change is one Undo step and changes no area.
- `scripts/test-floorplan.js`: checks for the scan reader and the detail on a made-up house.

### Planned
- Touch gestures (pinch-zoom, two-finger pan) for tablet/phone use
- "Snap-to-close" one-click button when gap is small but non-zero
- Diagnose hint: "wall N may be X too long/short" suggestions based on gap direction

---

## [0.52.5] — 2026-12-08

### Fixed
- **Several buildings on one sheet came out small on a mostly blank page** when the sketch held a measurement (or a note). Measurements and notes carry no building name, so the export drew each one again in every building's panel: a line measured along the house was also drawn in the outbuildings' panel, at its place on the canvas, and that panel was stretched across the empty ground between the two. Every panel then shrank to make room. This has been so since measurements arrived in 0.33.0; the sheet layout itself (0.27.1) had not changed.
- A measurement or note now belongs to the building it sits on or nearest (`ownerBuildings` in `core.js`), and is drawn only with that building: in the "All buildings — one sheet" export, in "Each building — one file per building", in the gallery, and on the canvas when one building is picked in the Building dropdown. With Building set to All and a single building in the file, nothing changes. Where buildings are drawn over one another and a measurement is equally near both, it shows with both, as before.

### Changed
- **Buildings on a Letter page are arranged whichever way draws them largest.** Two wide buildings now stack on a portrait page instead of sharing its width; each column is as wide as its widest building and each row as tall as its tallest. On the Auto page the arrangement is as before.
- Areas, wall lengths, totals and the "Not to scale" note are untouched.

### Added
- **Scale choice for several buildings on one sheet** (Export / Print preview, shown when Building is "All buildings — one sheet"). *Same scale — every building* (the default) draws every building at one scale, so a garage is no longer drawn larger than the house beside it. *Fill the page — each building fitted* draws each building as large as its space allows, as before. Wall lengths and area labels are one size across the sheet either way. The choice is remembered.
- `scripts/test-export-layout.js`: checks for the above. Run with `node scripts/test-export-layout.js`.

---

## [0.52.4] — 2026-12-05

### Changed
- **A sketch is checked as it is opened.** A file you load, a sketch you paste on the phone, a recent project and the session the app brings back all pass through one check in `core.js` (`cleanLoadedProject`) before anything is shown. What a person types (the title, area labels, notes, wall entries, floor and building names, the image name) comes in exactly as typed. Every other value must be a number, a yes/no or a plain word; a colour must be a hex colour; an image to trace over must be a picture stored in the file itself. Anything else is left out. Files saved by CValRSketch open as before.
- **Floor and building names are shown as plain text everywhere**, including the floor tabs, the floor and building lists, and the basement controls in Totals.
- **Undo history is no longer read from a file.** Very old files carried it; a loaded sketch now starts with the history you had.

### Added
- `scripts/test-loaded.js`: checks for the above. Run with `node scripts/test-loaded.js`.

---

## [0.52.3] — 2026-12-02

### Fixed
- **Clicking a building in the gallery opens it even when ✋ is on.** With the pan button (**✋** on the zoom bar) switched on, a click on a gallery panel did nothing, in every mode; only the Building list and the side panel's building buttons worked. ✋ is meant to stop a click from drawing or selecting on the drawing while you drag it about; in the gallery there is nothing to pan, so it no longer takes the click. The tick box at a panel's corner works with ✋ on too.
- **The zoom bar is put away while the gallery is up.** It was meant to be hidden there (its buttons do nothing in the gallery) but stayed on screen. It comes back, as you left it, when you open a building.

---

## [0.52.2] — 2026-12-02

### Fixed
- **The page no longer freezes when you open the building gallery while zoomed.** With the drawing zoomed or panned, picking **All** in the Building list (or anything else that brought the gallery up) locked the page for half a minute or more and ended in a "Maximum call stack size exceeded" error. The sketch itself was never harmed. Cause: the gallery draws each building at the automatic fit and then puts your zoom back, and putting it back redrew the gallery, which started the same thing again without end.
- **Zoom and the gallery.** The gallery fits every building to its own panel, so a zoom or pan has no meaning there: it is dropped on the way in. The building you then open (by clicking its panel or from the Building list) comes up fitted to the window, with the zoom bar reading **Fit**.
- Exports, the export preview and saving while zoomed are unchanged: they still use the full-plan fit and leave your zoom exactly as it was. The code that does this can no longer start a second fit inside the first, whatever is on the canvas.

---

## [0.52.1] — 2026-12-01

### Changed
- **Help is up to date with the last few weeks (0.45 to 0.52).** Checked section by section against the What's new list, and filled in:
  - **Walk:** closing with `c`; what happens when a piece touches another area; the area types that never count as living area (Open deck, Open covered porch, Patio, Balcony, Carport); the Walls panel; typing with the side panel hidden.
  - **Edit:** labels that stack or turn to fit, `|` to choose the break, and Label fit; shared walls and *Also move*; lining up or moving a selected wall or corner by just typing; the right-click menu in Walk mode.
  - **Fence:** dragging a fence from Walk or Edit, the tick boxes, typing the move without clicking the box, *Set floor*.
  - **Measure:** selecting a measurement on the drawing to delete it, the list highlight, *Clear all* per floor.
  - **Basement:** the finished / unfinished split taken from drawn areas, and *Set % by hand*.
  - **Import PDF:** patios and balconies come in as their own types.
  - **Export:** the preview's Text size, Subtitle, draggable labels and resizable window; captions; exports always light.
  - **Keyboard:** `c` to close; Delete on a selected measurement.
- **New Help section, View and layout:** zoom and pan, interface text size and drawing label size, dark or light, hiding the side panel and folding its sections, and the guided tours. Help's buttons there show where each control is.

### Added
- **Merge straight walls.** An outline can carry a wall in pieces (13'3" + 7'2" where one 20'5" wall is meant) or a 0'0" wall where two corners sit on one spot; each piece gets its own dimension. Right-click the area › **Merge straight walls**, or the button that appears under the list in the Walls panel when there is something to merge, removes the doubled corners and the corners part-way along a straight wall in one step. So that it is found without knowing where to look: the extra corners are ringed in amber on the drawing; a notice above the Areas list, repeated in the Fence panel while a fence is up, names the area and carries the button; and when the area you right-clicked has nothing to merge, the menu offers the areas on that floor that do (the pieces are often on the other side of a shared line). The area is unchanged, curved walls are left alone, and Ctrl+Z undoes it.
- **The Walls panel lists a selected area's walls.** With no walk under way, click an area in Edit mode (or right-click it in Walk) and the panel shows that area's walls from its first corner round, under the area's name: the lines as they were typed where the app still has them and the outline has not changed since, otherwise the walls as they stand now, and it says which. A curved wall is marked. Rows and walls point at each other: click a row and its wall is selected and lit on the drawing (in Edit, its controls come up in the side panel); click a wall and its row is lit and scrolled into view. Once a row has been clicked, the Up and Down arrows step from wall to wall round the area (Home and End jump to the first and last). While a walk is being typed, the wall for the line the text cursor is on is lit on the drawing. The list is to read, not to change; a wall is still changed by clicking it in Edit. The panel now opens in Edit mode as well as Walk, and its empty state is an instruction instead of example walls that looked like a real list.
- **Guided tour: Type the walls as a list.** Opens the Walls panel from its ☰ button, adds walls a line at a time, changes one, closes with `c` and puts the panel away. **Get started** now mentions `c` and Label fit.
- **View and layout is now the first tour in the list**, as a look round the screen, with two more steps: the ☰ Walls panel button, which is easy to miss, and the Measure tool.

---

## [0.52.0] — 2026-12-01

### Added
- **Walls panel, popped out from a button.** A small **☰** button beside the zoom buttons (Walk mode) pops out the walk in progress as text at the right of the drawing, one wall per line, as typed (`23r`, `22u`, `L23'`). Click ☰ again, or the panel's ×, to put it away; open or closed is remembered in this browser, and it starts closed, so it takes no room until asked for. Settings › **Walls button** hides the button altogether. It is editable: change a length, delete a line, or add walls at the end, then press Enter (or click away) and the drawing follows as one undo step. A line that was not touched keeps its wall exactly. A direction alone (`l`) lines up with the next corner; `move 5 l` moves the pen without a wall; `c` (or `cl`) on the last line draws the wall back to the start and closes. Under the text: the gap still open, or ✓ closed with the area. A line that cannot be read is named there and nothing changes. Walls added from the walk box, arrow keys or the compass appear in the list too. Walk mode only, for the walk in progress (a finished area is edited in Edit mode as before); desktop only. The idea comes from the walls box in oldgreybeard's Appraisal Sketch.

---

## [0.51.2] — 2026-12-01

### Added
- **`c` closes the walk from the keyboard.** Type `c` (or `close`) in the walk box and press Enter: if the pen is not back at the start, the wall straight to the start is drawn, then the usual close follows (name the area, or add it to the area it touches). It also works last in a comma list, so `5 r, 10 d, l, c` draws three walls and closes the rectangle in one line. With a previewed wall showing, `c` takes the preview first, as Enter would. Cancelling the name box keeps the walk, closing wall included; Ctrl+Z removes that wall. It needs at least two walls. Desktop only; the phone page is unchanged.

---

## [0.51.1] — 2026-12-01

### Changed
- **Area labels fit their shape.** The name used to be one line however narrow the area, so "Covered entry porch" ran across the walls of a 4' x 10' porch. Now, when the name is wider than the space between the walls either side of the label:
  - it **stacks** on two or three lines, breaking between words and never inside one, with the sq ft line under the last;
  - it **turns 90°** to run up the shape only as a last resort: when even the stacked lines would cross the walls, and the name on one line up the shape crosses them by less.

  A label that already fits is drawn exactly where it was. The white halo, the drag handle and the check that keeps another floor's faded label from printing over it follow the stacked or turned block.
- **Choose the break yourself:** type `|` (or `\n`) in the Label box, e.g. `Covered entry | porch`. Lists, headings and menus show the name on one line without the mark; so does the phone page.
- **Label fit** for one area: Auto, One line, Stacked or Rotated. Right-click the area (or its label) and choose **Label fit…**; the list stays open so you can click through the four and see each on the drawing. The same choice is in Edit mode under Label. It is saved with the sketch (`labelLayout` on the shape), carried by Copy, and used by the export preview, the exported image and the building gallery. Dragging a turned label in the export preview moves it the way the mouse moves.

---

## [0.51.0] — 2026-12-01

### Added
- **Patio and Balcony area types.** A screened patio under a roof deck, or a balcony off an upper floor, had no type of its own and had to be called a deck. Both are non-living areas in the same family as Open deck and Open covered porch: dashed outline, a stone-grey fill (the patio dotted on the desktop, like pavers), their own dark-theme colours, and a row in the fill palette in Settings. They appear by name in the legend, the Totals panel and each floor's export caption, and never count in above-grade living area or in the basement's finished / unfinished area. On the basement floor, **Match to main floor outline** leaves them alone, and they may sit over or under another area without an overlap warning. The phone page lists both in its Type list.

### Changed
- **PDF import** brings in an outdoor area labelled PATIO or BALCONY as a Patio or a Balcony; before, both came in as an Open deck. DECK, SUNDECK, TERRACE and LANAI are still decks.

---

## [0.50.1] — 2026-11-30

### Changed
- **The "New here? Take the 2-minute tour" offer** now sits at the top left of the drawing instead of the bottom right, where it was easy to miss: people read from the top left. Its text, buttons and look are unchanged, and it is still offered only once.
- **Take the tour** opens the tour list where the offer was, at the top left, so the eye does not jump across the screen. A step card that has no control to point at also starts at the top left. Steps that point at something still put the card beside it, and **🧭 Guide** in the header still opens the list near the top middle.

---

## [0.50.0] — 2026-11-30

### Fixed
- **Feet, a space, then inches works in every length box.** `10 6 r` is 10'6" right and `0 8 u` is 8" up in the walk box and the start Offset box, as the move boxes already read them. Before, `10 6 r` was refused ("direction must be…") and `0 8u` gave "invalid length". With an angle: `10 6 r 45`.
- **A space-separated length is read whole.** After a direction (`r`, then `10 6`), in the Edit length box and anywhere else a length is typed, `10 6` was read as 10'0" with the 6 silently dropped; it is now 10'6".
- **Inches of 12 or more after a space are refused**, with "inches must be under 12": `10 14 r`, or `r` then `10 45` (an angle typed in the wrong place used to draw 10'0" and drop the 45). With the mark, `10'14 r` still means 11'2" as before.
- **Clearer messages:** a zero length (`0 u`, `0 0 u`) now says "the length must be above zero", and a direction followed by more than one length says to type the length first for an angle.
- **Nothing that parsed before parses differently:** checked on 960 inputs, and covered in `scripts/test-piece.js`.

### Added
- **Guided tours.** **🧭 Guide** in the header (beside Help, also linked at the top of Help) opens a list of short tours, each 4 to 8 steps:
  - **Get started:** set a start, Enter to draw from there, preview walls with the arrows, Enter draws them, how to type a wall (length, then direction, then an optional angle), walk back and close, name the area.
  - **Add or cut a piece:** the New piece choices and overlaps.
  - **Basement from the main floor:** the basement tab, Basement panel, Match to main floor outline and Totals.
  - **Fence: move or delete**, **Measure**, **Floors and buildings**, **Export and saving**.
  - **View and layout:** zoom and pan, A− / A+, dark mode, hiding the panel, folding sections, Help.
  - Finished tours get a tick. The list also has **Typing a wall** (worked examples, including the direction-first form and its limits) and **Keyboard shortcuts** sheets.
- **Each step** puts a soft glowing ring round the part of the screen it is about, with the rest slightly dimmed and still usable. A card says what to do, shows the keys as key caps, and has Back / Next / Skip tour and a step count.
- **The card floats on the drawing,** never on the side panel, so it can't be lost among the panel's own cards.
  - For a target in the panel it sits at the drawing's right edge, level with it; for one in the header it sits just below; a small pointer shows which way.
  - It keeps clear of the target, the floating command bar, the zoom bar, the panel tab, the pinned buttons, and of the sketch when the step is about clicking the drawing.
  - It stays put between steps when it can. Drag it by its amber header and it stays there for the rest of the tour.
  - Only when the drawing area is under twice the card's height (a short window at large text) does it go above the drawing, over the header.
  - It has an amber header strip and a strong shadow, and pops briefly on each new step (not with reduced motion).
- **A bright glow you can't miss.**
  - The ring is a 4px amber line with glow inside and out and a strong pulse; reduced motion keeps it steady at full brightness.
  - The card's border, header and pointer are the same amber and glow with it, so the eye links them.
  - Round the whole drawing the ring sits a few pixels inside the edge, so it reads as a highlight, not a page border.
  - The rest of the page is dimmed more (still clickable).
  - The amber is brighter in dark mode and deeper in light mode, where pale amber would vanish.
- **Steps you can do** move on by themselves once you have done them, for example clicking a start, Enter, or drawing a wall. Next always works too.
- **Following the screen:** the ring follows its target as you scroll, zoom, pan, resize or fold the panel. A step that needs the side panel or a folded section opens it. A target that isn't on screen just gets no ring.
- **Your sketch is never changed:** the tour doesn't even switch the mode for you; it asks you to. Nothing of it appears in the drawing, exports, print or saved files.
- **Keys are never swallowed:** the tour takes no keys from the walk box. **Esc** leaves the tour only when nothing else would use it: the usual Esc ladder (preview leg, Draw from here, offers, fence, selection) comes first.
- **Sizing and themes:** it reads in light and dark, at 90% to 150% text, and the ring stays still with reduced motion.
- **First run:** a small "New here? Take the 2-minute tour" card is offered once. It never starts the tour by itself and doesn't come back after it is dismissed or taken. Remembered in this browser, like the theme.
- **Desktop only.** The phone page has no tours.

---

## [0.49.2] — 2026-11-29

### Fixed
- **Enter before any move starts drawing from that point.** In Walk, with a start shown and nothing previewed or typed, Enter on the empty walk box did nothing, so the next arrow + Enter moved the start (Move is the default) instead of drawing a wall. Enter now turns **Draw** on for this walk, the same sticky Draw as Tab: the start stays exactly where it is, nothing is drawn and no preview appears. The START pin reads **START · DRAW** and the panel says so. Then arrows preview green walls from the start and Enter draws them. With no start picked yet, the default START becomes the picked start. **Esc** (before the first wall) takes it back to Move; Tab still switches.
- **Enter on the keyboard corner cursor starts the walk in Draw**, as 0.49.0 described ("from then on arrows preview walls and Enter draws them"). It was starting in Move, so the next arrow + Enter moved the start off the corner. Same from Edit.
- Unchanged: Enter applies a pending path (Move or Draw), Enter with a typed wall, Enter on an empty box mid-walk (nothing closes or cancels), Backspace / Ctrl+Z from the empty box, and Enter in the Fence and Move boxes.

---

## [0.49.1] — 2026-11-29

### Fixed
- **A− / A+ stay put.** The interface text size buttons now sit in the top-right corner of the window, above the header, at one fixed size at every text size and window width (panel open or hidden). Before, they sat among the header buttons, which rewrap as the text grows, so each click moved them and the next click missed. Clicking A+ or A− again and again without moving the mouse keeps hitting the same button. The header keeps that corner free, so no other button slides under them.
- **The light / dark switch is pinned beside them.** It left the header rows for the same corner, just left of A−, as an icon of one fixed size: ☾ switches to dark, ☀ to light (the tooltip says which). A click still flips between light and dark; Auto stays in Settings.

---

## [0.49.0] — 2026-11-29

### Added
- **Hide the side panel.** The **⟩** tab at the top-right of the drawing, or `Ctrl+\`, folds the whole side panel away and the drawing takes its width; **⟨ Panel** (or `Ctrl+\` again) brings it back. The choice is remembered in this browser.
- **Typing still works with the panel hidden.** A slim bar floats at the bottom of the drawing with the active mode's command box: the walk box in Walk, the Move box for a selected corner, wall or area in Edit, the fence Move box in Fence. Typing goes there as before, with the same line-up and length previews, Walk-preview card, Enter / Shift+Enter, closing offers and the overlap **Add to** buttons. The new-piece choice still pops up as before.
- With a walk under way and the panel hidden, the floating bar also shows the walk's **Undo**, **Close Shape** and **Cancel**, and the pen / gap line.
- **Interface text size.** **A−** / **A+** in the header (or Settings → Interface text size: 90%, 100%, 115%, 130%, 150%) make the menus, buttons, side panel, floor bar, floating bar, right-click and floor menus, Help and dialogs larger or smaller, remembered in this browser. The side panel grows with it and the page still fits the window (checked at 150% on 1366×768). The drawing's labels keep their own **Label size**, and exports are unaffected. The browser's own zoom (Ctrl + / Ctrl −) is left alone: it still zooms the whole page. The export preview keeps its own size.
- **Fold the general sections.** In the panel, **Areas**, **Measurements**, **Basement** and **Totals** fold and unfold with a click on their heading (▾ / ▸), remembered in this browser; an overlap warning stays visible in a folded Areas section. Mode-specific sections already show only in their own mode.
- **Move or Draw (Tab).** Arrow previews now have two modes, shown on the preview card with the active one highlighted. **Move** (orange dashes, the default): Enter moves the pen to the end of the preview without walls; before a walk has begun it moves the start point. **Draw** (green dashes): Enter draws the legs as walls and the walk carries on. **Tab** switches between them (and never leaves the walk box); Draw stays on for the rest of the walk and goes back to Move when the walk closes or is cancelled. Arrows then Enter = move there; arrows, Tab, Enter = draw there; chained legs work the same in both. Tab no longer dismisses the closing offer (Esc does). Shift+Enter still always moves.
- **The preview is the pending path; Enter applies it.** With nothing typed, the letters `l` `r` `u` `d` and the arrow keys are the same key. A direction shows the preview to the next lined-up stop; nothing moves and nothing is drawn until **Enter**. The **same direction again reaches that leg on to the next stop**: `l l` is one leg to the second stop, labelled with its steps and total ("← 6'3" + 2'9" = 9'0"") with a tick at each stop on the way. **Another direction adds a leg** from the end (`l l u` = left to the wall line, then up to the corner); the card shows each leg and the whole path length. A typed number sets the last leg (`l l u` `4` = up 4'). **Enter** applies the whole path as one Undo step: Move (orange) takes the pen, or the start, to its end; Draw (green, Tab) draws every leg as walls. After Enter nothing is shown until the next key. **Backspace** in the empty box takes back the last step of the preview (the last reach-on, then the leg); after Enter it, or Ctrl+Z, takes back the applied path. Esc drops the last leg. Leg labels sit below horizontal legs, clear of the START tag. This replaces "a repeat press applies".
- **No preview appears by itself any more.** After Enter (a move, a wall, or setting the start) nothing is lined up automatically, so the next Enter never acts on its own; a preview comes only from an arrow, the compass or a typed direction. (The old "Enter again keeps stepping" is now the same arrow then Enter.) Moving the start or the pen is one Undo step. The spot the start was just moved away from counts as a lined-up corner for the opposite arrow only, so it takes it straight back without getting in the way of other directions; the walk's start point and its own corners count too.
- **Chained wall previews.** While a direction preview is showing, pressing a different direction (arrow, compass or a typed `l` `r` `u` `d`) adds a leg that starts where the preview ends, instead of starting over from the pen: e.g. ← to a wall line, then ↑ to its corner. Each leg is drawn and labelled ("← 17'0" · ↑ 9'0" walls"); the same direction again steps the last leg, and a typed length resizes it. **Enter draws every leg** (one Undo step), Shift+Enter moves the pen to the end with no walls, and **Esc drops the last leg** (again for the next, then the box clears). The opposite direction replaces the leg rather than doubling back. Once drawn, the closing offers and the new-piece choice see where the chain ended.
- **Proposed vs drawn, at a glance.** Preview legs (not drawn until Enter) are thick orange dashes with a soft glow and orange labels, and a leg that runs along an existing wall is drawn a few pixels off it so it can't be mistaken for that wall. Walls already drawn in the walk in progress are solid green (they were blue dashes) until the shape closes. Same meaning in the preview card (orange) and both themes; previews never export.
- **Keyboard corner cursor.** Before a walk has a start point (Walk), or with nothing selected (Edit), the arrow keys (and `l` `r` `u` `d` in Edit) move a teal ring from corner to corner: to the next corner lined up that way, or else the nearest one in that direction. A label names the area(s) it belongs to. **Enter** starts a walk there (from Edit it switches to Walk), and from then on arrows preview walls and Enter draws them, so a sketch can be worked from the keyboard alone. Esc clears the ring. While the mouse rests on a wall or corner the arrows behave as before, and Shift+Arrow still nudges a start point that is already set. Works with the panel hidden, in both themes; never exported.
- Groundwork for a configurable icon bar (not built yet): the common commands are listed once (`UI_ACTIONS`: id, label, icon, shortcut, action), for the panel, the keyboard and a future icon bar to share.

### Changed
- **Drag to fence in Walk and Edit.** A left-drag that starts on empty canvas or inside an area (not on a wall, corner, label or dimension) draws a fence once the mouse has moved more than 8 pixels, without leaving Walk or Edit. The Fence panel (tick boxes, move box, `r` line-up, Delete fenced) appears in the side panel or the floating bar and takes the typing; Esc clears the fence and, again, returns to the walk box. A drag that catches nothing leaves no fence (the keys stay with the walk box), a dragged fence is dropped as soon as you set a start point or press a walk key, and typing goes to the fence box only while something in it is ticked. A plain click keeps its meaning (Walk: drop the start point; Edit: select the area), and drags that start on a corner, wall, label or dimension still move it. Off while Measure is on, while click-tracing a scan, during a shape move, in the gallery and in pan mode.
- **Delete removes what a fence caught, in Walk and Edit too.** With the fence move box empty, the **Delete** key deletes the ticked groups captured whole (the same as **Delete fenced**, one Undo step), whether the cursor is in the box or not; with text in the box, Delete edits the text. Backspace in the box only ever edits the text, so emptying it can't delete anything. In Walk the cursor goes back to the walk box afterwards. "Nothing is captured whole" is now a note under the box instead of a dialog.
- **A pinch never magnifies the page.** A touchpad pinch (or Ctrl+wheel) over the header, side panel, zoom bar or building gallery used to zoom the whole page; with no page scrolling, the toolbars slid out of reach and later pinches only zoomed the drawing. Now a pinch anywhere is kept from the browser, and over the drawing area it zooms the drawing about the pointer. On a touchscreen the page itself can't be pinch-zoomed either. If the page is magnified anyway (Chrome even keeps the magnification through Ctrl+R), a red note pinned in the visible corner has a **Reset page zoom** button: it reloads the page in a way that drops the magnification, and the sketch comes back from the session autosave (undo history does not, as with any reload). While the page is magnified, a pinch out also goes to the browser first, so pinching back out works, and only then zooms the drawing. Ctrl+plus / Ctrl+minus still change the browser zoom; use **A−** / **A+** for the interface text size.
- **Two-finger slide pans the drawing.** On a touchpad, sliding two fingers moves the drawing with them (as scrolling a page does); a pinch zooms, and a mouse wheel still zooms. Shift+wheel on a mouse pans sideways. Chrome does not say whether a wheel event came from a touchpad, so the app guesses once per gesture (the guess holds until the events pause for 150 ms): Ctrl (a pinch) zooms; line or page steps, or a large whole-number step straight up or down (50 or more, e.g. 100 or 120 a notch), are a mouse wheel and zoom; any sideways movement, or small or fractional steps, are a touchpad slide and pan. If the guess is wrong on some hardware, turn off **Settings → Touchpad: two-finger slide pans** and every wheel zooms as before.
- **Smooth zoom and pan.** During a gesture (two-finger slide, pinch, mouse wheel, the hand or a middle-button drag) the drawing is no longer redrawn at all: what is already on screen is moved (and, for a zoom, scaled) as a whole, once per screen refresh, and the drawing is redrawn properly once, about 0.14 s after the gesture stops (or on mouse-up). During a pinch, lines and labels look scaled until then. The side panel and autosave are left alone, since only the view changed. Clicks, drags, Measure and fences stay exact even right after a gesture. On a 5-area, 2-floor sketch with ghosts on in dark mode, with the CPU slowed 4x (a laptop on battery), a 120-event two-finger slide went from about 33 ms of script plus 48 ms of layout a frame (a full redraw for every event) to about 3-5 ms of script and 1-4 ms of layout a frame, with one redraw at the end.
- **Fence: choose what moves.** When a fence catches more than one thing, the Fence panel lists it as tick boxes, one per group: "Unfinished walk — 4 points", "Basement — 1 corner", "Mechanical — whole", "Measurements — 1". Move, line-up (`r`), Delete fenced and Set floor act only on the ticked groups, and unticked groups' rings go faint. When the fence holds an unfinished walk whole, areas it only partly caught (a corner the walk ends on, say) start **unticked**, so moving the walk no longer drags that area's corner; areas caught whole and everything else start ticked. The longer Fence explanation sits behind a "?". Still one Undo step per move or delete.

### Fixed
- **Esc always gets you back to drawing.** Each Esc clears the most recent open thing: a menu or dialog, the last preview leg or the typed text in a box, then the selection, the fence, the corner cursor, Measure or a label edit (one per press). When nothing is left, Esc switches to **Walk** with the walk box ready to type, and a short hint says so. A walk in progress is never cancelled by Esc (that stays the Cancel button). In Walk, the keyboard also returns to the walk box after a click on the drawing or after a menu closes, and Enter / Shift+Enter work with nothing focused, so keys never go nowhere.
- **Move boxes take the direction first too, and typos no longer pop up a dialog.** Every move box (corner / wall, area move and copy, the fence box) and the right-click menu offsets share one reader that accepts `r10`, `r 10`, `r 10 6`, `r 10'6` as well as `10 r`, `10r`, `10 6 r`; a bare direction still lines up. A mistyped offset, an empty box, "nothing ticked" in the fence, a walk-box typo, a start-offset typo, Split's "no wall that way" and "nothing lines up" now show a short note under the box (red for a mistake, grey for nothing lining up) that clears on the next keystroke, instead of a blocking alert. Confirmations such as deletes still ask.
- **Ctrl+Z / Ctrl+Y from the walk box.** With the walk box (or a Move box) empty and focused, which is most of the time now, Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) undo and redo the sketch, e.g. a moved start point, instead of doing nothing; with text in the box they still undo the typing. The fence box already worked this way.
- **Arrow keys work in every mode that has a use for them.** With a fence selection and nothing focused, an arrow did nothing; it now starts a line-up in that direction in the fence Move box, as typing `r` / `l` / `u` / `d` does (the same arrow again steps, Enter moves). Mid-walk with nothing focused (after clicking the drawing), arrows now preview walls as they do from the walk box.
- **Esc clears the walk box.** With a wall preview or a closing offer showing, Esc dropped the preview or offer but left a typed distance in the box. It now clears the box too.

---

## [0.48.0] — 2026-11-29

### Added
- **Dark mode.** Settings → Theme offers **Auto** (follow the computer's light/dark setting), **Light** or **Dark**, and the header has a quick **☾ Dark / ☀ Light** switch. Dark covers the header, floor bar, sidebar, menus, dialogs, Help and the drawing: walls and labels go light, each area type gets a dark version of its own colour (hatches and deck boards stay visible), unfinished (mech) areas show their hatch on a mid-grey ground rather than black, a traced scan is inverted so it doesn't glare, and the selection, overlap red, Measure and Walk-preview colours stay easy to see. Sidebar text keeps a high contrast.
- **Exports stay light.** SVG, PNG, print and the export preview always use the light, print-ready colours, whatever the theme: the drawing keeps its light colours in the file, and the dark look is only a stylesheet over the live screen.
- The theme is kept per browser (like the branding), not in sketch files, so opening someone else's sketch keeps your choice.

### Fixed
- **No more whole-page scroll bar.** The page assumed the header and floor bar were 90 px tall; on a wide screen where the header wraps (or a narrower one) the page overflowed, scrolled as a whole, and the zoom buttons at the bottom of the drawing sat half off-screen. The page is now a full-height column: the bars take the room they need (the floor bar wraps instead of squeezing its hint into a tall narrow column), the drawing and sidebar fill the rest, and only the sidebar scrolls. The drawing re-fits when the bars change height.

### Changed
- Settings → Your branding: the Firm name example now reads "Example Appraisals Ltd." instead of a real firm's name.

### Not yet
- The phone page (`m/index.html`) has its own styles and stays light for now.

---

## [0.47.0] — 2026-11-28

### Added
- **Overlapping areas are shown.** When two areas on the same floor and building cover the same ground by more than half a square foot, the overlap is outlined in dashed red with a light red tint, and the floor's area list starts with a note such as "⚠ Basement and Mechanical overlap: 2 sf"; clicking it zooms to the spot. Open areas drawn dashed (porch, deck, carport) may sit over others and are not flagged; curved walls count as straight. The outline never appears in exports, and the check runs only when an outline changes. Each note has **Add to “A”** and **Add to “B”**, which are also at the top of the right-click menu inside the red strip: the named area keeps the overlap and it is cut out of the other, in one Undo step. A button is greyed out, with the reason, when the cut would split the other area or leave a hole.
- **Move a shared wall in both areas.** When the wall or corner you move is shared with another area on the same floor (a mechanical room inside the basement, say), the Edit sidebar shows a ticked **Also move Basement's wall** (or corner). Moving then carries the neighbour's matching wall or corner too, so the two areas never overlap or leave a gap and the total stays the same. Where the neighbour's wall runs on past the moved part, it gets a clean square step there. Untick it to move only the selected area; dragging a corner follows the same choice. One Undo puts both back. `node scripts/test-piece.js` checks a fully and a partly shared wall, and a shared corner.
- **Add a walked piece to an existing area.** When the walk reaches a spot where it can close (the yellow *enclosed area* offer, or the pen back at the start) and the piece touches or overlaps an area on the same floor, a choice pops up by itself with big buttons: **New area** (Enter, as before) or **Add to “<area>”** (one per area it touches), which grows that area to take the piece in. **Keep walking** (Esc) puts it away for that pen position; it comes back only when the pen reaches another closable spot. With several possible outlines, **Other outline** (N) cycles them. Typical use: an 8' × 5' corner walked inside the basement, next to the mechanical room, added to Mechanical.
- **Cut it out of the area it lies over.** The same choice has an **Also cut out of “<area>”** box for each area the piece overlaps (e.g. the finished basement), ticked by default, so totals don't count it twice. It applies to a new area too. When a cut would leave a hole or split the area in two (a piece in the middle of a room), the box is greyed out with the reason.
- The piece's corners are snapped onto nearby corners and walls of the areas around it before the edit, so walls that are off by rounding noise come out as a clean notch, never a hairline hole or sliver. Walls that survive whole keep their curve and moved dimension label; Undo restores the areas and the walk.
- Adding or cutting a piece leaves clean outlines: corners closer than about 1/2" are merged and corners on a straight run (within 1/8") are dropped, in the piece and in both edited areas, so no 0'0" walls or extra corners appear. `node scripts/test-piece.js` checks this, including a piece whose corner lands exactly on a corner shared by both areas.
- Shared geometry in `core.js`: `polygonBoolean` (union / difference / intersection of simple outlines), `shapeWithPiece`, `snapPieceToShapes`, `overlapArea`.

### Fixed
- **No more 0'0" walls when a moved wall lands on a corner.** Moving a wall or corner onto its neighbour (Fence move, Move wall, Move corner, or dragging a corner) left both points in the outline, so the drawing showed a 0'0" wall and an extra corner, in every area that shares that corner. The two points are now merged, and a corner left on a straight run is dropped. Dimension-label nudges and curves move with their walls, and the Fence selection stays on the moved corners. Desktop only for now; the phone page's move tools still need the same step.

### Changed
- **Direction first previews a wall; Enter draws it.** With the walk box empty, an arrow key, a compass direction or a bare `r` / `l` / `u` / `d` + Enter now previews the *wall* to the next lined-up corner. Before, the arrow keys and compass previewed a pen jump, so Enter moved the pen without drawing anything. Pressing the same direction again goes to the next corner, as before. Typing a length while a direction is previewed resizes the preview as you type (e.g. ← then `3` shows "← 3'0\" wall"), so direction-then-length works as well as length-then-direction. **Enter draws the wall** and lines up the next corner the same way (`→ ⏎ ⏎ ⏎`).
- **Moving the pen without a wall is an explicit choice:** **Shift+Enter** on a preview, or the **Move pen only** button. Labels use an arrow and words ("← 2'0\" wall", "→ 8'0\" move pen (no wall)"), never a bare letter that reads like a number.
- A typed wall (e.g. `3 d`) while a preview is showing now replaces the preview instead of first drawing the previewed wall.
- **A pen move that stops a walk closing is pointed out.** When the walk would close (along walls, or back at the start) if its pen moves were walls, a prompt says "Step 2 is a pen move, not a wall" with **Make it a wall** (Enter) or **Keep walking** (Esc). Making it a wall then brings up the usual new-piece choice. Before, the walk was silently skipped.
- The new-piece choice and this prompt each come up once per walk: an answer (or Esc) sticks through Undo.
- **Basement finished / unfinished comes from the drawing.** When a building's basement floor has both *finished* and *unfinished* areas drawn (a finished basement with an unfinished mechanical room, say), the Basement panel, the Totals panel and the export's summary line now split the basement by those areas: "From drawn areas: 1,080 finished · 120 unfinished (90%)". Before, the drawn unfinished room was ignored and the typed % finished (usually 100) won. **Set % by hand** switches back to typing a % (it starts from the drawn share); **Use drawn areas** returns to the automatic split. The Area (sf) override still applies, and the split is scaled to it. A basement drawn as one outline, as in older files, keeps using the typed % exactly as before. With no main floor drawn and no Area override, the basement area is now the drawn basement instead of 0.
- **Walk offers are short and readable.** The *Shape closed*, *Enclosed area* and *Preview* boxes in the sidebar now show a one-line headline (e.g. "Enclosed area: 40 sf") and big buttons labelled with their keys (Enter, Esc, N). The explanation that used to sit under each headline in small print moved behind a **?** button. When the enclosed-area offer and a snap preview show together, only the enclosed area has the green primary button, because that's what Enter does; the preview offers **Step here instead**. Keyboard behaviour is unchanged.

### Not yet
- The phone page (`m/index.html`) still closes every walk as a new area.
## [0.46.0] — 2026-11-27

### Added
- **Right-click menu** on an area, a wall or a corner (Edit mode; areas also in Walk mode between walks). An area: Move or Copy by a typed offset (`10 6 r` is 10'6" right), by dragging (it lines up with other areas' corners and edges), or by picking two points; Rename; Change floor; Edit; Delete. A wall: Move by offset, Insert vertex, Remove. A corner: Move point by offset, Delete point. In Walk mode between walks, right-clicking a corner opens its point actions first, then its area's actions under the area's name. A wall works the same way in Walk mode (Move wall by offset, Insert point, Remove wall); where two areas share a wall, the smaller one's is used. Wall and corner menus outside Edit mode start with **Edit wall** / **Edit point**, which opens it in Edit mode with its sidebar tools. Every action can be undone.
- **Line up by direction.** In any move-by-offset box (the right-click menu's point, wall, area and copy moves, the Edit sidebar's Move boxes, and the Fence move box), a direction alone (`r` `l` `u` `d`, or an arrow key) moves to the next corner lined up that way, on the same line or level with it across, for example to straighten a slanted wall. The distance shows under the box before Enter ("→ 2'0\""); the same direction again goes to the next corner; "Nothing lines up to the right." when there is none. A distance plus a direction works as before.
- **Just type with something selected (Edit mode).** With a corner, wall or area selected and no box focused, typing goes straight into its Move box, as it already did in Fence mode: `r` Enter lines a corner up, `3 r` Enter moves it 3'. An arrow key starts a line-up that way. Esc in the box clears it and leaves it; M, ?, Esc to deselect and the wall-removal keys work as before. The area Move and Copy boxes now also apply on Enter.
- The menu's Move wall / Move point use the shared-wall move from 0.47.0 when it is present, so a wall or corner shared with another area moves in both (per the sidebar's *Also move* tick).
- Right-clicking inside an overlap of two areas (0.47.0's red strip, when present) puts **Add to “A”** / **Add to “B”** at the top of the menu under "Overlap: N sf", above the area's own items. Built in the OSASI-Web copy of the app (its `feature/9`) and brought back here.

### Fixed
- Cancelling the phone share sheet when saving no longer falls through to a second download.

---

## [0.45.3] — 2026-11-23

### Fixed
- **Measure no longer makes the pointer lag.** With Measure on, every mouse move that changed the snapped point redrew the whole sketch (every shape, fill pattern and label), rebuilt the sidebar and restarted autosave — about 5 ms each on a small sketch, and much more zoomed in or with a scan loaded, so the pointer could feel like it was wading through molasses. Mouse moves now redraw only the measuring line, its length and the snap cue, at most once per screen refresh (about 50× less work per move). Clicks still do a full redraw.
- **Measure works in Fence mode.** With Fence active, each Measure click also started a new fence, so the slightest mouse movement during the click replaced what you had fenced with a tiny, usually empty, selection. While Measure is on, clicks now only pick measure points; the fence selection stays, and fencing works again once you click Done measuring. Clicks on a corner or wall now take the point in Fence mode too (a press used to reach the fence drag, whose redraw removed the clicked element before the click arrived), and the same holds for click-tracing a scan in Walk mode. This folds in the fix from PR #49, which is closed in favour of this release.
- **Measure clicks on a corner no longer drag the corner.** In Edit mode, pressing on a corner with Measure on also started a corner drag, so a mouse wobble of 4 px during the click moved (and selected) that corner. With Measure on, corners and labels no longer drag; the click only picks the measure point.
### Changed
- **Readable labels on exports.** The drawing is captured at screen size and then shrunk to fit the page, and its wall lengths and area labels shrank with it: on a Letter page with two floors stacked, captured from a wide screen, they printed at about 4 px. When the drawing has to shrink, the export now re-runs with the labels enlarged by the shrink factor (up to 3x), so they print at about their on-screen size (about 11 px in the same test). The on-screen label size is unchanged.
- **Floor captions no longer mix living area with carports and decks.** A floor's caption on a multi-floor export showed one total of every shape on it (e.g. "Main floor — 1500 sq ft" was finished area + carport + storage). It now lists each area type with its own total, interior areas first: "Basement — Finished basement 981 sq ft · Carport 320 sq ft · Misc / other 44 sq ft".
- **Label size slider goes to 300%** (was 200%).
- **Remove a measurement by clicking it.** Click a pink measurement (its line or its length) on the drawing to select it; it gets an orange highlight and a red ×. Press Delete or click the × to remove it (Undo brings it back); Esc or a click elsewhere deselects. Pointing at a row in the Measurements list lights that measurement up on the drawing, and clicking the row selects it. None of this appears on exports.
- **Subtitle can be edited.** The line under the title on exports came from the saved file and had no box to change it. The Export preview now has a Subtitle box; leave it empty for the standard "Not to scale — dimensions as labeled" note. It is saved with the sketch.
- **Area names no longer overlap their square footage at larger label sizes.** The gap between an area's name and its "sq ft" line was fixed in pixels; it now grows with the label size.
- **Saved images use a sans-serif font.** The sketch's labels had no font set, so a saved PNG fell back to a serif font; exports now set Arial / Helvetica / sans-serif.
- **Drag labels on the export preview.** Wall lengths and area labels can be dragged right on the previewed page; on release the move is stored exactly as a drag on the canvas would store it (per-wall nudge / area-label offset, in feet), so the canvas and every later export match. Undo (after closing the preview) reverses it. A label dragged outside the drawing makes the page refit around it, so it can land slightly off the drop point.
- **Clear all clears only the floor you are on.** It sits under that floor's list but used to wipe the measurements on every floor.
- **Export preview: Text size slider and a resizable window.** The preview has its own Text size slider (the same setting as Label size on the toolbar) that rebuilds the preview as you drag. The window opens larger, can be resized from its bottom-right corner, and the page refits to it. Releasing a drag outside a dialog no longer closes it.
- **Move a fence by typing.** With a fence selected, typing an offset (e.g. `3'6 r`) goes straight into the move box, and Enter moves the selection — no clicking into the box or pressing Move. The cursor stays in the box for the next move; Esc there clears the box and leaves it, so Delete and Esc act on the fence again. With the box empty, Ctrl+Z / Ctrl+Y undo and redo the move (not just the box's text).

---

## [0.45.2] — 2026-11-23

### Fixed
- **No more blank file plus a second copy when saving.** Save As opens the save window, which creates the file straight away; if writing into it then failed (seen in OneDrive-synced folders, which can hold a brand-new file for a moment), the error was swallowed and the app downloaded a second copy, leaving a 0-byte file beside it. Now the write is retried once; if it still fails, the empty file is removed and a message says the save did not work. An empty image (the browser could not draw it) is reported instead of saved. Desktop and phone pages.

---

## [0.45.1] — 2026-10-13

### Fixed
- **Phone: your sketch is kept as you draw.** The phone page now autosaves the working sketch, an open walk included, after every change and when the app goes to the background, and restores it on start-up ("Restored your last sketch"). Before, only Save kept anything, so a reload or an update lost unsaved work. Desktop already did this.
- **Phone: the version is always readable.** The header showed "CValRSketch v0." with the number cut off by the buttons; the version now sits on its own line under the name.
- **"Version X is ready" instead of a silently old copy.** On a slow connection the app falls back to its cached page after a few seconds; when the newer page then finishes downloading, both pages now offer **Reload**, and the sketch is kept.

---

## [0.45.0] — 2026-10-07

### Added
- **Set the floor of fenced shapes in one go.** In Fence mode, once the fence captures shapes whole, the panel shows a floor picker and **Set floor (N shapes)**. It moves them all to that floor (handy when a storey was drawn on the wrong level) and switches to it. Undo-able; offsets are left where they are.

### Changed
- **Labels can be dragged in Walk mode.** Area labels and dimension labels were draggable only in Edit mode; they now also drag in Walk mode whenever no walk is in progress, so a label that lands in the wrong place (e.g. a wraparound deck whose label sits inside the house) can be moved right after closing the area. Not active mid-walk, while tracing, measuring, or picking a move. The click that ends a drag no longer drops a start point.

### Fixed
- **Phone: reversed walls keep a true description.** After *continue from the start* (0.44.2), each wall's text was rewritten as just its length and a direction letter, so a 45° wall read like a straight one. A diagonal wall is now written as its two components (e.g. `7'1" u, 7'1" l`), which reads correctly in the wall list and re-enters as the same wall.

---

## [0.44.2] — 2026-10-04

### Added
- **Phone: continue a walk from its start.** Tap the green start of an open walk and the pen moves there; new walls go the other way round. For when the walk can't get back to the start (a fence, shrubs), so the unreachable stretch is the one the app closes. Tap the start again to switch back.

---

## [0.44.1] — 2026-10-02

### Changed
- **Corner dragging uses a crosshair pointer** instead of the four-way move arrow, which hid the exact spot the corner would land on. Over a traced image, the **magnifier** (the same one used for clicking corners) follows the corner while you drag.

---

## [0.44.0] — 2026-10-02

### Added
- **Drag corners with the mouse** in Edit. Press on a corner and drag: it follows the pointer, snapping to other corners and rounding to the inch, and the wall lengths update as you go. A corner shared with another area (the end of a split line, say) moves in both, so the areas stay joined. A plain click still selects the corner; one undo reverses a drag.
- **Hold Ctrl while dragging to square a corner up.** Each wall to a neighbouring corner that is nearer plumb than level becomes exactly plumb (and the other way round), with a magenta guide to the corner it lines up with. Handy for a corner traced or imported a few inches off.

---

## [0.43.1] — 2026-10-02

### Changed
- **The walk start is a flagged START pin** instead of a small green dot, so it is easy to find when it is time to close — the dot was easily mistaken for a corner or lost against a traced image. While clicking corners on an image, the pin grows and reads **CLICK TO CLOSE** when the cursor is on it. The pen (where the next wall starts) stays the red dot. Screen-only; never exported.
- **Garage fill is now a light grey** (`#e3e4e6`). It was a cream almost identical to Enclosed living, so a garage split off the house read as more living area. Applies to existing sketches too, since fills come from the area type.
- **Removing a wall lets you choose how the outline closes.** *Merge (delete this wall)* always dropped the wall's end corner and joined its neighbours with a straight line, so removing the cut left by a Split (to put a garage back into the house, say) collapsed one area into a wedge instead. *Remove this wall…* now lists every sensible result with a magenta preview and the area after: **merge with the area on the other side** into one (keeping either area's type), **run the walls on each side on until they meet**, or **join straight across** dropping the corner at either end. Tab (or *Next*) cycles, Enter applies, Esc cancels; one undo reverses it.

---

## [0.43.0] — 2026-10-02

### Added
- **Zoom and pan the drawing.** The mouse wheel — or a trackpad pinch — zooms about the cursor, so the point under it stays put. Drag with the middle mouse button to pan, or turn on **✋** at the bottom-left and drag with the left button (handy on a trackpad). The controls at the bottom-left of the drawing zoom out and in, show the zoom, and **Fit** returns to the automatic whole-plan view. Clicks that end a pan drag do not also draw, pick or select.
- Zooming in makes precise clicks practical: calibrating an image, clicking corners to trace it, measuring, picking a start point.
- **Exports always print the whole plan**, whatever the zoom on screen; your zoom is restored afterwards. Loading or starting a sketch starts at Fit.

---

## [0.42.1] — 2026-10-02

### Changed
- **Image opens the file picker** when there is no image yet, instead of showing a panel whose only action is *Load image…*. Cancel the picker and the panel is still there; with an image already loaded, Image opens its controls as before.

---

## [0.42.0] — 2026-10-02

### Added
- **Trace a scan by clicking its corners.** With a scaled image on the floor, Walk mode offers **✎ Click corners on the image** (and the Image tab's *Scale set* box offers *✎ Trace it — click the corners*). The first click sets the start corner; each click after that adds a wall from the pen to the clicked corner, its length and direction worked out from the image's scale. Walls within 2° of square are squared up and lengths are rounded to the inch, unless the click lands exactly on an existing corner. Clicking the start corner closes the shape (the usual close offer appears).
- A **magnifier** — the scan itself at 5×, with a crosshair — follows the cursor so a corner can be hit exactly, and a live magenta line shows the wall and its length before you click.
- Clicks snap to existing corners; **Shift** keeps the wall level or plumb, **Alt** turns snapping off. Undo removes the last wall, and typing walls still works alongside.

---

## [0.41.2] — 2026-10-02

### Fixed
- **Could not set a start point over a traced-over image.** In Walk mode a click drops the start point only when it reaches the bare canvas, and the image caught every click on it — so with a scan loaded there was nowhere to click. Outside Image mode the image now lets clicks through (start point, Text labels, the double-click floor menu); in Image mode it still catches them, so it can be dragged.

---

## [0.41.1] — 2026-10-02

### Fixed
- **Calibrating an image gave no sign that it worked.** The view always refits to what is on the canvas, so with nothing drawn yet the picture looked exactly the same after setting its scale; the only change was a small "currently … wide" figure. Now a green **✓ Scale set** box says what the scale was set on and the image's new width, the line you calibrated on stays on screen in magenta labelled with its length (Image mode only, never exported, and it moves with the image), and the button reads *Calibrate again…*. The box suggests checking with 📏 Measure against a dimension printed on the plan.

---

## [0.41.0] — 2026-10-02

### Added
- **Trace over a scan.** A new **Image** mode puts a scanned or photographed floor plan under the sketch, so the perimeter can be walked straight over it instead of re-typed by eye. Load the image and drag it into place. Set the scale the way a plan is read: *Calibrate…*, click two points a known distance apart (a wall, a dimension line or the printed scale bar) and type that distance; the image scales about the first point. **Fade**, **Lock it in place**, a **per-floor** assignment for multi-storey jobs, and **Show on top of the drawing** for checking a finished trace (a completed area's fill hides the scan beneath it).
- The image is stored in the sketch file as a downscaled JPEG (longest side 2,200 px), so a saved sketch travels with the plan it was traced from. It is tagged as a screen-only overlay and never reaches an export — a client deliverable must not carry someone else's drawing under it.
- Help has an **Image** topic, with a link to the mode.

### Notes
- The image is kept out of undo history, the crash-recovery autosave and **Recent** (a few hundred KB each time would fill the browser's storage and stop the autosave). Reopening from Recent brings the sketch back without its image; the sketch file keeps it.
- Built on the original *trace over a scanned plan* branch (PR #24, cut at 0.32.1), brought up to date with 0.33–0.40.

---

## [0.40.0] — 2026-10-02

### Added
- **Help points at the real controls.** Each Help section starts with a row of action links — *▶ Fence*, *📏 Measure*, *⌨ Segment box*, *🧭 Compass*, *📐 Import PDF…*, *🖨 Export / Preview*, *Basement panel* and so on (24 in all). Hovering one outlines the actual control wherever it sits — toolbar, floor bar or sidebar, scrolling the sidebar to it if needed. Clicking one does what that control does (switch mode, start Measure, open Import, put the cursor in the segment box) and flashes it, so the reader learns where it lives and may not need Help next time. Controls that are only pointed at — a list, a panel, the compass — are outlined and scrolled to. A control that is not on screen yet (the Basement panel before there is a building) says so on the link.
- Nothing that discards work — New, Delete floor — is run from Help.

---

## [0.39.1] — 2026-10-02

### Changed
- **The Help pin does something you can see.** Before, pinning only made Help reopen with the app — during a session it behaved the same either way. Now an **unpinned** Help is a read-then-go reference: it closes as soon as you start working (a click in the drawing, or any change to the sketch — a wall added, a shape edited). A **pinned** Help stays open while you draw, its title reads *Help · pinned*, and it reopens with the app. It floats either way (docking it beside the sidebar was considered and dropped: too crowded next to the drawing).

---

## [0.39.0] — 2026-10-02

### Changed
- **Help shows only what you pick.** The topic chips are now switches: each one shows or hides its section, so the panel holds just what you need (say Walk + Keyboard while sketching). **Follow** (on by default) adds the section for what you are doing now and swaps it as you change mode or tool; it is drawn dashed so it is clear it came from Follow, not from your picks. **All** shows every section; click it again to clear. With nothing picked and Follow off, Help says so. Your picks are remembered with the panel's position and size.

### Fixed
- A Help panel resized while its tab was in the background could save a collapsed size and reopen as a thin strip. Only a size set while the page is visible is kept, and a saved size is never smaller than the panel's minimum.

---

## [0.38.0] — 2026-10-02

### Added
- **Help follows what you are doing.** It opens at the section for the current mode (Walk, Edit, Split, Fence, Text) or tool (Measure), marks it, and moves with you as you switch — so a pinned Help panel always shows the part that applies.
- **Help covers the whole app**: sections for every mode, Measure, floors and buildings, the basement (including *Match to main floor outline*), PDF import, export and saving, and a keyboard-shortcut list taken from the shortcuts the app actually has. A row of topic chips at the top jumps between them.
- **F1 or ? opens and closes Help** (when you are not typing in a box).

---

## [0.37.1] — 2026-10-02

### Changed
- **Help floats instead of popping up.** It opened as a window over the middle of the drawing that had to be closed before drawing and reopened to read again. It is now a panel that stays open while you draw (the canvas and keyboard work underneath it), drags by its title bar, resizes from its corner, and remembers its position and size. **📌** pins it: a pinned Help reopens with the app. The ❓ Help button toggles it. Position and pin are kept in this browser only, not in the sketch.

---

## [0.37.0] — 2026-10-02

### Added
- **❓ Help** in the top bar opens a reference window: typing a wall (lengths, directions, turn angles, batch entry, diagonals from parts), the compass, start point and offset, snap-to-vertex and pen-jump, closing, and a line on each of the other tools.

### Changed
- **The Walk sidebar keeps to the drawing in hand.** The Format card and the long hints under *Start point* and *New segment* moved into Help; in their place is a one-line example (`16'4 u` · `10 r 45` · `16'4 u, 26'9 r`) with a *Syntax & shortcuts* link. *Current Shape* appears only once a wall has been typed. Measurements, Areas, Basement and Totals now sit in view instead of below the fold.

---

## [0.36.1] — 2026-10-01

### Added
- **Basement from the main floor at import.** When a PDF has both a main floor and a basement, the import dialog offers *Basement: use the main floor's outline* — the same as *Match basement to main floor* afterwards, applied only to the buildings coming in from that PDF.
- **The basement match where you work on the basement.** On the basement floor tab in Edit mode, and whenever a basement area is selected, the Edit panel shows the basement outline against the main floor ("basement outline 1648 sf · main floor 1716 sf (−68 sf)") with a *Match to main floor outline* button. It edits the drawing — the basement shape becomes a copy of the main-floor outline — not just the total; Undo restores it. Previously it lived only in the Basement panel at the bottom of the sidebar.

### Fixed
- **Overlapping area labels.** Another floor's faded label (a basement under the main floor, a suite over the garage) printed on top of the active floor's label when their centres coincided. It now steps down until it clears.
- **The import dialog side-scrolled** on a typical laptop screen; it is wider, its pickers narrower, and the floor names wrap, so the table fits.

---

## [0.36.0] — 2026-10-01

### Added
- **Match basement to main floor.** The Basement panel shows each building's drawn basement area against its main-floor footprint ("Basement drawn: 1648 sf · main floor: 1716 sf (−68 sf)") and offers *Match basement to main floor*, which replaces the basement outline (finished/unfinished areas on the basement floor) with a copy of the main floor's enclosed-living outline, keeping the old area type and label, and sets the basement area back to auto. Decks, patios and other areas on the basement floor are left alone; Undo restores the old outline. For the common case where the appraiser has verified the above-grade walls and the exposed part of the foundation agrees with them, but a traced basement outline — an iGUIDE scan taken from inside, where the outside face of the foundation is inferred — does not.

---

## [0.35.0] — 2026-10-01

### Added
- **Excluded rooms come in as their own areas.** White rooms enclosed inside a floor (iGUIDE's excluded rooms — garage, unheated sun room, utility) are found, and the combination whose total matches the excluded area the PDF states is cut off from the floor. Each is named from the label printed inside it and typed from that name (Garage → Garage; Sun Room / Porch → Open covered porch; anything else → Misc). A room's exterior walls go with it; walls it shares with the house stay with the house — the usual appraisal convention, which credits the house slightly less than iGUIDE does (Eagle Bay: 1,725 sf vs iGUIDE's 1,741). When no combination of white rooms comes within 6% of the stated figure, the floor is left whole with a note.
- **Decks, porches, patios and balconies are traced** from the closed thin outline around their label. A label without a closed outline is listed in the dialog to draw by hand.
- **Floors are stacked.** Each floor page is turned so its walls run the way the main floor's do, at whichever quarter turn its compass agrees with (or, for a floor scanned separately with its own north, whichever lands its walls best), then slid until its walls land on the main floor's walls. Placements that are a judgment call — a suite shorter than the garage under it, a turn the compass does not confirm — are flagged *check position*.
- **Neighbouring shapes share their corners.** Floor, excluded rooms and outdoor areas are traced separately, so where they meet their corners used to land a few inches apart, leaving clusters of dots and 4–6" zigzag edges. Corners of neighbouring shapes within 9" now become one shared corner (placed where the floor had it), and no edge shorter than 3" survives.
- The import dialog shows, per row, whether it is a floor, an excluded room or an outdoor area, how it was turned and placed, and on the floor row the excluded rooms' traced total against the stated one.

### Changed
- The basement area set on import counts only the basement floor itself, not a patio traced on the basement page.

Tested on the same six iGUIDE PDFs as 0.34.0: excluded rooms were split on every traced floor that states an excluded area (10 floors), their traced total 1–14% above the stated figure because they also take their exterior walls; five of seven lower levels line up under their main floor without a flag; five placements are flagged *check position* (two suites over garages, a carriage-house lower level, and a cabin's upstairs and basement).

---

## [0.34.1] — 2026-10-01

### Fixed
- **A new release showed up only after a second reload.** The service worker answered page loads from its cache first and refreshed it in the background, so the first visit after a release (0.33.0 and 0.34.0 included) still showed the previous version. Pages are now fetched network-first, revalidating past the browser's own HTTP cache; the cached copy is used when offline or when the network takes more than 4 seconds (weak field signal), and the fresh page still lands in the cache. Scripts and other assets stay cache-first: they are versioned (`?v=`) or cleared by the cache-name bump. Offline, the mobile page falls back to the mobile shell rather than the desktop one.

---

## [0.34.0] — 2026-10-01

### Added
- **Import a floor-plan PDF.** *📐 Import PDF…* reads an **iGUIDE** floor-plan PDF and creates one shape per floor. The outline comes from the PDF's own vector drawing: every non-white filled path is painted into a ~1/4"-per-pixel bitmap, the region the page edge cannot reach is the footprint, and its traced outline is simplified and each wall re-fitted to the traced pixels so corners land where the drawn walls meet. On the plans tested (six iGUIDE PDFs, 18 floors) traced areas were within 1% of iGUIDE's stated exterior + excluded area on all but three floors (worst 2.7%, from post stubs iGUIDE leaves out), and on the plan checked point by point every corner was within about half an inch of an exact vector trace.
- An import dialog lists every floor found with its page, a floor and area-type picker, the traced area beside the area iGUIDE states, and a ✓ / ⚠ check (1% threshold). Floor titles pick the tab (Basement → basement / finished, Upstairs / 2nd / Above … → upper, Main / Ground → main).
- Multi-building iGUIDE files (e.g. a house plus a carriage house) come in as separate buildings, named from iGUIDE's overview pages and set side by side; the usual *Add file* naming dialog appears when there is more than one building or the sketch already has work in it.
- The basement area is taken from the traced basement rather than the main-floor footprint (which, straight after import, still includes the garage).
- Floor-plan formats are *format profiles* in `pdf-import.mjs`; iGUIDE is the first. A PDF from an unknown format says so instead of importing nonsense.

### Notes
- Rooms iGUIDE excludes from floor area (garages, unheated sun rooms) are inside the traced outline — use **Split** to cut them off. Decks, porches and patios are not traced. Floors are placed where each page draws them; iGUIDE does not line floors up across pages, so check how they stack.
- A floor whose walls are open on one side (a loft open to below) has no closed outline and is skipped with a note.
- Privacy: the PDF is read in the browser and never uploaded. Import needs a served page (the hosted app or a local web server); a page opened from disk, or a saved app copy, explains this instead.
- Third-party: Mozilla PDF.js 6.3.289 (Apache-2.0), legacy build, vendored unmodified in `vendor/pdfjs/` and loaded only when a PDF is imported; documents are opened with `isEvalSupported: false`.

---

## [0.33.0] — 2026-10-01

### Added
- **Measure anywhere.** A **📏 Measure** button in the toolbar (or press **M**) arms the measuring tool: click any two points and a labeled measurement drops between them. Points snap to the nearest corner, then to the nearest straight wall, and otherwise land exactly where you click; hold **Alt** for a free point, **Shift** to keep the line level or plumb from the first point. A live line and length follow the pointer after the first click, with a cue showing what it will snap to (square = corner, diamond = wall). The tool stays on for the next measurement; **Esc** drops a half-made one, a second **Esc** (or *Done measuring*) turns it off.

### Changed
- The old *Measure offset* tool (vertex-only, one measurement per click of the button) is replaced by the above; clicks while measuring no longer select or edit what is under them.
- **Measurements belong to a floor.** New ones are drawn, listed, fenced and exported only on the floor they were made on, and follow floor renames and deletes. Measurements in older files have no floor and still show on every floor.

---

## [0.32.1] — 2026-09-29

### Changed
- **Save app copy explains itself first.** A short notice says the copy is free software under the AGPL-3.0, links to the licence and the notice, and offers **Save** or **Cancel**. It is not an "I agree" step: the licence asks nothing of someone who only uses the app.

### Fixed
- **A saved app copy now carries its licence.** LICENSE and NOTICE are embedded in the saved HTML, as the AGPL requires of a copy that is passed on, and the About dialog in a saved copy opens them from inside the file. Previously its LICENSE and NOTICE links pointed at files that are not beside a single saved page.
- LICENSE and NOTICE are in the offline cache, so Save app copy works offline too.

---

## [0.32.0] — 2026-09-13

### Added
- **A closed walk offers to close itself.** Walking the last wall back to the start used to leave the sketch sitting there until **Close Shape** was clicked. Now an offer appears in place, the same way the enclosed-area offer does: **Enter** on an empty segment box accepts it and opens the new-area picker, **Esc** or **Tab** declines and leaves the walk untouched, and both choices are also buttons. On mobile it is a bar above the keypad, so there is no reaching for the ✓ in the header.
- The region the closed walk would become is washed green on the drawing while the offer stands. It is tagged `ui-overlay`, so it never reaches an export.

### Changed
- Declining sticks for the walk in hand and no longer: change the walk — including undo then retyping the same wall — and close it again, and the offer comes back.
- The offer takes precedence over a snap preview when Enter is pressed on an empty box, matching how the enclosed-area offer already behaved, so snap-stepping onto the start point closes the shape rather than stepping again.

---

## [0.31.0] — 2026-09-10

### Added
- **Curved walls (arcs).** In Edit mode, a selected wall's sidebar has a **Curve (arc)** section: type a **rise** — the distance the wall's midpoint moves off the straight line — choose **Outward** or **Inward** (or type a leading minus), and **Make arc**. The wall becomes a circular arc through its two vertices; **Straighten** removes it. The mobile wall editor has the same row.
- Areas everywhere (centroid labels, Totals, gallery and export summaries, basement helpers) include the circular segment each arc adds or removes.
- Curved walls export as true arcs (SVG/PNG), are selectable along the curve, keep their dimension label (chord length) at the crown, and are kept in view/crop bounds.

### Changed
- Save format: shapes may carry `arcs` — `{ [wallIndex]: rise }` in feet, positive outward. Older files load unchanged; files with arcs open as straight walls in older versions.
- Split, split-project, insert-vertex and delete-vertex keep each arc with its wall (the wall that is cut or merged loses its arc); copy keeps arcs; re-walk drops them along with the label nudges.

## [0.30.2] — 2026-09-10

### Changed
- **New-area dialog simplified.** Two text boxes read as two places for free text. Now: **1. Type** (the buttons — fill, legend entry, which totals it counts in), then **2. Label** (your own wording, e.g. *Enclosed porch / sunroom*). The “Or type it” box, which only matched a type name and silently ignored anything else, is gone.
- **Label follows the type.** The label starts as the chosen type's name (“Open covered porch”) and changes when you click another type, until you type your own wording; a blank label falls back to the type name. Most areas are one click and Enter.

---

## [0.30.1] — 2026-09-10

### Fixed
- **New-area label did not stick after clicking a type.** Clicking a type button left the keyboard on that button, and the walk-mode rule “a printable key with nothing focused starts typing in the segment box” pulled the label text into the walk box behind the dialog, so the shape kept its default *Area n* name. Dialogs now own the keyboard, and a type click hands the caret back to the label field.
- **Phantom leg after closing a shape.** A snap preview left over from `u` + Enter stepping survived Close Shape; the next Enter committed it as a segment from the drawing origin, leaving a stray dashed line (and, after a save, a stranded unfinished walk far from the house). Closing a shape now clears the preview.
- **Enter did not take the enclosed-area offer while a snap preview was showing.** Reaching the vertex by `u` + Enter stepping leaves a snap preview on screen, and Enter went to that preview: the pen stepped on up the wall, and the next offer (now doubling back down that leg) closed with a stray line. Enter now takes the yellow offer whenever one is showing; to step instead, click *Accept* in the preview box or press Esc (drops the offer) and then Enter. Candidates that retrace a walked leg are no longer offered at all. The preview box says so while an offer is up.

---

## [0.30.0] — 2026-09-10

### Added
- **Fence can delete.** The Fence tab already captured vertices for a group move; it now has *Delete fenced* (and the Delete / Backspace key) which removes whatever the fence captured *whole*: shapes with every vertex inside, an unfinished walk with all its points inside, offset measurements with both ends inside. Partly captured things are left alone, so a fence that clips a corner of the house cannot take the house. The button names what it will remove, the confirmation lists it, and it is one undo step. Handy for a stray unfinished walk sitting far from the drawing — fence it and delete.

---

## [0.29.0] — 2026-09-10

### Added
- **Enclosed-area offer.** Walking a few legs that end on an existing wall used to leave *Close Shape* with only one move — a straight line back to the start — which cut a triangle through the room. Now, whenever the pen sits on an existing wall or vertex (and the walk started on one), the app looks for runs of existing walls from the pen back to the start. The region the walk fences off is highlighted in highlighter yellow with its area, and the run of walls it would borrow is drawn thick. **Enter** with an empty box, or *Close along walls*, closes the shape along those walls; when several regions qualify (smallest first, never one that swallows an existing shape) **N** or *Next option* cycles them; keep typing walls to ignore the offer, or **Esc** to drop it so *Close Shape* falls back to the straight line. The offer reappears at the next qualifying vertex. Works from a single walked leg across a notch.
- **New-area picker.** Closing a shape opens one dialog instead of two prompt boxes: the label, a grid of type buttons with fill swatches, and a text box that accepts a key or the first letters of a name. The type is pre-suggested from the floor and building (basement → finished, a building named Barn/Shop/Shed/Garage/Carport → that type). Enter = OK, Esc = cancel and keep the walk. Types stay a fixed list because each has its own fill and legend entry.

---

## [0.28.0] — 2026-09-10

### Changed
- **Compass rose** replaces the four-arrow pad and the angle picker. It is a pie of *absolute* directions — up is always the top of the drawing, so there is no question of which baseline an angle is measured from. A *Steps* switch gives 8 wedges at 45° or 16 at 22.5° (finer is too small on some screens). Beside it, a list shows every direction with the typed command it stands for (`u`, `u 45`, `d -22.5`, …); hovering a wedge highlights its list entry and picking from the list highlights the wedge, so the grammar is learned by seeing it. With a length typed, clicking a wedge adds the wall; with a direction chosen first, Enter / Add uses it. Non-cardinal directions map to `u <angle>` / `d <angle>`, which the parser treats as absolute whatever the previous wall did. ← ↑ → ↓ still add the four cardinals; empty-box behaviour (pen-jump) is unchanged.

---

## [0.27.1] — 2026-09-10

### Fixed
- **Export / Preview from the gallery produced a blank page.** The gallery draws into the canvas as UI overlays, which the export strips. With the gallery on the canvas the export now builds a *buildings sheet*: one panel per building (the active floor, or the building's main level), laid out in a grid at one common scale, each captioned with building, floor and area — every building on one page. The preview's Building menu calls this *All buildings — one sheet (as on canvas)*. Single-building and per-building exports are unchanged.

---

## [0.27.0] — 2026-09-10

### Added
- **Mark and delete, visually.** Every gallery panel carries a tick box at its corner; ticking marks that building for deletion (red dashed frame) without opening it. Opening a building shows *Mark for deletion* and *Delete this building…* on the floor bar, so you can look at it full-screen — no ambiguity about which one — and either mark it or delete it there and then; marks survive going back to the gallery. *Delete marked (n)* — floor bar and gallery sidebar — removes every marked building's shapes, basement settings and names after one confirmation listing them, as a single undo step. *Clear marks* unticks everything. Marks are session-only and cleared by Load / New.

---

## [0.26.0] — 2026-09-10

### Added
- **Manage buildings.** *Manage…* on the floor bar (and *Manage buildings…* in the gallery sidebar) opens a table of every building with its shape count and area. Per row: **Rename**, **Merge into…** (moves the shapes across and drops the duplicate name; the target's basement setting wins), **Delete** (removes the building's shapes, basement setting and name — confirmed, one undo step). *Remove unused names* drops names that have no shapes; *+ Add building* is there too. Renaming onto an existing name now offers a merge instead of refusing. Deleting the building on the canvas returns the view to All.

---

## [0.25.1] — 2026-09-10

### Changed
- **Wording.** The header chip and the optional export credit now read *provided by osasi.org*. *Shared to osasi.org* could be read as the sketch being sent to the site, which it never is.

---

## [0.25.0] — 2026-09-10

### Added
- **Angle picker beside the compass pad** — 0°, 22.5°, 45°, 67.5°. With an angle picked, an arrow key or pad click adds the wall as `<length> <dir> <angle>`, so it follows the existing angle convention: a turn from the previous wall for right/left, or degrees clockwise from the cardinal base for up/down and the first wall. The picker stays set until changed.

---

## [0.24.0] — 2026-09-10

### Added
- **Arrow keys for direction.** With a length typed in the New Segment box (`16'4`, `12`, `3'6"`), pressing ← ↑ → ↓ adds the wall in that direction — no `u`/`d`/`l`/`r` needed. With the box empty the arrows still pen-jump to the next aligned vertex.
- **Compass pad.** An on-screen ↑ ← → ↓ pad under the New Segment box does the same by click, for mouse or touch work. (`compassDir()`, `isLengthOnly()`.)

---

## [0.23.2] — 2026-09-10

### Fixed
- **Sidebar crowding on the right.** The New Segment row (input + Add / Dictate / Train) and the Start Point row overflowed the 360 px sidebar, clipping the last button and adding a horizontal scrollbar. Text inputs have an intrinsic minimum width; they now shrink (`min-width: 0`), buttons keep their size and wrap only when the panel is genuinely too narrow, and the sidebar hides horizontal overflow.

---

## [0.23.1] — 2026-09-10

### Fixed
- **Walk mode needed a click into the segment box before typing.** The box now takes the caret when the Walk tab is chosen, after Load and New, and on startup; and a printable key pressed while nothing has focus is routed into it (`focusWalkInput()` + the global keydown handler). Modifier shortcuts, PageUp/PageDown and the gallery are unaffected.

---

## [0.23.0] — 2026-09-10

### Added
- **Save app copy** (header). Fetches the running app's own `index.html`, `core.js` and `dictation.js`, inlines the scripts, removes the manifest link and service-worker registration, stamps the version, date and source address in a comment, and saves one self-contained HTML named `CValR-Sketch-v<version>.html`. Keep it in the job folder beside the sketch JSON. Works from osasi.org or any served copy; a copy opened from disk cannot read its own source and says so.

---

## [0.22.0] — 2026-09-10

### Added
- **What's new** button in the header: a short list of recent releases, linking to this changelog.
- **Your branding.** Settings gains a *Your branding* section: firm name, a logo (PNG/JPG/SVG/WebP up to 400 KB), and a checkbox for a small *shared to osasi.org* credit at the foot of exports (off by default). Name and logo appear in the app header and in the title block of every SVG/PNG export (logo left, name right, the subject title stays centred). Stored in this browser under `cvalrsketch:brand`, never in sketch files, so a shared sketch carries no one else's logo.

### Changed
- The osasi.org chip uses the OSASI site's orange. Service-worker cache name and the mobile UI's version stamp catch up to the desktop version (they had stayed at 0.19.3 through 0.20–0.21).

---

## [0.21.0] — 2026-09-10

### Changed
- Header title is now **CValR-Sketch** (was "Sketch Walker"); the OSASI chip reads *shared to osasi.org* with the About button beside it.

### Added
- **Floor menu.** Double-click a blank spot on the canvas and a small menu pops at the cursor listing the floors, each with the viewed building's area on that floor; click one to switch. Escape or a click elsewhere closes it. **PageUp / PageDown** cycle floors from the keyboard (wrapping). In Walk mode the double-click's two clicks would have dropped a start point; it is put back before the menu opens.

---

## [0.20.1] — 2026-09-10

### Changed
- **Licence files split.** `LICENSE` is the unmodified AGPL-3.0 text (GitHub and licence scanners now detect it); the copyright notice and the Section 7(b)/(c) additional terms live in `NOTICE`, referenced from the file headers and the About dialog as Section 7 requires. No functional change.

---

## [0.20.0] — 2026-09-10

### Added
- **Named buildings.** A file now carries its own building list (`buildings` in the JSON): the five defaults plus any you add. **+ Building** on the floor bar adds one (Shop, Barn, Guest cabin…) and switches to it; **Rename** renames the building on the canvas and carries its shapes and basement setting along. The shape panel's Building menu lists the file's buildings and offers *New building…*. Older files load with the defaults plus whatever their shapes use.
- **Building view filter.** A **Building** dropdown on the floor bar scopes the canvas to one building: it is fitted to the window on its own, floor tabs, ghosts, snapping, fence and the Areas panel follow the same scope, and new shapes are tagged to it. Persisted in the file as `viewBuilding`.
- **Building gallery.** With several buildings in the file, *All* shows each building in its own panel, fitted as large as its cell allows (the active floor, or the building's main level when it has nothing on the active floor). Click a panel to edit that building.
- **Add files…** (header) appends one or more sketch files' buildings to the open one (pick several at once; a naming dialog per file, in order): you name each incoming building (pre-filled from the file), the drawing is shifted to sit beside what is already here, and basement settings, labels and offset measurements come along. One undo step. This is how files drawn one-building-per-file are combined.
- **About dialog and OSASI attribution.** Header shows the OSASI chip (link to osasi.org) and an **About** button with the copyright, AGPL-3.0 licence summary, source and licence links (the AGPL "appropriate legal notices"). `index.html` and `core.js` carry SPDX / copyright file headers; README explains the licence obligations in plain terms. `LICENSE` adopts additional terms under AGPL §7(b)/(c): the attribution *Built on CValRSketch, an OSASI project* must be preserved in every copy and derivative, and modified versions may not be represented as the original or as endorsed by OSASI; file headers and the About dialog point to them.
- **Per-building export.** The Export / Print preview gains a **Building** choice: as shown on the canvas, one named building at full page size, or *Each building — one file per building*. The title and file name carry the building name. Legend and grade totals cover only the exported building.

### Changed
- `visibleShapes()` sits under `shapesOnFloor` / `shapesOnOtherFloors` / `fitView` / walk snapping; floor rename/delete and the Totals panel still see every shape.

---

## [0.19.3] — 2026-09-10

### Fixed
- **Shape panel Fill row.** The colour picker was collapsed to a thin sliver (the row's flex rule gave the pattern menu all the width) and the "type default" checkbox ran past the panel edge. The swatch is now a fixed-size button next to the pattern menu, and the checkbox has its own row, labelled *Use the type's palette entry*.

---

## [0.19.2] — 2026-09-10

### Changed
- **Decking pattern redrawn.** The wood-plank tile staggered its joints every 12 px, which reads as brick pavers. Boards are now narrow and run the full tile with one staggered butt joint per board every 96 px, so the fill reads as long decking boards. A second orientation, **Decking (boards N–S)**, is available in the palette and per-shape Fill menus; the default for Open deck stays boards E–W.

---

## [0.19.1] — 2026-09-10

### Fixed
- **The walk input lost the caret after every bare-direction entry.** Typing `u` + Enter previews a snap; the preview redraws the sidebar, which replaced the input box and dropped keyboard focus, so each new leg needed a click back into the field. The sidebar redraw now remembers which field had focus and hands it back with the caret at the end. This covers every action that redraws the sidebar, not just previews.
- Re-walk this wall tried to focus an input id that doesn't exist; it now focuses the walk input.

---

## [0.19.0] — 2026-09-09

### Added
- **Re-walk this wall.** In Edit mode, select a wall and press **Re-walk this wall**: the wall is removed and the shape reopens as a walk in progress whose pen sits at the wall's start vertex, with every other wall already in the segment list. Type the replacement legs — one, or a whole new section — and press **Close Shape**; the shape comes back with its label, type, floor, building and fill intact. **Cancel** restores the original. Removing × on the last legs in the list drops the neighbouring walls too, for rebuilding a longer stretch.
  Until now the only way to remove a wall was **Merge**, which joins the two neighbours with a straight line — right for a notch, but it draws a diagonal slash across the shape when what you wanted was to rebuild that side.

---

## [0.18.1] — 2026-09-09

### Fixed
- **Edit panel kept vanishing.** In Edit mode, clicking a blank spot on the canvas cleared the selection, so the shape, wall, or vertex editor disappeared whenever you clicked away to look at something. A blank click now leaves the selection alone; **Esc** deselects, and clicking another wall, vertex, or shape body switches to it as before.
- **Undo / Redo** used to drop the selection too. They now keep it whenever the selected shape (and wall or vertex index) still exists after the restore.

---

## [0.18.0] — 2026-09-09

### Added
- **Fill palette.** ⚙ Settings has a *Fill palette* table: a colour picker and a pattern (Solid, Wood planks, Diagonal hatch, Cross-hatch, Dots) for every area type, with ↺ per row to restore the built-in default. Overrides are saved with your settings and travel inside each sketch file, so exports look the same on any machine.
- **Per-shape fill.** The Edit-mode shape panel has a Fill row: pick a colour and pattern for just that shape (untick *type default*), or tick it again to fall back to the type's palette entry.
- **Wood planks pattern**, used by default for **Open deck** on a lighter tan, so decks read as decking at a glance. Porch and unfinished keep their hatches.

### Changed
- Pattern fills are generated on demand into `<defs>`, one per pattern + colour, replacing the two fixed hatch patterns. Legend swatches use the palette, and multi-floor exports gather the patterns every panel used so nothing renders black.

---

## [0.17.0] — 2026-09-09

### Added
- **Move shape (Edit mode).** Click the body of a shape and the panel now has a **Move shape** section. Type an offset (`3' r`, `2'6 d 1' l`) and press Move to slide the whole shape, or press **Move by picking points**: click a vertex on the shape as the anchor, then click where it should land — a vertex on any floor (other floors' ghost vertices become clickable while picking), or a blank spot. The shape translates so the anchor sits on the destination. Esc cancels; the move is one undo step. Dimension and area label nudges travel with the shape. This is the direct way to line an upper floor up over the main floor, which previously needed the Fence tool or copy-then-delete.

---

## [0.16.0] — 2026-09-09

### Added
- **Draggable dimension labels (Edit mode).** Every wall's dimension label has a drag handle in Edit mode; drag it wherever it reads best (clear of a notch, another label, or the area label). **Double-click** a label to snap it back to its automatic spot. Nudges are undo-able, saved with the sketch as `dimOffsets` per wall (world feet), follow their wall when vertices are inserted or deleted, and appear in exports exactly where you put them.

### Fixed
- **Dimension labels beside vertical walls no longer straddle the wall line.** The label was centred on a point 12 px off the wall, so half of a horizontally-set label overlapped the wall and, on short jogs, the neighbouring wall too (e.g. a 2'0" label on a 2 ft jog). Labels beside near-vertical walls are now anchored by their near edge, 6 px off the wall, on the outward side.

---

## [0.15.0] — 2026-09-09

### Added
- **Autosave to file (Chrome / Edge).** After a **Save As…**, or a **Load** through the file picker, the app keeps the file's handle and rewrites the file about 2 seconds after every change, so the JSON in the workfile is always current. A chip in the header shows the state: the file name and last write time, "saving…", or a warning. Nothing is written while nothing has changed.
- **Save vs Save As…** **Save** (also **Ctrl+S**) now writes the current file in place with no dialog once a file is known, and falls back to Save As when there is none. **Save As…** picks a new file and autosave follows it.
- **Resume after a restart.** The file handle is remembered in IndexedDB. The browser will not silently re-grant write access on a new visit, so the chip shows "⏸ resume autosave → name" and one click re-authorises it. Within the same browser session (a plain reload) autosave carries straight on.
- **Setting:** *Autosave to the current file after Save As / Load* (on by default). Firefox and Safari don't offer the File System Access API; there the chip reads "autosave n/a" and Load/Save behave as before.

### Changed
- **New** and loading from **Recent** drop the file handle, so a fresh or different project can never autosave over the previous file.
- Saved JSON no longer includes the undo/redo stacks or transient UI state (selection, previews, drags). Files are smaller and reopen cleanly; older files still load.
- Load and Recent now re-merge `SETTINGS_DEFAULTS` under the file's settings, so a file written by an older version can't strip settings keys added since.

---

## [0.14.0] — 2026-09-09

### Added
- **Export layout choice.** The Export / Preview modal has a **Layout** selector: **Active floor** (what you see on the canvas, unchanged), **All floors — side by side**, or **All floors — stacked vertically**. The multi-floor layouts draw every floor that has content as its own panel — rendered alone, ghosts off, with its own dimensions and notes — and tile the panels on one sheet at a common scale, so the floors read as separate plans instead of a stack. Each panel gets a caption (floor name and its total sq ft); the basement is placed last. Title and legend behave as before; the "Show dimensions + notes for" row is hidden in multi-floor mode because every floor already shows its own. Persisted as the `exportLayout` setting.

### Fixed
- The green walk-mode **start marker** and its "start" label were being exported. They are now tagged `ui-overlay` and stripped like the other on-canvas UI.
- When floor ghosts are off, the export crop now measures only the active floor instead of every floor's extent.
- Session autosave now carries the **subject and subtitle**, so the export title survives a reload (they live outside the undo snapshot and were being dropped).

---

## [0.13.0] — 2026-09-09

### Added
- **Session autosave / crash recovery (desktop).** The working sketch is mirrored to `localStorage` (coalesced ~800 ms after each render, flushed on tab close / reload). Reloading, closing the tab, or an accidental Ctrl+R silently reopens exactly where you left off — no prompt. Separate from the named "recent projects" store; a corrupt or missing slot just starts fresh.
- **Click-to-drop start point with Shift+Arrow alignment (desktop walk mode).** With no segments entered yet, clicking a blank spot drops the walk's start there; **Shift+Arrow** then steps it onto the next active-floor vertex along that axis. Each axis steps independently, so a horizontal step followed by a vertical one lands on the intersection without losing the earlier alignment. Faint green guide lines appear when the start shares an X or Y with an existing vertex (tagged `ui-overlay`, never exported). One undo clears the whole placement.
- **Mobile: Building / dwelling dropdown** in the shape editor; splits inherit the parent's building. The mobile version stamp is now synced to the release version (was stuck at 0.11.47).

### Changed
- **Comma is the diagonal-components separator.** `5'd, 2'l` draws one diagonal segment with summed dx/dy (was `5'd & 2'l`; `&` is still accepted). Walk-mode help text and error messages updated.
- Mobile offset / move placeholders now read `e.g. 3'6 r  or  5'd 2'l` so the example isn't misread as a comma-combined pair.
- Cache-bust queries (`core.js?v=`, `dictation.js?v=`) and the service-worker `CACHE_NAME` bumped to 0.13.0 so installed PWAs pick up the new `core.js` parser.

---
## [0.12.0] — 2026-06-25

### Added
- **Click-to-snap closing (desktop walk mode).** With a walk in progress, every vertex is clickable; clicking one draws a single straight segment from the pen to that point (click the green start to draw the closing line). Robust for angled walks where keyboard `r`/`u` snapping has no aligned vertex to grab.
- **Free-text labels / notes (new "Text" mode).** Click anywhere — including over an area — to drop a label; click-drag to move, double-click to edit, Delete to remove. A modal editor supports **multiple lines** (Enter = line break) and an optional **"first line is a heading"** style (larger bold heading over standard body text). Notes are per-floor, persist in the JSON, and are undo-able.
- **Basement (below-grade) declaration + grade summary.** A sidebar panel declares a basement per dwelling: area auto-pulls from the main-floor enclosed-living footprint (overridable) with a **% finished** that auto-splits **Finished / Unfinished**. The Totals footer and the export sheet show **Above-Grade Living Area** (Enclosed living + Upper floor area on main/upper floors) and **Below-Grade (basement)** with finished/unfinished.
- **Print-preview / export modal.** The two export buttons are replaced by **🖨 Export / Preview**, showing the printable sheet with live controls: page size (Auto / Letter Portrait / Letter Landscape), Title/Legend toggles, and a per-floor **"Show dimensions + notes for:"** list that surfaces another floor's dimensions and notes (e.g. an upper-floor note) on the active-floor sheet. Save PNG / Save SVG from there.
- **Draggable area labels.** In Edit mode a shape's area/centroid label can be dragged to a custom offset (saved per shape) to clear concave-notch / dimension-label collisions.
- **Sketch label-size slider.** A "Label size" slider on the floor bar scales all on-drawing text (dimensions, area labels, notes) together, 60–200%.

### Changed
- **Other-floor "ghosts" are now a faded dashed-outline overlay.** Non-active floors render on top as a no-fill dashed blue outline with a muted, slightly smaller area label, so e.g. the basement outline stays visible under the opaque main floor. They are non-interactive (never block edits on the active floor); a per-floor opt-in surfaces their dimensions (crisp) and notes.
- **Export scaling.** The printable crop is computed from the actually-rendered text (`getBBox`), so the drawing fills the page (bigger dimension/area fonts) without clipping multi-line notes; the title and legend are slimmer; the grade/basement totals sit in the legend.
- **Area labels gain a white halo** so they stay legible over walls and dimension lines; a single-line note with the heading box unchecked now renders at the standard small body size (was large/bold).
- **Floor-opacity control moved** from the floor bar into Settings (the floor bar now hosts the label-size slider).

### Notes
- Save/JSON format gains `labels`, `basements`, per-shape `labelOffset`, and the `sketchFontScale` / `ghostDimFloors` settings — all backward-compatible (older files load; missing fields default).

---

## [0.11.47] — 2026-05-28

### Added
- **Building / dwelling grouping for areas.** Each shape now carries a `building` tag, chosen from a baked-in list in `core.js` (`Dwelling 1`, `Dwelling 2`, `Dwelling 3`, `Outbuildings`, `Other`). Both the desktop and mobile shape editors gained a **Building** dropdown, and the desktop **Totals** panel now groups **Building → Floor → Type** with a subtotal per building (and per floor within it). New areas default to `Dwelling 1`; duplicated and split shapes inherit the source's building; shapes from older saves with no `building` fall back to `Dwelling 1`. The shape lists in both UIs show the building. This is the lightweight grouping (no per-building floor tabs); it can grow into a full Building→Floor model later.

---

## [0.11.46] — 2026-05-28

### Changed
- **On-screen number pad for measurement fields (mobile).** All length and offset/move text fields — wall-length edits, vertex/wall offset, the start-point offset, and the fence-move field — now open a tap-driven bottom-sheet number pad instead of the iOS QWERTY keyboard. Length fields show digits, `ft '`, `in "`, `+`, and `·`; offset fields additionally show **L / U / D / R**. The fields are marked `readonly` with class `measure` (and `dir` for offset fields) so the system keyboard never appears; a single shared pad fills the value and the field's existing Apply button parses and applies it exactly as before. The full keyboard now only appears for genuinely alphabetic fields (area label, subject). Resolves the "letter-first keyboard for numbers" annoyance and, because feet-inch marks and direction letters are first-class keys, it covers entry that a plain iOS numeric pad cannot.

---

## [0.11.45] — 2026-05-28

### Added
- **Built-in `other` floor.** The default floor list (`basement`, `main`, `upper`) now includes **`other`**, giving detached structures — sheds, barns, pole barns, shops — a home that isn't a house storey. Both UIs already render the floor tabs and the shape Floor dropdown from `state.floors`, so user-added floors via **+ Floor** have always worked; this only changes the defaults for *new* projects (existing saved files keep their own floor list — add `other` with **+ Floor**).

---

## [0.11.44] — 2026-05-28

### Added
- **Redo on mobile.** Added a **↷ Redo** button to the `m/index.html` header and the `redoHistory()` it calls (the `redoStack` was already maintained but never consumed). Mirrors the desktop. This is also the recovery path if an undo steps back further than intended.

### Fixed
- **Undo/redo double-fire guard (mobile).** A single tap on ↶/↷ that registered as two click events (iOS "ghost click") could undo/redo two actions at once. Both now ignore a second invocation within 80 ms — well under an intentional double-tap, so deliberately tapping undo several times to step back multiple actions still works.
- **Header overflow.** The title now ellipsizes and buttons no longer shrink, so the added redo button doesn't break the header layout on narrow phones.

---

## [0.11.43] — 2026-05-28

### Added
- **Six new area types** — `Outbuilding`, `Barn`, `Shed`, `Shop`, `Carport` (open structure → dashed), and `Misc / other` — added to `TYPES` in `core.js`. Because both the desktop and mobile UIs build their type dropdowns and the legend directly from `TYPES`, these appear everywhere and persist across all files with no per-file setup. (The legend already auto-flows into two columns past four types.)
- **Keyboard-free start-point picking on mobile (`m/index.html`).** A new green **start bar** appears above the keypad whenever no walk is in progress. It shows the current start and offers **↑ ↓ ← →** buttons that snap the start to the next aligned vertex/projection in that direction (reusing `findSnapCandidates`), plus a ⌂ reset-to-origin. You can also now **tap an empty spot on the canvas** to drop the start there (it snaps to a nearby corner within ~1.5 ft).

### Fixed
- **iPhone: couldn't set a new area's start.** Placing/aligning the start no longer depends on tapping a tiny SVG vertex hit-target (flaky under iOS Safari) — the canvas tap and the arrow bar provide reliable paths.
- **Android: couldn't nudge the start.** Moving the start previously required typing an offset (the on-screen keyboard collapsed) or voice (which is wired to the segment buffer). The new arrow bar needs neither.

---

## [0.11.42] — 2026-05-24

### Fixed
- **Mobile voice auto-extend now draws the orange dashed preview line.** Previously a spoken direction ("left") registered (the status showed the snap distance) but drew no visual cue on the canvas, because the mobile path committed/reported without using the page's preview renderer. Voice auto-extend now drives the same native `chainPreview` the on-screen L/U/D/R buttons use — a single-leg preview at the chosen candidate — so you see the orange tentative line. "next"/"last" re-point that preview to other candidates; "enter" commits it. The adapter's `commitSegment` was replaced with `previewCandidate(dir, idx)` (sets the preview, returns `{count, idx, segment}` for the status).

---

## [0.11.41] — 2026-05-24

### Added
- **Mobile voice auto-extend cycling.** On the touch UI, a bare direction ("up") now previews a snap candidate and "next"/"last" cycle to farther aligned vertices — the same semantics as desktop — committed on "enter". Since mobile has no live canvas preview for this, the chosen candidate is reported in the status line as "Snap X/N: <length> <DIR>". The `SketchEntryAdapter` gained `candidates(dir)` (aligned snap candidates) and `commitSegment(seg)` (commit a specific chosen segment) so `dictation.js` can pick beyond the nearest. As on desktop, the reliable spoken forms are one-breath "up next next" or the single word "up last" — repeated *separate* "next" utterances are unreliable because Chrome's recognizer drops the second short word.

---

## [0.11.40] — 2026-05-24

### Added
- **Voice dictation on mobile.** The mobile touch UI (`m/index.html`) now has **Dictate** and **Train** buttons above the keypad, sharing the same `dictation.js` engine as desktop (same measurement/arithmetic/direction transforms, spoken "enter" to commit, trained corrections — which carry over since localStorage is shared across the same origin). Because the mobile page drives entry through a closure-scoped `entryText` buffer rather than a `#cmd` input, it exposes a small `window.SketchEntryAdapter` (`getEntry`/`setEntry`/`commit`/`clear`) that `dictation.js` detects and uses. Bare-direction auto-extend snaps to the nearest aligned vertex via the page's `commitEntry()`; the desktop preview-cycling ("next"/"last") isn't wired on mobile — use the on-screen L/U/D/R snap buttons to reach other candidates. Web Speech is available in iPhone Safari (works when the page is open in Safari; standalone-PWA behavior may vary by iOS version).

---

## [0.11.39] — 2026-05-24

### Fixed
- **iPhone PWA wasn't picking up updates, even via "Reload latest (clear cache)".** The mobile page (`m/index.html`) loaded `../core.js` with no cache-bust query. The force-reload button correctly unregisters the service worker and clears the Cache Storage, but the browser's *HTTP* cache still served a stale `core.js` on the next load — so shared parser/geometry changes (e.g. the v0.11.38 projection alignments, direction-word parsing) never reached mobile. Now mobile loads `../core.js?v=0.11.39`, matching the desktop cache-busting scheme. Also synced the mobile `APP_VERSION` stamp, which had been left at `0.11.23`, so the header/drawer version now reflects the real release.

---

## [0.11.38] — 2026-05-24

### Changed
- **Snap-to-vertex always offers perpendicular-projection alignments**, merged with the on-ray hits and sorted by distance — previously projection was only a fallback used when *nothing* sat directly on the ray. Now a bare direction gives the nearer alignment options too: e.g. going "up" past a staircase, you can line up with each step's height, not just the one vertex directly overhead. This fixes two reports at once: "up jumps straight to the far vertex instead of offering the first alignment", and "cycling stops at one" — both happened when only a single vertex sat exactly on the ray, leaving nothing to cycle to. On-ray vertices are de-duped against their own projection so they aren't listed twice. Applies to keyboard, voice, and mobile (shared `core.js`).

---

## [0.11.37] — 2026-05-24

### Added
- **"last" / "far" / "farthest" jump for auto-extend.** Say "left last" (or "far"/"farthest"/"end") to snap straight to the *farthest* aligned candidate in a single word, instead of stepping with repeated "next". The on-screen diagnostic log proved why this was needed: when you say two separate "next"s, Chrome's recognizer reliably captures only the first — after emitting one result the continuous session went quiet for ~17s (a known Web Speech flaw with repeated short utterances) and the second "next" was never transcribed. Single-word "last" sidesteps that. One-breath "left next next" also still counts both "next"s.

---

## [0.11.36] — 2026-05-24

### Fixed
- **Stale JavaScript after refresh (cache skew).** `core.js` and `dictation.js` are now loaded with a `?v=<version>` cache-busting query that changes on every release. This was almost certainly behind the recurring "I refreshed and it still fails" reports this session: the browser HTTP cache (and/or service worker) was serving an old `dictation.js` while `index.html` — including the version chip — loaded fresh. So the displayed version number advanced but the actual logic didn't. Tying the JS URL to the version forces the HTML and JS to update together. The service worker's pre-cache list now references the versioned URLs too.

---

## [0.11.35] — 2026-05-24

### Added (temporary, diagnostic)
- **On-screen mic event log** below the dictation status, showing the recent speech-recognition lifecycle (`onstart`, `result(final)`, `onerror: <type>`, `onend`, `auto-restart`, `GAVE UP`). This is a debugging aid so the mic-drop issue can be diagnosed from a screenshot without DevTools (which don't work in app-mode windows). It will be removed once the root cause is confirmed.

---

## [0.11.34] — 2026-05-24

### Changed
- **"next" cycles through all aligned candidates.** It now wraps (1 → 2 → 3 → 1) like the keyboard's repeat-direction cycling, instead of clamping at the farthest. So you can keep saying "next" to step through every candidate the preview panel lists ("Candidate X of N").

### Fixed
- **Mic no longer dies on transient errors.** `network` and `service-not-allowed` errors (common on `file://` origins) used to permanently stop the session — which is why "next" appeared to "only work once" (the mic had dropped before the second "next"). These are now treated as transient: the session stays alive and auto-restarts. A throttle gives up only after 6 drops within 10 seconds, with a message suggesting the HTTPS/PWA build for reliable speech. Only a hard `not-allowed` (permission denied) stops the session outright.

---

## [0.11.33] — 2026-05-24

### Added
- **Dictation training mode.** A new **Train** button next to *Dictate* teaches the app to fix a mishearing. When the engine mis-transcribes (e.g. "five foot right" → "private right"), click **Train**: it shows what was heard and asks what you meant. It auto-derives the minimal correction by stripping the words that already match and keeping only the part that differs ("private" → "five foot"), then stores it. Corrections persist in `localStorage` (`cvalr-dictation-corrections`) and are applied at the very start of every future transform, so the rest of the pipeline (numbers → measurements → directions) sees the corrected words. Re-teaching the same misheard phrase overwrites the old rule.

---

## [0.11.32] — 2026-05-24

### Changed
- **Voice auto-extend now previews live, like the keyboard.** A bare direction ("up") shows the snap preview on the canvas without committing; "enter" commits it; "next" steps the preview to a farther aligned vertex. This makes the spoken interaction match the keyboard's preview→commit model and supports both phrasings: "up" → "next" → "enter" as separate utterances, or "up next enter" in one breath.

### Fixed
- **"next" spoken on its own no longer throws "need length and direction".** Previously a standalone "next" fell through to the segment parser and errored (a blocking alert). Now it extends an active preview to a farther candidate, or — if there's no active preview — shows a non-blocking hint ("Say a direction first…").

---

## [0.11.31] — 2026-05-24

### Added
- **Spoken "next" extends auto-extend to a farther vertex.** When you dictate a bare direction, "up" snaps to the *nearest* aligned vertex. Adding "next" — "up next" — reaches the vertex *beyond* it instead, drawn as a single dimensioned segment (so you skip the intermediate step vertices rather than getting several short walls). Each additional "next" steps one farther, clamped to the farthest aligned candidate. Works for all directions and for both on-ray vertices and projection-aligned ones.

---

## [0.11.30] — 2026-05-24

### Added
- **Perpendicular-projection fallback for snap-to-vertex** (`core.js findAlignedCandidates`). Previously a bare direction only snapped to a vertex sitting *exactly on the ray* (directly left/right/up/down). Now, when no such vertex exists, it offers landing points where walking in that direction brings the pen's *moving* coordinate in line with another vertex — "left" walks until your X equals another vertex's X, "up" walks until your Y equals another vertex's Y. This is what lets you square up a closing corner that isn't already axis-aligned with the pen (e.g. the diagonal-triangle case where saying "left" should draw to directly below the start). Applies everywhere the snap logic is used: keyboard preview, one-step voice, and mobile. Projection segments are labeled `(align)` vs. the exact `(auto)` snaps.

---

## [0.11.29] — 2026-05-24

### Added
- **One-step voice auto-extend (snap-to-vertex).** Say just a direction and "enter" — "right enter", "left enter" — to draw a wall from the pen to the next 90°-aligned vertex in that direction. The keyboard flow is unchanged (type `r` + Enter to *preview*, Enter again to *commit*, so you can cycle through candidates); voice commits the closest candidate in one step since cycling by voice is awkward.
- Single-letter direction mishears handled when the whole utterance is just that word: "are"/"our" → R, "you" → U, "el" → L. (Only as a complete bare-direction value, so these everyday words never affect normal measurement dictation.)
- When there's no vertex aligned in the requested direction, the voice path shows a **non-blocking status message** ("No vertex aligned R of the pen — …") instead of the blocking `alert()` the keyboard path uses.

---

## [0.11.28] — 2026-05-24

### Added
- **`+` character recognized as spoken "plus"**. Mirrors the v0.11.25 fix for `-`. If the speech engine renders "plus" as the literal `+` between numbers, the arithmetic step now picks it up.
- **"Heard:" status line persists across silence-driven auto-restarts.** Previously, after every pause the engine would auto-restart and `recognition.onstart` would overwrite the status with "Listening…" — wiping the last "Heard: → ..." line so you couldn't verify what the engine captured. The auto-restart path now suppresses the "Listening…" update, leaving the prior "Heard:" line in place until the next dictation produces a new one. A user-initiated stop still shows "Stopped." and a fresh user-initiated start shows "Listening…".

---

## [0.11.27] — 2026-05-24

### Fixed
- **Pause-split dictation lost the minus operator.** When a spoken arithmetic phrase was split across two final results by a pause — e.g. "twenty foot six" / [pause] / "minus ten foot right enter" — the dash the engine emitted at the end of the first chunk was being stripped by `wordsToDigits()` before the second chunk arrived. The combined value then had no operator and addCmd rejected it. `wordsToDigits()` now only consumes hyphens that sit between spelled-number words (e.g. "twenty-seven"); standalone dashes survive into the re-normalize pass where they're converted to "minus".

---

## [0.11.26] — 2026-05-24

### Added
- **Desktop version chip in the header** — small `v0.11.26` text next to the "Sketch Walker" title. Mobile already had a version stamp; this brings desktop to parity so you can confirm at a glance which build is running after a refresh.

---

## [0.11.25] — 2026-05-24

### Fixed
- **Dictation arithmetic now recognizes the `-` character** that Web Speech often emits in place of the spoken word "minus". Saying "twenty foot six minus ten foot right" was being transcribed as `20 ft 6 - 10 ft right`; the prior version of `wordsToDigits()` stripped the dash (to handle hyphenated number words like "twenty-seven"), so arithmetic never fired and the dictation produced `20'6 10' right` — which the parser then rejected as not a valid segment. Now the dash is converted to the word "minus" up front, before the hyphen strip runs.

---

## [0.11.24] — 2026-05-24

### Added
- **Arithmetic on dictated measurements**. Built for the laser-measure workflow: shoot past your wall to a far target, then subtract the overshoot.
  - `"20 foot 6 minus 10 feet right enter"` → computes `10'6` and commits `10'6 right`.
  - `plus` works the same way: `"5 foot plus 3 foot right enter"` → `8'0 right`. (Note: the parser already supports `+` between length tokens like `2'6+3'0`; spoken `plus` now matches.)
  - Chained arithmetic resolves left-to-right: `"a minus b plus c"` collapses repeatedly until one measurement remains.
- **Verbal confirmation strip**. If you speak the expected answer aloud as a sanity check — `"20'6 minus 10' is 10'6 then enter"` — the `is 10'6` confirmation is stripped (only when it follows a measurement, so unrelated phrases like "this is 10 right" are untouched). The verbal connector "then" between the answer and `enter` is also dropped.

### Notes
- Negative results (smaller-minus-larger) are left unevaluated so you can see the bad input and re-dictate, rather than producing a nonsensical negative length.

---

## [0.11.23] — 2026-05-24

### Added
- **🎤 Voice dictation for segment entry** (desktop). New **Dictate** button next to *Add* uses the Web Speech API to turn spoken measurements into the parser's grammar:
  - "five foot seven right" → `5'7 right`
  - "five foot seven right, two foot zero down, twenty-five foot six right enter" → three segments drawn (comma = separate walls).
  - "four foot right and four foot down enter" → one diagonal segment (`and` = `&`, the existing combined-component syntax).
  - Trailing **"enter"** in the utterance commits the input via the normal `addCmd()` path.
- Status caption below the input shows the latest heard phrase and its transform — e.g. `Heard: "10 ft 6 right" → 10'6 right`. Persistent (won't get clobbered by other UI updates).
- Spelled-out numbers 0–99 are converted to digits ("twenty seven" → `27`).
- Common direction mishears mapped to canonical words ("rate / rite / write" → `right`, "dawn" → `down`, etc.).
- Web Speech often splits one spoken line into multiple final results; the dictation handler appends and re-normalizes the combined value so `<dir> and <num>` still becomes `&` even when split across utterances.

### Changed
- `parseSegment` in `core.js` now also accepts the full direction words `right | left | up | down` (in addition to the existing `r | l | u | d`). Backward compatible — short forms still work.

### Notes
- Best experience is over HTTPS (or installed as a PWA). Browsers don't reliably persist mic permission for `file://` origins — if you open the local HTML directly you may be re-prompted. Installing as a PWA or hosting via GitHub Pages avoids this.
- Hardcoded `en-US` for now.
- Mobile (`m/index.html`) does NOT include the mic button in this release — the touch keypad is still the primary entry method there.

---

## [0.11.22] — 2026-05-20

### Added
- **📋 Copy sketch to clipboard** and **📋 Paste sketch from clipboard** in the mobile drawer. Workaround for iOS File Provider Extensions (especially OneDrive's) silently dropping out of the Save to Files dialog. Both bypass the file system entirely:
  - **Copy** writes the current sketch JSON to the system clipboard. Toast confirms the size.
  - **Paste** reads the clipboard, validates it's a sketch JSON, and loads it.
- Suggested workflow when OneDrive isn't appearing in the share sheet: tap **Copy**, switch to Safari, paste into a OneDrive web page (or any text-syncing app like Notes), or paste straight into a desktop browser's URL/text field via Universal Clipboard / Handoff.

### Notes
- iOS sometimes blocks clipboard reads from non-user-initiated contexts. If Paste fails silently, close the drawer, tap **Paste** again from a fresh tap — that satisfies the user-gesture requirement.
- Clipboard is text-only here; PNG/SVG exports still use the share sheet.

---

## [0.11.21] — 2026-05-20

### Added
- **Recent projects** list — saves a copy of every sketch you save (or load from file) into `localStorage`, indexed by Subject + timestamp. Browse and reload past projects without re-navigating the file picker.
  - **Desktop**: header → **📂 Recent** button opens a modal listing the last 12 projects with subject, shape count, and time-since-save. Each row has **Load** and **×** (remove from recents).
  - **Mobile**: drawer's new **Recent Projects** section at the top, same UI.
- The recents list automatically prunes to **12** to keep within reasonable localStorage quota (~5 MB total). Oldest entries' full data is also evicted when pruned.
- Removing a recent entry doesn't touch your saved file — the file (in OneDrive / iCloud / wherever) is independent. The "remove from recents" only deletes the localStorage copy.

### Notes
- Recents are stored per browser. Switching browsers / devices doesn't carry the list — that's still what your saved JSON files are for.
- If the recents list seems empty after upgrading, that's expected: the list only includes projects saved AFTER v0.11.21. Older saves aren't retroactively imported.
- Untitled sketches (no Subject set) save as "Untitled" — set a Subject before saving for cleaner labels in the recents list.

---

## [0.11.20] — 2026-05-20

### Added
- **🗋 New project** button. One-tap clean slate when you want to start a fresh sketch without manually deleting everything from a loaded one:
  - **Desktop**: header button between *Export PNG* and *Save*.
  - **Mobile**: drawer button between *Cancel current walk* and *Save sketch (JSON)*.
- Behaviour: confirms first when there's work to discard (shapes, in-progress walk, annotations, or a non-empty subject). Resets shapes, in-progress segments, start point, annotations, subject, floors (back to `basement` / `main` / `upper`), active floor, selection, and all transient picks. Pushed to undo so Ctrl+Z / ↶ recovers if you click it by accident.

### Notes
- Existing in-progress walks get discarded along with everything else — no separate confirm for those.
- Settings (ghost opacity, export page size, etc.) are *not* cleared — those are user preferences, not project content.

---

## [0.11.19] — 2026-05-20

### Added
- **Persistent self-intersection warning badge.** Every render now checks each shape on the active floor for self-intersection (any two non-adjacent walls crossing). Broken shapes get a red ⚠ badge drawn above their centroid. Tap the badge to open the same split / keep / undo modal that the live-move detection uses.
- The badge catches cases that the post-move detection misses: shapes loaded from JSON that were already broken, shapes that became broken through in-progress segment moves, and any geometry the live check happened to miss.

### Notes
- Detection is still per-shape only (no cross-shape overlap check). If you walk a new shape that overlaps an existing shape's walls, that's not flagged — it's two separate polygons that happen to share space. Genuine self-intersection (one polygon's walls crossing itself) does get flagged.

---

## [0.11.18] — 2026-05-20

### Added
- **Wall-delete now has three options** instead of the binary Cancel/OK confirm. Tapping **Delete wall** in the wall edit panel opens a modal:
  - **🔗 Merge adjacent walls (join into one straight wall)** — current behaviour. Removes the shared vertex so the two adjacent walls collapse into one straight wall.
  - **✂ Detach for re-walking (replace this wall with a new path)** — *new*. Removes the shape entirely and turns the remaining walls (in order, starting just after the deleted wall) into in-progress walking segments. Start point is set to the end of the deleted wall, so the pen ends up at the start of the deleted wall — exactly where you need to walk in the replacement geometry. Use this to swap a wall for a notch, bay, chamfer, or any custom shape, then ✓ Close Shape to re-form the area.
  - **Cancel** — does nothing.

### Why
- Some wall edits aren't a length tweak — they're "this wall should actually have a 3' bump-out". Previously you'd have to delete the wall, delete several others, and re-walk the whole thing. Now: tap wall → Delete → Detach → walk the new path → Close.

---

## [0.11.17] — 2026-05-20

### Changed
- **Save and Export now use the best available file-picker API for the platform.** New `saveBlob(blob, filename, mime)` helper applied to both desktop (`index.html`) and mobile (`m/index.html`) for **Save JSON**, **Export PNG**, **Export SVG**:
  1. **`window.showSaveFilePicker`** (desktop Chrome / Edge / Opera / Brave) — a real native **Save As** dialog with folder navigation and a Create New Folder button. The browser remembers the last folder you saved to *for this app + file type*, so the second save defaults there automatically. `startIn: 'documents'` is the initial hint before the first save.
  2. **`navigator.share({files})`** (iOS Safari 15+, Android Chrome) — the system share sheet, which includes **Save to Files** so you can navigate to any folder, including creating new ones.
  3. **Direct download fallback** — for Firefox / older browsers / unsupported MIME types, behaviour is unchanged (file lands in the browser's default Downloads folder).
- Export filenames now derive from the **Subject** (sanitized: non-word characters replaced with `_`) instead of being hardcoded to `sketch.svg` / `sketch.png` / `sketch.json`. So `123 Sample Rd, Anytown` saves as `123_Sample_Rd__Anytown.svg`.

### Notes
- **Browsers don't let web apps set a default folder programmatically.** The two APIs above are the closest available: they let the user navigate and create folders themselves, with `showSaveFilePicker` remembering the last location across sessions.

---

## [0.11.16] — 2026-05-20

### Added
- **Self-intersection detection on mobile move operations.** When any vertex / wall / fence / length-change move would cause a shape's walls to cross each other (figure-8 geometry), a modal pops up before the toast:
  - **✂ Split into 2 separate areas** — splits the polygon at the intersection point into two simple polygons. The original shape keeps the outer loop; a new shape ("<original> (split)") gets the inner loop, with the same type and floor. Important for appraisal use cases like Gross Living Area (GLA) where a self-crossed shape really represents two non-contiguous spaces that shouldn't be counted together.
  - **⚠ Keep as one shape anyway** — applies the move as-is. The polygon will render oddly (the SVG fill will treat the inner loop as a hole due to the even-odd fill rule) and area calculations may be off, but you can clean it up later.
  - **↶ Undo the move** — reverts the change. Same as Ctrl+Z. The shape is restored exactly as it was.
- Detection is interior-strict (segment crossings only, not endpoint touches) so adjacent walls and concave corners don't false-positive.
- Detection runs after each: `vertex snap`, `vertex move` (typed offset), `wall snap`, `wall move` (typed offset), `length change`, `fence snap`, `fence move`.

---

## [0.11.15] — 2026-05-19

### Added
- **Direction-snap buttons in the mobile fence panel.** After fence-selecting one or more vertices, four big buttons (← L, ↑ U, ↓ D, R →) appear above the typed-offset input. Each tap moves the entire selection toward the next aligned vertex in that direction, using the **centroid** of the selected vertices as the snap reference. Same `findSnapCandidates` (direct alignment + perpendicular projection, closest wins) as the pen / vertex / wall snap.
- For a single-vertex fence selection (a common close-the-gap workflow — fence the pen vertex, tap U, gap closed in two taps), the centroid IS the vertex, so the snap is unambiguous.

### Changed
- `applyFenceMove` (typed offset) and the new `snapFenceMove` (direction tap) now share an `applyFenceMoveBy(dx, dy)` helper, so all fence-move behaviour (walls fully inside translate; walls crossing the fence stretch; in-progress vertex shifts; rebuild segments) is in one place.

### Why
- Closing a gap by fence-selecting the pen and typing `5'0 u` worked, but typed offsets get tedious when the snap target is "the next aligned vertex". One-tap direction-snap matches the vertex/wall edit panels and the chain auto-extend, so the snap mental model is consistent across every move tool.

---

## [0.11.14] — 2026-05-19

### Changed
- **Mobile vertex/wall edit controls now slide INTO the keypad area** instead of opening a modal that hides the sketch. The bottom strip swaps between three modes:
  - **Walk** (default) — entry display + numeric keypad
  - **Editing vertex/wall** — header with current position/length + Done button, big direction-snap buttons (L/U/D/R), typed-offset input, plus set-as-start / delete actions
  - **Fence** — group select / move panel (existing)
- Tapping a vertex on an active-floor shape opens the edit panel directly (skipping the previous "use as start vs move" modal). The "Use as start" action is a button inside the panel now.
- Tapping a wall opens the wall edit panel directly (skipping the wall-editor modal).
- **Ghost vertices** (other floors) still open a small modal — only the "Use as next start point" action applies, so the panel would be overkill.
- The canvas remains fully visible while editing, so direction-snaps and offset applies update the sketch live and you can see exactly what each tap does.

### Why
- The previous modal occluded the sketch you were trying to align with. Now you can see both the controls AND the geometry, so snapping a vertex/wall to the next aligned position is a tap-and-watch experience.

---

## [0.11.13] — 2026-05-19

### Fixed
- **Mobile fence tool "works once per session" bug.** iOS occasionally drops `pointerup` events, leaving a stale entry in the active-pointers map. Subsequent single-finger taps then look like a 2-finger gesture, so the 1-finger fence-drag branch never fires. Now `enterFenceMode()` and `exitFenceMode()` clear the active-pointers map and any pending gesture-start state, so fence drags work reliably every time you toggle the mode.

### Added
- **Wall editor expansion.** Tapping a wall now opens a modal with three move/snap options, in the same length + snap + offset pattern as the vertex editor:
  - **Change length** — text input with Apply button (same as before).
  - **Snap-move to next aligned vertex (from start endpoint)** — four big direction buttons (← L, ↑ U, ↓ D, R →). Each tap moves the whole wall by the distance from the wall's start endpoint to the next aligned target in that direction; uses the same `findSnapCandidates` (direct + projection, closest wins) as the pen and vertex tools. The modal stays open so you can keep tapping a direction to walk the wall along through further aligned positions.
  - **Move whole wall by typed offset** — text input (e.g. `3'6 r`, `5'd 2'l`) with Apply. Uses `moveWallByVector`.
- **Delete wall** and **Done** buttons remain at the bottom of the modal.

---

## [0.11.12] — 2026-05-19

### Fixed
- **Mobile direction-snap could skip closer waypoints.** When a directly-aligned vertex existed in the chosen direction (even one far away), the snap would always prefer it over closer perpendicular-line projections. So tapping `U` from the bottom of a staircase shape could jump 20' all the way to the start vertex's Y rather than stopping at the first 5' or 10' staircase corner. Fixed by merging both candidate sources into one list sorted by distance, so the truly-closest target wins regardless of whether it's a direct alignment or a column/row projection.

### Changed
- Direct-alignment + projection candidate combination now lives in a single `findSnapCandidates()` helper used by chain auto-extend, the bare-direction auto-extend, and the vertex direction-snap modal.

---

## [0.11.11] — 2026-05-19

### Added
- **Chain auto-extend on mobile.** Tap L/U/D/R with no length to preview a snap to the next aligned vertex (existing). Now tap a **different** direction button to chain another leg from that endpoint — and another, and another. Each leg is drawn as an orange dashed line with its snap distance.
- **↗ Connect button** (magenta) next to ✓ Add Wall. Visible when the chain has 2+ legs. Commits the entire chain as **one diagonal wall** from the pen to the chain's final endpoint, discarding the intermediate waypoints. A faint magenta line on the canvas previews where the diagonal would go.
- ✓ Add Wall button label now reflects chain length: `✓ Add 1 Wall`, `✓ Add 2 Walls`, etc. Commits each leg as its own cardinal wall.
- **⌫ backspace pops the last chain leg** instead of clearing the whole preview. **× clear** wipes the chain.

### Removed
- The single-direction cycle behaviour from earlier auto-extend — tapping the same direction twice now appends a second leg instead of cycling to a further candidate on the same line. Chained navigation through closer waypoints replaces the cycle UX.

### Why
- Lets you visually navigate to a destination vertex that isn't directly aligned with the pen by snapping leg-by-leg, then either keep that L-shaped path or collapse it into a single angled wall — exactly the same as drawing a diagonal wall to a far vertex you can't easily measure.

---

## [0.11.10] — 2026-05-19

### Added
- **Fence-mode toggle in the header (🔲).** One-tap access to enter / exit fence mode without opening the drawer. Toggles to ✗ while fence is active so you can clearly see (and cancel) the mode.
- **Direction-snap buttons in the vertex move modal.** After tapping a vertex and choosing "Move", the modal now shows four big direction buttons (← L, ↑ U, ↓ D, → R) above the typed-offset input. Each tap moves the vertex to the **next aligned vertex** in that direction (using the same alignment logic as the pen's auto-extend, with perpendicular-projection fallback). Tap a direction repeatedly to walk the vertex along to further-aligned vertices. The modal stays open and shows the live position; tap **Done** when you're satisfied.
- The typed-offset path is still available below the direction buttons for explicit nudges.

### Why
- Direction-snap is the most common move pattern — "this vertex needs to line up with that one over there" — and now takes two taps instead of typing an offset.
- The drawer fence-mode button was hard to discover; the header toggle is always visible.

---

## [0.11.9] — 2026-05-19

### Fixed
- **Mobile vertex / wall taps not opening their editors.** The `pointerdown` handler was calling `svg.setPointerCapture()` on every touch, including plain single-finger taps. On iOS this redirects the eventual `click` event to the SVG element instead of the child hit-circle, so the vertex menu / wall editor handlers never fired. Now pointer capture is only set when we're actually starting a gesture (pinch zoom or fence drag). Single-finger taps go through the normal click path.

### Notes
- This bug had been silently affecting tap targets since v0.11.0 — the fence rollout made it noticeable when vertex taps stopped working as expected.

---

## [0.11.8] — 2026-05-19

### Added
- **Fence tool on mobile** (group select + stretch). Drawer → **🔲 Group select / move…** enters fence mode:
  - Header switches to an orange tint, the entry/keypad is replaced by a small fence panel.
  - **One-finger drag** on the canvas draws an orange-dashed selection rectangle.
  - **Two-finger pinch still zooms** during fence mode, so you can frame the area before selecting.
  - On release, every vertex inside the rectangle on the **active floor** gets a blue ring. In-progress walk vertices are picked up too.
  - Type an offset like `3'6 r` in the fence panel and tap **↔ Move** to translate all selected vertices. Walls fully inside the fence translate as a block; walls crossing the boundary stretch (one end moves, the other doesn't) — same behaviour as the desktop fence.
  - **Clear** drops the selection without exiting; **Done** exits fence mode.

### Notes
- Vertex-tap menus and the start-point picker are disabled while fence mode is active so a one-finger touch becomes the drag-start unambiguously.
- Fence selection is intentionally limited to the **active floor** — ghost-floor vertices are not selectable from fence mode.

---

## [0.11.7] — 2026-05-19

### Added
- **Vertex actions modal on mobile.** Tapping a vertex (when no walk is in progress) now opens a confirmation modal showing the vertex coords and the shape it belongs to, with two actions:
  - **📍 Use as next start point** — anchors the next walk there.
  - **↔ Move this vertex by offset…** — opens a secondary modal that takes a typed offset (e.g. `3'6 r`, `6" d`, or `2'l 1'u` for a diagonal). Adjacent walls stretch automatically. Only available for vertices on the active floor (ghost vertices on other floors get the start-point option only).

### Changed
- Tap-to-set-start no longer fires immediately; the modal gives you a chance to back out if you tapped the wrong vertex.

### Why
- Makes per-vertex editing discoverable and extensible. Future actions (delete, snap to grid, etc.) can slot into the same modal without re-plumbing the hit handler.

---

## [0.11.6] — 2026-05-19

### Added
- **Perpendicular-line projection fallback for mobile auto-extend.** When no directly-aligned vertex exists in the chosen direction, the preview now offers candidates from the **perpendicular projection** of every vertex — that is, "walk L until the pen's X matches another vertex's X" (and the mirror for R/U/D). Lets you navigate back toward a shape's column or row even when no vertex is directly aligned with the current pen.
- Projected candidates are marked `(project)` in the entry display so you can tell them apart from direct alignments.

### Why
- Earlier, if you walked 10' right then 5' down and tapped L hoping to head back toward the start, you'd get "No aligned vertex" because the start is up-AND-left, not directly left. The projection fallback now lets L walk you to the start's column; tap U from there to close the shape.

---

## [0.11.5] — 2026-05-19

### Added
- **Auto-extend with preview + cycle on mobile.** When the entry is empty, tap a direction button (`L` / `U` / `D` / `R`) and the page **previews** the next aligned vertex in that direction — orange dashed line from the pen to the candidate, with a labeled length. Tap the same direction button **again** to cycle to the next-further-aligned vertex (and again, and again — wraps around). Tap **✓ Add Wall** to commit the currently-previewed candidate.
- The entry display shows `↳ R → 10'4"` and a hint line `candidate 1 of 3 · tap R again to cycle, ✓ to commit` so you always know what tapping ✓ will produce.

### Changed
- Tapping `⌫` / `×` / any non-direction key cancels an active preview, returning you to normal entry mode.
- Mirrors the desktop's `r`+Enter cycle behaviour, adapted for touch.

### Why
- Lets you walk along existing geometry vertex-to-vertex using only the direction keys and ✓ Add — no length entry needed when the target vertex aligns with an existing wall.

---

## [0.11.4] — 2026-05-19

### Added
- **Version stamp visible in the mobile header** (`vX.Y.Z` in small grey text next to the title) so you can always tell at a glance which version is loaded, without opening the drawer.
- **Drawer → About → "Reload latest (clear cache)" button.** Unregisters any service workers, deletes all caches, then reloads the page with a cache-bust query string (`?v=<timestamp>`). The most reliable way to bypass iOS Safari's aggressive PWA caching when a new version has shipped but the app keeps showing the old UI.
- Added `Cache-Control: no-cache, no-store, must-revalidate` + `Pragma: no-cache` + `Expires: 0` meta tags to the mobile page so Safari is more inclined to revalidate on every load. (Meta tags have limited effect compared to real HTTP headers — GitHub Pages won't let us set those — but they help in the browser-tab case.)

### Notes
- If you've installed the mobile page as a home-screen app on iOS and aren't seeing a new feature, open the drawer (☰), scroll to About, and tap **Reload latest (clear cache)**. The page will reload and the version stamp in the header should match the latest release on GitHub.

---

## [0.11.3] — 2026-05-19

### Added
- **Mobile start-point picker.** When no walk is in progress, every vertex of every shape on the active floor (and ghosted other floors) becomes a small green tappable dot. Tap one and the next walk starts from there. The current start vertex shows as a solid green dot.
- **Drawer → Start Point** section with:
  - Current start info ("Picked at (x, y) ft" or "Origin (0, 0)").
  - **Offset** input — type something like `3'6 r` to nudge the start along a direction from its current position. Useful when you want to start partway along an existing wall.
  - **Reset start to origin** button.
- Status line now shows the current start coords and a hint to tap a green vertex to change them.

---

## [0.11.2] — 2026-05-19

### Added
- **Mobile collapse / expand toggle** for the entry tools so the canvas can use the full screen for review.
  - Tap the `▼` button on the entry row to slide the entry display + keypad down out of view.
  - When collapsed, a floating `▲ Show keypad` button appears in the bottom-right of the canvas. Tap it to bring the entry tools back.
  - The canvas re-fits after the transition so your sketch reflows to use the new space.

---

## [0.11.1] — 2026-05-19

### Changed
- **Mobile input flow flipped** to **length first, then direction** — matches the desktop's typed-segment convention. Tap digits and `ft`/`in`/`+`/`.` to build the length, then tap `L`/`U`/`D`/`R` to append the direction, then **✓ Add Wall** to commit.
- **Diagonals via rise/run.** Type a length, tap a direction, type another length, tap another direction → produces one diagonal wall (e.g. `2'6 r 1'6 d` is a wall 2'6" right + 1'6" down combined). Uses the same auto-combine logic core.js already supports for the desktop.
- **Angles** also work natively: type `16'4 r 4 5` (length-direction-angle) and the parser interprets the trailing digits as a CW turn from the previous heading (e.g. 45°).

### Removed
- The 8-way direction pad (with diagonal-corner buttons) and its two-step diagonal-entry mode. The new keypad-only flow handles diagonals and cardinals with the same mental model.

### Added
- **Live preview line** under the entry buffer: shows what the current text will parse as (`→ 16'4" r @ 45°`, `→ 2'10" r (diagonal)`, or `↳ auto-extend r`) so you know what tapping ✓ will do.
- **× clear** key on the keypad to wipe the entry buffer in one tap; **⌫** backspace removes the last character.

---

## [0.11.0] — 2026-05-19

### Added
- **Mobile-first page** at `m/index.html`, installable as a separate PWA at `caa-ebv-co-op.github.io/CValRSketch/m/`. Touch-friendly UI designed for one-thumb operation on a phone in the field.
- **Direction pad + numeric keypad** input flow: tap a cardinal direction (or a diagonal corner), type a distance with the on-screen keypad (`ft`/`in`/`+` units), tap ✓ Add. Auto-extend supported: pick a direction with no distance and tap ✓.
- **Diagonal entry** via the four corner buttons (↖↗↙↘): two-step input collects leg 1 then leg 2, producing one diagonal wall using the shared `&`-component syntax.
- **Tap-to-edit**: tap a completed wall to open a length-change / delete modal; tap a shape interior to open the shape editor (label / type / floor).
- **Pinch-zoom + two-finger pan** on the canvas; double-tap to reset view.
- **Drawer** (☰) holds floor switcher, area list, undo, save/load JSON, export PNG/SVG, ghost-opacity slider, and subject input.
- **Export uses `navigator.share()`** when the browser supports it (so you can text or email the PNG/SVG straight from the iPhone share sheet), falling back to a direct download otherwise.
- `m/manifest.webmanifest` for PWA install at the mobile route. Shares the root `icon.svg` / `icon-192.png` / `icon-512.png`.

### Changed
- Service worker cache bumped to `cvalrsketch-v0.11.0`; cache list now includes `m/`, `m/index.html`, and `m/manifest.webmanifest`.

### Notes
- The mobile page reuses **all** parsing and geometry from `core.js`; sketches saved on mobile and desktop are JSON-compatible (round-trip works either direction).
- v1 mobile scope intentionally excludes Fence-stretch, Split mode, and Offset annotations (kept on desktop). Voice input also deferred.
- Service-worker offline cache for the mobile route requires either an in-folder `m/sw.js` or a `Service-Worker-Allowed` header on the parent SW. v1 ships without offline on mobile; the install + manifest still work fine and the page is cached by the browser's normal HTTP cache.

---

## [0.10.0] — 2026-05-19

### Changed
- **Refactor: extract pure logic into `core.js`.** Parsing (`parseLength`, `parseSegment`, `headingDeg`, `formatLength`, `formatGapBreakdown`), geometry (`pathPoints`, `polygonArea`, `polygonCentroid`, `wallVector/Length/Unit`, `findOpposingWall`), shape edit ops (`rebuildSegments`, `syncClosure`, `setWallLength`, `moveWallByVector`, `moveVertexByVector`, `insertVertexOnWall`, `deleteVertex`), and `findAlignedCandidates` now live in `core.js` and are shared with the upcoming mobile page.
- Constants `TYPES`, `DIR_BASE`, `SETTINGS_DEFAULTS`, `HISTORY_LIMIT`, `EXPORT_PAGE_SIZES` also moved to `core.js`.
- `pathPoints(segs)` and `findAlignedCandidates(priorSegments, dir)` signatures changed: now take `(segs, start)` and `(priorSegments, dir, start, shapes)` respectively. Page-side wrappers (`pathPointsHere`, `findAlignedCandidatesHere`) supply the state-dependent args.
- `deleteVertex` no longer alerts on the too-small-to-delete case; that prompt now lives in the page-side `deleteVertexWithPrompt` wrapper, keeping core pure.
- Service worker cache bumped to `cvalrsketch-v0.10.0`; `core.js` added to `CORE_ASSETS` for offline use.

### Notes
- Behaviour identical to v0.9.1 from the user's perspective. This release is the foundation for the upcoming mobile-first PWA (v0.11.0+) that will also load `core.js`.

---

## [0.9.1] — 2026-05-19

### Changed
- Renamed the app entry from `sketch_walker.html` → `index.html` so the hosted install URL is just `/CValRSketch/` (no filename suffix). The PWA installs cleanly at the repo root path.
- `manifest.webmanifest` `start_url` updated to `./`.
- Service worker (`sw.js`) cache bumped to `cvalrsketch-v0.9.1`; cached asset list and offline fallback updated to `./index.html`.

### Added
- `sketch_walker.html` is now a small redirect stub pointing at `./`, so any bookmarks or shared links to the old path still work.

### Notes
- The historical filename `sketch_walker.html` remains in `git mv` history; rename, don't re-add as separate files.

---

## [0.9.0] — 2026-05-19

### Added
- **Progressive Web App support.** Add to Home Screen on iOS Safari or Chrome Android installs CValRSketch as a launcher icon that opens full-screen and runs offline.
- `manifest.webmanifest` declaring app name, theme, icons, and standalone display mode.
- `sw.js` service worker with offline-first caching (cache key `cvalrsketch-v0.9.0`).
- `icon.svg`, `icon-192.png`, `icon-512.png` for home-screen icons across platforms (including iOS apple-touch-icon).
- Mobile viewport meta + Apple PWA capability meta tags in the HTML head.

### Notes
- PWA install requires HTTPS hosting (e.g. GitHub Pages). Service workers don't run on `file://`.

---
- Inverse-scale dimension labels in exports so they stay readable on heavily-shrunk page-fit exports
- Touch/pinch gesture support for tablets
- Mouse-drag placement for `Copy shape` (currently typed-offset only)
- "Snap-to-close" one-click button when gap is small but non-zero
- Diagnose hint: "wall N may be X" too long/short" suggestions based on gap direction

---

## [0.8.0] — 2026-05-19

### Changed
- **Export pipeline rewritten** so title and legend render in *page coordinates* (always full size) while only the canvas content is scaled to fit the page.
- Exports now compute a **tight bounding box** of the actual content (shapes + in-progress walk + annotations) instead of using the full on-screen canvas, eliminating wasted whitespace on the page.
- Legend switched to a **2-column layout** when there are >4 area types; bigger swatches (30×18) and 13pt labels.
- All `sq ft` values now display as **whole numbers** (centroid labels, sidebar shapes, totals, legend).

### Added
- `.ui-overlay` class on fence selection rings, fence draw rectangle, offset-pick highlight ring, and offset-pick hit circles, so all UI-only visuals are stripped from exports.
- Export pipeline also strips `.selected` styling on walls so they don't render blue in exported sketches.

### Fixed
- Vertex highlight rings (from fence selection) were appearing in PNG exports — now stripped.
- Missing close-paren in the legend builder that crashed the entire script and froze the app on reload — fixed.

---

## [0.7.0] — 2026-05-19

### Added
- **Subject field** in the floor bar — stored on the sketch (saves with JSON) and rendered as the title on SVG/PNG exports.
- **Legend in exports** — auto-builds from area types actually used on the sketch, with fill swatches, per-type sq ft totals, and a wall-style key (enclosed wall vs. dashed open edge).
- **Settings toggles** for `Include subject as title` and `Include legend` on exports.
- **Page-size dropdown** in Settings: `Auto`, `Letter Portrait (8.5×11)`, `Letter Landscape (11×8.5)`. Exports fit to letter paper at 96 DPI with `preserveAspectRatio=xMidYMid meet`.
- **Ghost-opacity slider** in the floor bar (and in Settings) so other-floor visibility is dialed in live without opening the settings modal.

### Changed
- Default ghost opacity raised from 25% to 45%.
- Ghost shapes now render walls, dimension labels, and centroid/area labels (all under the same opacity), instead of just an outline.

---

## [0.6.0] — 2026-05-19

### Added
- **Fence mode (group stretch)** — new top-level mode tab. Click-and-drag a rectangle on the canvas to capture every vertex fully inside; typed offset (e.g. `3'6 r`) moves all captured vertices.
  - Walls with both endpoints inside translate as a rigid block.
  - Walls crossing the fence boundary stretch (one end moves, one stays).
  - Works on completed shapes, in-progress walk vertices, *and* offset-annotation endpoints.
- **Copy shape with offset** — when a shape is selected in Edit mode, sidebar exposes a `Copy + place` action that duplicates the shape at a typed offset (`10' r`, `5'd 3'l`, …). The copy becomes selected for chained operations.

### Changed
- `viewTransform` is now a module-level variable so screen↔world coordinate conversion is available outside `render()`.
- Esc clears a pending fence drag/selection or a pending offset-pick.

---

## [0.5.0] — 2026-05-19

### Added
- **Offset measurement annotations** — new sidebar tool (`Measure offset`). Click two vertices to drop a labeled measurement (`<distance> (<dx> dir + <dy> dir)`) anywhere on the canvas. Annotations persist across save/load, are part of undo, and can be removed individually or cleared all at once.
- First-picked vertex shows a dashed magenta ring so you know what you've captured.
- In-progress walk vertices become clickable during picking (start, pen, and intermediate vertices).

### Changed
- Pen-info line and the `Current Shape` gap badge now show the directional **gap breakdown** (`gap 5'5" (2'0" right + 5'0" down)`) so you can spot mismeasured walls instantly.
- In-progress canvas now draws an **orange dashed gap line** with an `OFFSET …` label between the pen and the start when the path is open.

---

## [0.4.0] — 2026-05-19

### Added
- **Combined-component diagonal syntax** — `5'd & 2'l` makes one diagonal wall with summed dx/dy. The `&` is optional: `5'd 2'l` (or `5'd3'l`) auto-combines when the parser sees length+dir+length+dir pairs.
- Error message when the parser detects four-token pairs without `&` and falls through to angle parsing, suggesting the right form.

### Changed
- `parseSegment` now optionally accepts a `priorHeadingDeg` argument; angles on `r`/`l` are interpreted as a **turn from the previous heading** instead of CW from cardinal base (so walking a perimeter doesn't require keeping track of absolute direction).
- `addCmd` threads the prior heading through batch parsing so each comma-separated segment turns from the previous.

---

## [0.3.0] — earlier dev (pre-session baseline updates)

### Added
- Multi-floor support with `basement` / `main` / `upper` tabs, ghosted other-floor view, per-floor totals.
- Save / Load sketch as JSON.
- Settings modal with persistence in `localStorage`.
- Edit mode with click-to-select walls / vertices / whole shapes; multiple length-edit modes (stretch-end, symmetric, maintain-rect).
- Split mode with projected wall.
- Auto-extend and pen-jump features.

---

## [0.2.0] — earlier dev

### Added
- Walk mode parser supporting `<length> <dir> [angle]`, sub-measurements (`37'6+2'9`), batch entry, and cardinal directions.
- SVG and PNG export.

---

## [0.1.0] — initial

### Added
- First working version of `sketch_walker.html` with single-floor walking, basic edit, and SVG export.

[Unreleased]: https://github.com/CAA-EBV-CO-OP/CValRSketch/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.8.0
[0.7.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.7.0
[0.6.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.6.0
[0.5.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.5.0
[0.4.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.4.0
[0.3.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.3.0
[0.2.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.2.0
[0.1.0]: https://github.com/CAA-EBV-CO-OP/CValRSketch/releases/tag/v0.1.0
