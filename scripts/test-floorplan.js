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
  ';this.api = { rotateSketchParts, cleanLoadedProject, shapeArea, rebuildSegments, fpDetailFromScan, fpCleanDetail, fpFollow, fpTransform, fpSplitDetail, fpMergeDetail, fpDoorSymbol, fpWrapWords, SETTINGS_DEFAULTS, fpInsetWalls, fpSharedWalls, fpWallRank, fpWallPlan, FP_DEFAULT_EXT, FP_DEFAULT_INT, fpReadCapture, fpPlaceFixtures, fpHit, fpTurnStair, fpReverseStair, fpRelabelStair, fpSnap, fpAddLine, fpExtendLine, fpSetLineLength, fpRemove, fpAddRoom, fpRenameRoom, fpMoveRoom, fpWallsFor, fpTurnFixture, fpFixtureSize, fpMoveFixture, fpResizeFixture, fpFixtureGrip };', ctx);
const { rotateSketchParts, cleanLoadedProject, shapeArea, rebuildSegments, fpDetailFromScan, fpCleanDetail, fpFollow, fpTransform, fpSplitDetail, fpMergeDetail, fpDoorSymbol, fpWrapWords, SETTINGS_DEFAULTS, fpInsetWalls, fpSharedWalls, fpWallRank, fpWallPlan, FP_DEFAULT_EXT, FP_DEFAULT_INT, fpReadCapture, fpPlaceFixtures, fpHit, fpTurnStair, fpReverseStair, fpRelabelStair, fpSnap, fpAddLine, fpExtendLine, fpSetLineLength, fpRemove, fpAddRoom, fpRenameRoom, fpMoveRoom, fpWallsFor, fpTurnFixture, fpFixtureSize, fpMoveFixture, fpResizeFixture, fpFixtureGrip } = ctx.api;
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

  // ---- 4d. A sketch saved by the earlier scan build: detail measured from the first corner, no ref
  const old = area(), now = plain(old.detail), c0 = old.points[0];
  const back0 = p => ({ ...p, x: p.x - c0.x, y: p.y - c0.y });
  old.detail = { lines: now.lines.map(l => ({ ...l, a: back0(l.a), b: back0(l.b) })), rooms: now.rooms.map(back0),
    stairs: { pieces: now.stairs.pieces.map(p => ({ outline: p.outline.map(back0), treads: p.treads.map(t => t.map(back0)) })), paths: now.stairs.paths.map(p => ({ ...p, points: p.points.map(back0) })) } };
  const reopened = plain(cleanLoadedProject(plain({ shapes: [old], segments: [] }))).shapes[0];
  ok('an older file opens with its detail and no ref', reopened.detail.lines.length === 7 && !('ref' in reopened.detail));
  ok('it is put where the area is, once', fpFollow(reopened) === 'moved' && round(reopened.detail.lines) === round(now.lines) && round(reopened.detail.rooms) === round(now.rooms) && fpFollow(reopened) === null);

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

  // ---- 8. Wall thickness (drawing only)
  const polyArea = p => Math.abs(p.reduce((s, q, i) => s + q.x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * q.y, 0) / 2);
  const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  const in6 = plain(fpInsetWalls(box(0, 0, 31, 21), 0.5, []));
  ok('6 in walls inside a 31 x 21 outline leave 30 x 20', in6.length === 4 && near(polyArea(in6), 600, 1e-6), JSON.stringify(in6));
  ok('the same either way round', near(polyArea(plain(fpInsetWalls(box(0, 0, 31, 21).reverse(), 0.5, []))), 600, 1e-6));
  ok('a closing point repeated is no extra wall', plain(fpInsetWalls([...box(0, 0, 31, 21), { x: 0, y: 0 }], 0.5, [])).length === 4);
  ok('walls thicker than the room: no band', fpInsetWalls(box(0, 0, 4, 4), 2.5, []) === null && fpInsetWalls(box(0, 0, 4, 4), 0, []) === null);
  const ell = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 20 }, { x: 0, y: 20 }];
  ok('an L-shape keeps its six corners, all 6 in in', plain(fpInsetWalls(ell, 0.5, [])).length === 6 && near(polyArea(plain(fpInsetWalls(ell, 0.5, []))), 300 - (80 * 0.5 - 4 * 0.25), 1e-6));
  const house = box(0, 0, 30, 20), garage = box(30, 5, 20, 15);
  const shared = plain(fpSharedWalls(house, garage));
  ok('house and garage share 15 ft of the house wall', shared.length === 1 && shared[0].wall === 1 && near(shared[0].from, 5, 1e-9) && near(shared[0].to, 20, 1e-9), JSON.stringify(shared));
  ok('areas laid one over the other share nothing', fpSharedWalls(house, box(0, 0, 30, 20)).length === 0);
  const gBare = plain(fpInsetWalls(garage, 0.5, [house]));
  ok('the garage leaves the shared wall to the house', gBare.some(p => near(p.x, 30, 1e-9)) && near(polyArea(gBare), 19.5 * 14, 1e-6), JSON.stringify(gBare));
  ok('living keeps the wall over a garage, finished over unfinished', fpWallRank('living') > fpWallRank('garage') && fpWallRank('finished') > fpWallRank('unfinished'));

  const planned = plain(fpWallPlan(area(), [], 0.5, 0.375));
  ok('the four scanned outside walls become the band, not walls again', planned.walls.length === 1 && planned.inner.length === 4 && near(polyArea(planned.inner), 600, 1));
  const win = planned.openings.find(o => o.kind === 'window'), dr = planned.openings.find(o => o.kind === 'door');
  const topY = Math.min(...corners.map(p => p.y));
  ok('a window in an outside wall sits in the middle of the band', win.outside === true && near(win.t, 0.5, 1e-9) && near(win.a.y, topY + 0.25, 0.02) && near(Math.abs(win.b.x - win.a.x), 4, 0.05), JSON.stringify(win));
  ok('a door in an interior wall stays on its wall, at the interior thickness', dr.outside === false && near(dr.t, 0.375, 1e-9) && dr.hinge === 'a' && near(Math.hypot(dr.b.x - dr.a.x, dr.b.y - dr.a.y), 2.667, 0.01));
  const jog = { points: ell.map(p => ({ ...p })), detail: { lines: [{ a: { x: 0.5, y: 9.7 }, b: { x: 9.4, y: 9.7 }, kind: 'wall' }, { a: { x: 10.5, y: 9.5 }, b: { x: 19.5, y: 9.5 }, kind: 'wall' }] } };
  const jogPlan = plain(fpWallPlan(jog, [], 0.5, 0.375));
  ok('an interior wall carrying on from the end of an outside wall is still drawn', jogPlan.walls.length === 1 && near(jogPlan.walls[0].a.x, 0.5, 1e-9), JSON.stringify(jogPlan.walls));
  const through = plain(fpWallPlan({ points: ell.map(p => ({ ...p })), detail: { lines: [{ a: { x: 0.5, y: 9.7 }, b: { x: 19.5, y: 9.7 }, kind: 'wall' }] } }, [], 0.5, 0.375));
  ok('a wall that is outside wall for part of its length is drawn as a wall for the rest', through.walls.length === 1 && near(Math.min(through.walls[0].a.x, through.walls[0].b.x), 0.5, 1e-9) && near(Math.max(through.walls[0].a.x, through.walls[0].b.x), 9.15, 0.01), JSON.stringify(through.walls));
  const sq30 = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 20 }, { x: 0, y: 20 }];
  const inset = plain(fpWallPlan({ points: sq30, detail: { lines: [{ a: { x: 2, y: 1.2 }, b: { x: 14, y: 1.2 }, kind: 'wall' }, { a: { x: 5, y: 1.2 }, b: { x: 8, y: 1.2 }, kind: 'window' }, { a: { x: 2, y: 3 }, b: { x: 14, y: 3 }, kind: 'wall' }] } }, [], 0.5, 0.375));
  const cross = plain(fpWallPlan({ points: sq30, detail: { lines: [{ a: { x: 2, y: 1.2 }, b: { x: 14, y: 1.2 }, kind: 'wall' }, { a: { x: 8, y: 1.2 }, b: { x: 8, y: 12 }, kind: 'wall' }, { a: { x: 20, y: 5 }, b: { x: 20, y: 12 }, kind: 'wall' }] } }, [], 0.5, 0.375));
  ok('a wall that ended on the merged wall runs on to the outside wall, and one that ended in the room does not', cross.walls.length === 2 && near(cross.walls[0].a.y, 0.5, 1e-9) && near(cross.walls[0].b.y, 12, 1e-9) && near(cross.walls[1].a.y, 5, 1e-9), JSON.stringify(cross.walls));
  ok('a scanned wall a foot inside an outside wall is that outside wall, and its window goes with it', inset.walls.length === 1 && near(inset.walls[0].a.y, 3, 1e-9) && inset.openings[0].outside === true && near(inset.openings[0].a.y, 0.25, 1e-9), JSON.stringify(inset));
  const curvy = area(); curvy.arcs = { 0: 2 };
  ok('an area with a curved wall gets no band', fpWallPlan(curvy, [], 0.5, 0.375).inner === null);
  const withT = area(); withT.detail = fpDetailFromScan(f.detail, p => ({ x: p.x + 100, y: p.y + 50 }), withT.points, 0.5, 0.375);
  const kept = plain(cleanLoadedProject(plain({ shapes: [withT], segments: [] }))).shapes[0].detail;
  ok('wall thickness is saved with the detail', kept.ext === 0.5 && kept.int === 0.375);
  ok('a silly thickness is dropped on open', !('ext' in plain(fpCleanDetail({ ...plain(withT.detail), ext: 40, int: -1 }))) && !('int' in plain(fpCleanDetail({ ...plain(withT.detail), ext: 'thick', int: -1 }))));
  ok('walls are solid by default, 6 in outside and 4.5 in inside', SETTINGS_DEFAULTS.wallStyle === 'solid' && FP_DEFAULT_EXT === 0.5 && FP_DEFAULT_INT === 0.375);
  ok('thickness changes no area', shapeArea(withT) === shapeArea(bare));

  // ---- 9. Fixtures from a room capture (made-up: a 30 x 20 house with one wall off centre)
  // The capture has its own position and turn, as a phone's does; the walls say where it goes.
  const hw = [[[100, 50], [130, 50]], [[130, 50], [130, 70]], [[130, 70], [100, 70]], [[100, 70], [100, 50]], [[110, 50], [110, 62]]];
  const house2 = () => { const sh = { id: 9, label: 'Main', type: 'living', floor: 'main', points: [[100, 50], [130, 50], [130, 70], [100, 70], [100, 50]].map(([x, y]) => ({ x, y })), segments: [] };
    rebuildSegments(sh);
    sh.detail = fpCleanDetail({ lines: hw.map(([a, b]) => ({ a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, kind: 'wall' })), rooms: [{ x: 120, y: 60, name: 'Kitchen' }], ref: sh.points });
    return sh; };
  const TH = 37 * Math.PI / 180, toCap = ([x, y]) => { const dx = x - 240, dy = y + 15; return [(Math.cos(TH) * dx + Math.sin(TH) * dy) * FT, (-Math.sin(TH) * dx + Math.cos(TH) * dy) * FT]; };
  const dirCap = deg => { const a = deg * Math.PI / 180 - TH; return [Math.cos(a), Math.sin(a)]; };
  const boxAt = (centre, wide, high, deep, deg, midHeight) => { const [cx, cz] = toCap(centre), [ux, uz] = dirCap(deg);
    return { dimensions: [wide * FT, high, deep * FT], story: 0, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, cx, midHeight, cz, 1] }; };
  const thing = (category, attributes, ...at) => ({ category: { [category]: {} }, attributes, confidence: { high: {} }, ...boxAt(...at) });
  const capture = walls => ({ version: 2, rooms: [], doors: [], windows: [], openings: [], floors: [],
    walls: walls.map(([a, b]) => ({ category: { wall: {} }, ...boxAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.hypot(b[0] - a[0], b[1] - a[1]), 2.44, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, 1.22) })),
    objects: [
      thing('storage', { StorageType: 'cabinet' }, [120, 51], 8, 0.9, 2, 0, 0.45),
      thing('storage', { StorageType: 'cabinet' }, [120, 50.5], 8, 0.8, 1, 0, 1.8),
      thing('storage', { StorageType: 'shelf' }, [128, 60], 3, 1.8, 1, 90, 0.9),
      thing('toilet', {}, [101.15, 60], 1.5, 0.75, 2.3, 90, 0.375),
      thing('stove', {}, [125, 69], 2.5, 0.1, 2, 180, 0.9), thing('oven', {}, [125, 69], 2.5, 0.9, 2, 180, 0.45),
      thing('sofa', { SofaType: 'rectangular' }, [118, 64], 7, 0.8, 3, 0, 0.4), thing('bed', {}, [105, 66], 5, 0.6, 6.5, 0, 0.3),
    ] });
  const cap = fpReadCapture(capture(hw));
  ok('a capture reads: its walls, and fixtures without the furniture', !!cap && cap.stories[0].walls.length === 5 && cap.stories[0].fixtures.map(x => x.kind).sort().join() === 'cabinet,range,toilet,upper', cap && cap.stories[0].fixtures.map(x => x.kind).join());
  ok('a sketch or a scan is not a capture', fpReadCapture({ shapes: [] }) === null && fpReadCapture(scan()) === null && fpReadCapture(null) === null);
  const h2 = house2(), before2 = shapeArea(h2), placed = fpPlaceFixtures(h2, cap);
  ok('the capture finds its place from the walls alone', !!placed && placed.matched === 10 && placed.of === 10 && placed.count === 4, JSON.stringify(placed));
  const fx = k => plain(h2.detail.fixtures).find(x => x.kind === k), mid = o => ({ x: (o[0].x + o[2].x) / 2, y: (o[0].y + o[2].y) / 2 });
  ok('the cabinet run sits where it is in the house', near(mid(fx('cabinet').outline).x, 120, 0.01) && near(mid(fx('cabinet').outline).y, 51, 0.01), JSON.stringify(fx('cabinet')));
  ok('a cabinet off the floor is a wall cabinet', near(mid(fx('upper').outline).y, 50.5, 0.01));
  ok('each fixture starts with its back to the wall', fx('toilet').outline.slice(0, 2).every(p => near(p.x, 100, 0.01)) && fx('cabinet').outline.slice(0, 2).every(p => near(p.y, 50, 0.01)) && fx('range').outline.slice(0, 2).every(p => near(p.y, 70, 0.01)));
  ok('fixtures change no area', shapeArea(h2) === before2);
  const other = house2(), otherBefore = JSON.stringify(other.detail);
  ok('a capture of another house is refused and changes nothing', fpPlaceFixtures(other, fpReadCapture(capture([[[0, 0], [41, 0]], [[41, 0], [41, 23]], [[41, 23], [0, 23]], [[0, 23], [0, 0]], [[17, 0], [17, 9]]]))) === null && JSON.stringify(other.detail) === otherBefore);
  const saved2 = plain(cleanLoadedProject(plain({ shapes: [h2], segments: [] }))).shapes[0];
  ok('fixtures are saved with the sketch', saved2.detail.fixtures.length === 4 && round(saved2.detail.fixtures) === round(h2.detail.fixtures));
  ok('a fixture of no known kind is dropped on open', plain(fpCleanDetail({ ...plain(h2.detail), fixtures: [...plain(h2.detail.fixtures), { kind: 'piano', outline: fx('toilet').outline }, { kind: 'sink', outline: [{ x: 1, y: 1 }] }] })).fixtures.length === 4);
  h2.points.forEach(p => { p.x += 10; p.y -= 5; });
  ok('fixtures move with their area', fpFollow(h2) === 'moved' && near(mid(fx('cabinet').outline).x, 130, 0.01) && near(mid(fx('cabinet').outline).y, 46, 0.01));
  const again = fpPlaceFixtures(h2, cap);
  ok('adding again after a move replaces, not doubles', again.count === 4 && h2.detail.fixtures.length === 4 && near(mid(fx('cabinet').outline).x, 130, 0.01));
  const halves = fpSplitDetail(h2.detail, [[110, 45], [120, 45], [120, 65], [110, 65]].map(([x, y]) => ({ x, y })), [[120, 45], [140, 45], [140, 65], [120, 65]].map(([x, y]) => ({ x, y })));
  ok('on a split each fixture goes with its side', plain(halves.a).fixtures.map(x => x.kind).join() === 'toilet' && plain(halves.b).fixtures.length === 3, JSON.stringify([halves.a && halves.a.fixtures, halves.b && halves.b.fixtures]).slice(0, 300));
  ok('fixtures show by default', SETTINGS_DEFAULTS.showFixtures === true);

  // ---- 10. Changing the detail by hand (the same made-up house, back at 100,50)
  const h3 = house2(); fpPlaceFixtures(h3, cap);
  const d3 = h3.detail, P = (x, y) => ({ x, y }), at = (p, x, y) => near(p.x, x, 0.001) && near(p.y, y, 0.001);
  d3.stairs = { pieces: [{ outline: [P(124, 56), P(127, 56), P(127, 62), P(124, 62)], treads: [[P(124, 58), P(127, 58)], [P(124, 60), P(127, 60)]] }], paths: [{ points: [P(125.5, 56.5), P(125.5, 61.5)], label: 'UP' }] };
  d3.lines.push({ a: P(110, 54), b: P(110, 57), kind: 'door', hinge: 'a', side: 1, style: 'swing' });
  ok('a click on a door picks the door, not the wall it is in', plain(fpHit(d3, P(110.1, 55), 0.4)).i === 5 && plain(fpHit(d3, P(110.1, 60), 0.4)).i === 4);
  ok('a click on a door\'s swing picks the door', plain(fpHit(d3, P(108.5, 55.5), 0.4)).i === 5 && fpHit(d3, P(111.5, 55.5), 0.4) === null, JSON.stringify(fpHit(d3, P(108.5, 55.5), 0.4)));
  ok('a click picks the fixture under it, then the stair, else nothing', fpHit(d3, P(101, 60), 0.4).type === 'fixture' && fpHit(d3, P(125, 59), 0.4).type === 'stair' && fpHit(d3, P(118, 64), 0.4) === null);
  ok('where cabinets overlap the smaller one is picked', d3.fixtures[fpHit(d3, P(120, 50.4), 0.2).i].kind === 'upper');
  fpTurnStair(d3, 0, 1);
  const sp = d3.stairs.pieces[0], bx = k => [Math.min(...sp.outline.map(p => p[k])), Math.max(...sp.outline.map(p => p[k]))];
  ok('a stair turns a quarter about its own middle', near(bx('x')[0], 122.5, 0.001) && near(bx('x')[1], 128.5, 0.001) && near(bx('y')[0], 57.5, 0.001) && near(bx('y')[1], 60.5, 0.001), JSON.stringify(sp.outline));
  ok('its treads and its walking line turn with it', near(sp.treads[0][0].x, sp.treads[0][1].x, 0.001) && near(d3.stairs.paths[0].points[0].y, 59, 0.001) && near(d3.stairs.paths[0].points[0].x, 128, 0.001));
  fpTurnStair(d3, 0, -1);
  ok('and back again', at(sp.outline[0], 124, 56) && at(d3.stairs.paths[0].points[0], 125.5, 56.5));
  fpReverseStair(d3, 0); fpRelabelStair(d3, 0);
  ok('the arrow goes to the other end and UP becomes DN', at(d3.stairs.paths[0].points[0], 125.5, 61.5) && d3.stairs.paths[0].label === 'DN');
  ok('a click near a wall end lands on it', fpSnap(d3, h3.points, P(110.2, 62.2), 0.4).kind === 'end' && at(fpSnap(d3, h3.points, P(110.2, 62.2), 0.4).p, 110, 62));
  ok('a click near a wall lands on the wall', fpSnap(d3, h3.points, P(110.2, 58), 0.4).kind === 'wall' && at(fpSnap(d3, h3.points, P(110.2, 58), 0.4).p, 110, 58));
  const sq = fpSnap(d3, h3.points, P(118, 62.6), 0.4, P(110, 62));
  ok('a second point squares itself to the plan', sq.kind === 'square' && at(sq.p, 118, 62), JSON.stringify(sq));
  const stop = fpSnap(d3, h3.points, P(129.8, 62.5), 0.4, P(110, 62));
  ok('and stops on a wall it reaches', stop.kind === 'wall' && at(stop.p, 130, 62), JSON.stringify(stop));
  ok('well off square it is left free', fpSnap(d3, h3.points, P(118, 66), 0.4, P(110, 62)).kind === 'free');
  d3.lines[0].b.y = 50.08;   // the top wall a hair off square, as a scan has it
  const along = fpSnap(d3, h3.points, P(118, 50.4), 0.4, P(112, 50.03));
  ok('drawing along a wall is not stopped by that wall', near(along.p.x, 118, 0.05) && near(along.p.y, 50.03, 0.1), JSON.stringify(along));
  d3.lines[0].b.y = 50;
  const added = fpAddLine(d3, P(110, 62), stop.p, 'wall');
  ok('a wall is added, and one too short is not', added === 6 && d3.lines[6].kind === 'wall' && fpAddLine(d3, P(110, 62), P(110.1, 62), 'wall') === -1);
  ok('an added door comes with a hinge and a swing', d3.lines[fpAddLine(d3, P(114, 62), P(117, 62), 'door')].hinge === 'a');
  const short = fpAddLine(d3, P(104, 55), P(104, 60), 'wall');
  ok('a wall end runs on to the next wall', fpExtendLine(d3, h3.points, short, 'b') && at(d3.lines[short].b, 104, 70) && fpExtendLine(d3, h3.points, short, 'a') && at(d3.lines[short].a, 104, 50));
  ok('a wall is set to a length from its other end', fpSetLineLength(d3, short, 'b', 7.5) && at(d3.lines[short].b, 104, 57.5) && at(d3.lines[short].a, 104, 50) && !fpSetLineLength(d3, short, 'b', 0));
  const nLines = d3.lines.length, nFix = d3.fixtures.length;
  ok('a line, a fixture and a stair can each be taken out', fpRemove(d3, { type: 'line', i: short }) && d3.lines.length === nLines - 1 && fpRemove(d3, fpHit(d3, P(101, 60), 0.4)) && d3.fixtures.length === nFix - 1 &&
    fpRemove(d3, { type: 'stair', i: 0 }) && d3.stairs.pieces.length === 0 && d3.stairs.paths.length === 0);
  const fx9 = { fixtures: [{ kind: 'cabinet', outline: [P(10, 10), P(14, 10), P(14, 12), P(10, 12)] }] };
  ok('a fixture has a width along its back and a depth', near(fpFixtureSize(fx9.fixtures[0]).w, 4, 1e-9) && near(fpFixtureSize(fx9.fixtures[0]).depth, 2, 1e-9));
  ok('a press takes an edge by its middle, the body elsewhere, nothing outside', fpFixtureGrip(fx9, 0, P(14.1, 11), 0.3).edge === 1 && fpFixtureGrip(fx9, 0, P(11, 11.2), 0.3).edge === null && fpFixtureGrip(fx9, 0, P(20, 11), 0.3) === null);
  ok('a fixture moves by a distance', fpMoveFixture(fx9, 0, 0.5, -1) && at(fx9.fixtures[0].outline[0], 10.5, 9) && at(fx9.fixtures[0].outline[2], 14.5, 11) && !fpMoveFixture(fx9, 0, 0, 0));
  ok('an edge is pushed out and the opposite one stays', fpResizeFixture(fx9, 0, 3, -0.5) && at(fx9.fixtures[0].outline[0], 11, 9) && at(fx9.fixtures[0].outline[3], 11, 11) && at(fx9.fixtures[0].outline[1], 14.5, 9));
  ok('it cannot be squeezed to nothing', !fpResizeFixture(fx9, 0, 2, -1.9) && near(fpFixtureSize(fx9.fixtures[0]).depth, 2, 1e-9));
  const hs = { points: [P(0, 0), P(30, 0), P(30, 20), P(0, 20)], detail: { lines: [{ a: P(10, 0.5), b: P(10, 19.5), kind: 'wall' }, { a: P(0.4, 22), b: P(0.4, 25), kind: 'door', hinge: 'a', side: 1, style: 'swing' }, { a: P(12, 19.6), b: P(15, 19.6), kind: 'door' }], rooms: [], stairs: { pieces: [], paths: [] } } };
  const mud = { points: [P(0, 20), P(30, 20), P(30, 28), P(0, 28)] };
  ok('an empty area is given walls, and takes the door a neighbour\'s scan put on it', fpWallsFor(mud, [hs]) && mud.detail.walls === true && mud.detail.lines.length === 1 && mud.detail.lines[0].kind === 'door' && hs.detail.lines.length === 2);
  ok('the door between the two stays with the house, and asking twice does nothing', hs.detail.lines[1].kind === 'door' && !fpWallsFor(mud, [hs]));
  ok('walls with nothing inside are kept on open', plain(fpCleanDetail({ lines: [], walls: true })).walls === true && fpCleanDetail({ lines: [] }) === undefined);
  const mudPlan = plain(fpWallPlan(mud, [hs.points], 0.5, 0.375));
  ok('its door sits in its outside wall, and the wall shared with the house is left to the house', mudPlan.openings[0].outside === true && near(mudPlan.openings[0].a.x, 0.25, 1e-9) && !!mudPlan.inner, JSON.stringify(mudPlan.openings));
  const rm = { lines: [{ a: P(0, 5), b: P(20, 5), kind: 'wall' }], rooms: [] };
  ok('a room name is added, and an empty one is not', fpAddRoom(rm, P(10, 10), ' Pantry ') === 0 && rm.rooms[0].name === 'Pantry' && fpAddRoom(rm, P(1, 1), '  ') === -1);
  ok('a click on the name picks it, a click on a wall still picks the wall', fpHit(rm, P(10.5, 10.2), 0.4).type === 'room' && fpHit(rm, P(10, 5.1), 0.4).type === 'line' && fpHit(rm, P(10, 13), 0.4) === null);
  ok('it is renamed, moved and removed', fpRenameRoom(rm, 0, 'Den') && !fpRenameRoom(rm, 0, 'Den') && fpMoveRoom(rm, 0, 2, -1) && at(rm.rooms[0], 12, 9) && fpRemove(rm, { type: 'room', i: 0 }) && rm.rooms.length === 0);
  const tf = { fixtures: [{ kind: 'fireplace', outline: [P(10, 10), P(14, 10), P(14, 12), P(10, 12)] }] };
  ok('a fixture turns a quarter about its middle, its back edge with it', fpTurnFixture(tf, 0, 1) && at(tf.fixtures[0].outline[0], 13, 9) && at(tf.fixtures[0].outline[1], 13, 13) && at(tf.fixtures[0].outline[2], 11, 13));
  ok('and back again', fpTurnFixture(tf, 0, -1) && at(tf.fixtures[0].outline[0], 10, 10) && at(tf.fixtures[0].outline[2], 14, 12));
  ok('a wood stove is a kind of fixture that is kept on open', plain(fpCleanDetail({ ...plain(d3), fixtures: [{ kind: 'woodstove', outline: plain(d3.fixtures[0].outline) }] })).fixtures[0].kind === 'woodstove');
  ok('none of it changes the area', shapeArea(h3) === before2);

  console.log(failed ? `\n${failed} FAILED` : '\nall passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

function fpMidX(l) { return (l.a.x + l.b.x) / 2; }
