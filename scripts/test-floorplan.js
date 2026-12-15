#!/usr/bin/env node
// Checks for scan import and floor plan detail (lidar-import.mjs, floorplan.js,
// cleanLoadedProject in core.js). The scan is a made-up house, no client data.
// Run from the repository root:  node scripts/test-floorplan.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');

const root = path.join(__dirname, '..');
const ctx = { console, Math, JSON };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'core.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'floorplan.js'), 'utf8') +
  ';this.api = { rotateSketchParts, cleanLoadedProject, shapeArea, rebuildSegments, fpDetailFromScan, fpCleanDetail, fpFollow, fpTransform, fpSplitDetail, fpMergeDetail, fpDoorSymbol, fpWrapWords, SETTINGS_DEFAULTS };', ctx);
const { rotateSketchParts, cleanLoadedProject, shapeArea, rebuildSegments, fpDetailFromScan, fpCleanDetail, fpFollow, fpTransform, fpSplitDetail, fpMergeDetail, fpDoorSymbol, fpWrapWords, SETTINGS_DEFAULTS } = ctx.api;
const plain = v => JSON.parse(JSON.stringify(v));

let failed = 0;
const ok = (name, cond, detail) => { console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond || detail === undefined ? '' : ' - ' + detail)); if (!cond) failed++; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// A made-up one-floor house, 30 ft x 20 ft inside the walls, as CValRScan writes
// it (metres). One wall down the middle with a door in it, a window, two rooms
// and a stair.
const FT = 0.3048;
const m = (x, y) => [x * FT, y * FT];
const seg = (id, a, b, extra) => ({ id, a: m(...a), b: m(...b), story: 0, bottom: 0, height: 2.44, curved: false, ...extra });
const scan = () => ({
  format: 'cvalrscan', version: 7, app: 'CValRScan test', units: 'm', createdAt: '2026-01-01T00:00:00Z',
  floors: [{ id: 'f0', story: 0, elevation: 0, polygon: [m(0, 0), m(30, 0), m(30, 20), m(0, 20)] }],
  walls: [seg('w1', [0, 0], [30, 0]), seg('w2', [30, 0], [30, 20]), seg('w3', [30, 20], [0, 20]), seg('w4', [0, 20], [0, 0]), seg('w5', [15, 0], [15, 20])],
  doors: [seg('d1', [15, 8], [15, 10.667], { wall: 'w5', hinge: 'a', side: 1 })],
  windows: [seg('n1', [5, 0], [9, 0], { wall: 'w1' })],
  openings: [],
  rooms: [{ name: 'Living', center: m(7.5, 10), story: 0, ceilingHeight: 2.44 }, { name: 'Bedroom 1', center: m(22.5, 10), story: 0, ceilingHeight: 2.44 }],
  sections: [], roomLabels: [],
  stairs: [{ story: 0, outline: [m(26, 2), m(29, 2), m(29, 10), m(26, 10)], treads: [[m(26, 4), m(29, 4)], [m(26, 6), m(29, 6)]] }],
  stairPaths: [{ story: 0, label: 'DN', path: [m(27.5, 2.5), m(27.5, 9.5)] }],
  exterior: { walls: [] }, measurements: [], spans: [], gaps: [], gapDepths: [], corners: [], wallEdits: [], wallPoints: [], addedOpenings: [], hiddenOpenings: [],
});

(async () => {
  const { readCvalrScan } = await import(pathToFileURL(path.join(root, 'lidar-import.mjs')).href);

  // ---- 1. Reading a scan
  const res = readCvalrScan(scan());
  ok('the made-up scan reads', res.ok === true && res.profileId === 'cvalrscan' && res.floors.length === 1, JSON.stringify(res).slice(0, 200));
  const f = res.floors[0];
  ok('inside the walls is 30 x 20 = 600 sf', near(f.interior, 600, 1), f.interior);
  ok('outside is 31 x 21 = 651 sf with 6 in walls', near(f.traced, 651, 1), f.traced);
  ok('the floor is main, living area', f.floor === 'main' && f.type === 'living');
  ok('detail: 5 walls, 1 door, 1 window', ['wall', 'door', 'window'].map(k => f.detail.lines.filter(l => l.kind === k).length).join() === '5,1,1', f.detail.lines.map(l => l.kind).join());
  ok('detail: 2 room names, 1 stair piece, 1 stair path', f.detail.rooms.length === 2 && f.detail.stairs.pieces.length === 1 && f.detail.stairs.paths.length === 1);
  ok('not a scan is refused', readCvalrScan({ shapes: [] }).ok === false);
  ok('a newer scan format is refused', readCvalrScan({ ...scan(), version: 99 }).reason === 'newer-version');

  // ---- 2. The detail on an area, as the import puts it there
  const corners = [...f.points.map(p => ({ x: +(p.x + 100).toFixed(4), y: +(p.y + 50).toFixed(4) }))];
  const area = () => {
    const sh = { id: 1, label: 'First floor', type: 'living', floor: 'main', points: [...corners.map(p => ({ ...p })), { ...corners[0] }], segments: [] };
    rebuildSegments(sh);
    sh.detail = fpDetailFromScan(f.detail, p => ({ x: p.x + 100, y: p.y + 50 }), sh.points);
    return sh;
  };
  const sh = area();
  ok('the area gets the detail', sh.detail.lines.length === 7 && sh.detail.rooms.length === 2 && sh.detail.ref.length === sh.points.length);
  const xs = sh.points.map(p => p.x), ys = sh.points.map(p => p.y);
  const within = p => p.x >= Math.min(...xs) - 0.01 && p.x <= Math.max(...xs) + 0.01 && p.y >= Math.min(...ys) - 0.01 && p.y <= Math.max(...ys) + 0.01;
  ok('every wall line and room name lies inside the outline', sh.detail.lines.every(l => within(l.a) && within(l.b)) && sh.detail.rooms.every(within));
  const door = sh.detail.lines.find(l => l.kind === 'door');
  ok('the door keeps its hinge, side and style', door.hinge === 'a' && door.side === 1 && door.style === 'swing', JSON.stringify(door));

  // ---- 3. Area figures never depend on the detail
  const bare = area(); delete bare.detail;
  ok('area is the same with and without detail', shapeArea(sh) === shapeArea(bare) && near(shapeArea(sh), 651, 1), shapeArea(sh) + ' vs ' + shapeArea(bare));
  ok('detail shows by default', SETTINGS_DEFAULTS.showDetail === true);

  // ---- 4. The detail follows a moved area and stays put under a reshaped one
  ok('nothing moved: nothing to do', fpFollow(sh) === null);
  const before = plain(sh.detail);
  sh.points = sh.points.map(p => ({ x: p.x + 12, y: p.y - 7 }));
  ok('a slid area takes its detail along', fpFollow(sh) === 'moved' && near(sh.detail.lines[0].a.x, before.lines[0].a.x + 12, 1e-9) && near(sh.detail.rooms[1].y, before.rooms[1].y - 7, 1e-9)
    && near(sh.detail.stairs.pieces[0].treads[0][1].x, before.stairs.pieces[0].treads[0][1].x + 12, 1e-9) && near(sh.detail.stairs.paths[0].points[0].y, before.stairs.paths[0].points[0].y - 7, 1e-9));
  ok('a second draw does not move it again', fpFollow(sh) === null);
  const moved = plain(sh.detail);
  sh.points[1].x += 3;
  ok('a dragged corner leaves the detail where it is', fpFollow(sh) === 'kept' && JSON.stringify(plain(sh.detail).lines) === JSON.stringify(moved.lines));
  sh.points = sh.points.map(p => ({ x: p.x - 5, y: p.y }));
  ok('and a later slide still carries it', fpFollow(sh) === 'moved' && near(sh.detail.lines[0].a.x, moved.lines[0].a.x - 5, 1e-9));
  sh.points.splice(2, 0, { x: (sh.points[1].x + sh.points[2].x) / 2, y: (sh.points[1].y + sh.points[2].y) / 2 });
  ok('a corner added leaves the detail where it is', fpFollow(sh) === 'kept' && sh.detail.ref.length === sh.points.length);

  // ---- 4b. A quarter turn (what a rotate command does to the corners)
  const turned = area(), orig = plain(turned);
  const pivot = { x: 110, y: 60 };
  const quarter = p => ({ x: pivot.x - (p.y - pivot.y), y: pivot.y + (p.x - pivot.x) });
  const turn = () => { turned.points = turned.points.map(quarter); fpTransform(turned, quarter); };
  turn();
  const rel = (d, i) => { const l = d.lines[i]; return [l.a.x - d.ref[0].x, l.a.y - d.ref[0].y]; };
  ok('a turned area turns its detail: a wall keeps its place against the corners',
    near(rel(turned.detail, 4)[0], -rel(orig.detail, 4)[1], 1e-6) && near(rel(turned.detail, 4)[1], rel(orig.detail, 4)[0], 1e-6));
  ok('after the turn there is nothing left to follow', fpFollow(turned) === null);
  turn(); turn(); turn();
  const round = d => JSON.stringify(d, (k, v) => typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : v);
  ok('four quarter turns bring the detail back', round(turned.detail) === round(orig.detail));
  ok('a turn does not change the area', near(shapeArea(turned), shapeArea(orig), 1e-9));

  // ---- 4c. The Rotate command itself (rotateSketchParts in core.js)
  const proj = { shapes: [area()], annotations: [], labels: [] };
  const start = plain(proj.shapes[0]);
  rotateSketchParts(proj, { shapeIds: [1] }, 1);
  const r1 = proj.shapes[0];
  ok('Rotate turns the detail with the area', near(rel(r1.detail, 4)[0], -rel(start.detail, 4)[1], 1e-6) && near(rel(r1.detail, 4)[1], rel(start.detail, 4)[0], 1e-6) && fpFollow(r1) === null);
  const xr = r1.points.map(p => p.x), yr = r1.points.map(p => p.y);
  ok('after Rotate every wall line and room name is still inside the outline', r1.detail.lines.every(l => [l.a, l.b].every(p => p.x >= Math.min(...xr) - 0.01 && p.x <= Math.max(...xr) + 0.01 && p.y >= Math.min(...yr) - 0.01 && p.y <= Math.max(...yr) + 0.01)));
  for (let i = 0; i < 3; i++) rotateSketchParts(proj, { shapeIds: [1] }, 1);
  ok('four Rotates bring area and detail back', round(proj.shapes[0].detail) === round(start.detail) && near(shapeArea(proj.shapes[0]), shapeArea(start), 1e-9));

  // ---- 5. Saving and opening
  const project = { shapes: [plain(area())], segments: [], floors: ['main'] };
  const back = plain(cleanLoadedProject(plain(project)));
  ok('an honest file keeps its detail unchanged', JSON.stringify(back.shapes[0].detail) === JSON.stringify(project.shapes[0].detail));
  const MARK = `x'"><img src=x onerror=alert(1)>`;
  const bad = plain(project);
  bad.shapes[0].detail.lines[0].kind = MARK;
  bad.shapes[0].detail.lines[1].a = { x: 'left', y: 1 };
  bad.shapes[0].detail.lines[2].style = MARK;
  bad.shapes[0].detail.rooms.push({ x: 1, y: 1, name: { toString: 1 } }, { x: null, y: 2, name: 'Nowhere' });
  bad.shapes[0].detail.stairs.pieces.push({ outline: [{ x: 1, y: 1 }], treads: 'none' });
  bad.shapes[0].detail.stairs.paths.push({ points: 'x', label: 'UP' });
  bad.shapes[0].detail.extra = MARK;
  const cleaned = plain(cleanLoadedProject(bad)).shapes[0].detail;
  ok('a line with a bad point is dropped, a bad kind becomes a wall', cleaned.lines.length === 6 && cleaned.lines[0].kind === 'wall');
  ok('bad rooms, stairs and extra fields are dropped', cleaned.rooms.length === 2 && cleaned.stairs.pieces.length === 1 && cleaned.stairs.paths.length === 1 && !('extra' in cleaned));
  ok('nothing that is not a value survives', !JSON.stringify(cleaned).includes('onerror'));
  const junk = plain(project); junk.shapes[0].detail = 'walls';
  ok('detail that is not detail is removed', !('detail' in plain(cleanLoadedProject(junk)).shapes[0]));
  ok('empty detail is nothing', fpCleanDetail({ lines: [], rooms: [] }) === undefined);

  // ---- 6. Split and merge
  const whole = area();
  const midX = fpMidX(whole.detail.lines.find(l => l.kind === 'door'));
  const y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const left = [{ x: x0, y: y0 }, { x: midX, y: y0 }, { x: midX, y: y1 }, { x: x0, y: y1 }];
  const right = [{ x: midX, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: midX, y: y1 }];
  const parts = fpSplitDetail(whole.detail, left, right);
  ok('split: each room name goes with its side', parts.a.rooms.length === 1 && parts.b.rooms.length === 1 && parts.a.rooms[0].name !== parts.b.rooms[0].name);
  ok('split: the stair goes with its side only', parts.a.stairs.pieces.length + parts.b.stairs.pieces.length === 1);
  ok('split: no line is lost or doubled', parts.a.lines.length + parts.b.lines.length === whole.detail.lines.length);
  ok('split: the two pieces do not share one object', parts.a !== parts.b && parts.a.lines[0] !== whole.detail.lines[0]);
  const joined = fpMergeDetail(parts.a, parts.b, whole.points);
  ok('merge: the detail of both comes back', joined.lines.length === whole.detail.lines.length && joined.rooms.length === 2 && joined.ref.length === whole.points.length);
  ok('merge: none on either side is none', fpMergeDetail(undefined, undefined, whole.points) === undefined);

  // ---- 7. Symbols and names
  const swing = fpDoorSymbol({ hinge: 'a', side: 1, style: 'swing' }, { x: 0, y: 0 }, { x: 30, y: 0 });
  ok('a swing door is a leaf and a quarter circle', /^M0 0 L0 30 M30 0 A30 30 0 0 [01] 0 30$/.test(swing.d) && swing.dash === null, swing.d);
  ok('a garage door is one dashed line', fpDoorSymbol({ hinge: 'a', side: 1, style: 'overhead' }, { x: 0, y: 0 }, { x: 100, y: 0 }).dash === '6,4');
  ok('a long room name wraps between words', plain(fpWrapWords('Primary Bedroom Closet', 60, t => t.length * 6)).join('|') === 'Primary|Bedroom|Closet');

  console.log(failed ? `\n${failed} FAILED` : '\nall passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

function fpMidX(l) { return (l.a.x + l.b.x) / 2; }
