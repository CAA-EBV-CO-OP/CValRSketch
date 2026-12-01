#!/usr/bin/env node
// Checks for adding a walked piece to an area and cutting it out of another
// (shapeWithPiece / polygonBoolean in core.js). Made-up sketch, no client data.
// Run from the repository root:  node scripts/test-piece.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { console, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8') +
  ';this.api = { shapeWithPiece, snapPieceToShapes, polygonArea }; this.mergeRepeatedCorners = mergeRepeatedCorners; this.joined = { joinedMoveTargets, moveJoinedTargets, moveWallByVector, moveVertexByVector, overlapArea }; this.findOverlaps = findOverlaps; this.cutOverlapFrom = cutOverlapFrom;', ctx);
const { shapeWithPiece, snapPieceToShapes, polygonArea } = ctx.api;

const ring = pts => [...pts.map(([x, y]) => ({ x, y })), { x: pts[0][0], y: pts[0][1] }];
// Basement: L-shape around a 10' x 12' mechanical room in its top-right corner.
const basement = () => ({ points: ring([[0, 0], [30, 0], [30, 12], [40, 12], [40, 30], [0, 30]]) });
const mech = () => ({ points: ring([[30, 0], [40, 0], [40, 12], [30, 12]]) });

let failed = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' - ' + detail}`);
  if (!ok) failed++;
}
// Problems an edited outline must not have: 0'0" walls, straight-through
// corners, or a closing point that doesn't repeat the first.
function outlineProblems(pts) {
  const out = [], n = pts.length - 1;
  if (pts[0].x !== pts[n].x || pts[0].y !== pts[n].y) out.push('not closed');
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], p = pts[i], b = pts[i + 1];
    const L = Math.hypot(b.x - p.x, b.y - p.y);
    if (L < 1 / 24) { out.push(`0'0" wall ${i}`); continue; }
    const La = Math.hypot(p.x - a.x, p.y - a.y) || 1;
    const cross = (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x);
    const dot = (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y);
    if (Math.abs(cross) / (La * L) < 1e-3 && dot > 0) out.push(`straight corner ${i}`);
  }
  return out;
}
// Add `piece` to `target`, cut it out of `container`; check areas and outlines.
function addAndCut(name, piecePts, expectAdd, opts = {}) {
  const T = opts.target || mech(), B = opts.container || basement();
  const piece = snapPieceToShapes(ring(piecePts), [B, T]);
  const t = shapeWithPiece(T, piece, 'union'), b = shapeWithPiece(B, piece, 'difference');
  if (t.error || b.error) { check(name, false, t.error || b.error); return; }
  const before = polygonArea(T.points) + polygonArea(B.points);
  const dT = polygonArea(t.points) - polygonArea(T.points), dB = polygonArea(B.points) - polygonArea(b.points);
  const probs = [...outlineProblems(t.points).map(s => 'target ' + s), ...outlineProblems(b.points).map(s => 'container ' + s)];
  check(name, Math.abs(dT - expectAdd) < 1e-6 && Math.abs(dB - expectAdd) < 1e-6
    && Math.abs(polygonArea(t.points) + polygonArea(b.points) - before) < 1e-6 && !probs.length,
    `added ${dT}, cut ${dB}, expected ${expectAdd}; ${probs.join(', ') || 'outlines clean'}`);
}

// The 8' x 5' piece below the mechanical room, with floating-point noise on its corners.
const e = 1e-7;
addAndCut('8x5 piece with noisy corners', [[32 + e, 12 - e], [40 - 3 * e, 12 + 2 * e], [40 + e, 17], [32, 17 + e]], 40);
// A corner exactly on the corner the basement and the mechanical room share.
addAndCut('corner on the shared corner (30,12)', [[30, 12], [36, 12], [36, 13], [30, 13]], 6);
// Same, with the piece's other edge continuing the mechanical room's wall.
addAndCut('edge continues an existing wall', [[27, 9], [30, 9], [30, 12], [27, 12]], 9);
// A piece closed along existing walls repeats the start corner and has a straight-through point.
addAndCut('closed along walls (repeat + straight point)', [[30, 12], [32, 12], [34, 12], [34, 15], [30, 15], [30, 13.5], [30, 12.00001]], 12);
// Areas that already carry a 0'0" wall and a straight-through corner come out clean.
addAndCut('areas with an existing 0\'0" wall', [[30, 12], [36, 12], [36, 13], [30, 13]], 6, {
  target: { points: ring([[30, 0], [35, 0], [40, 0], [40, 12], [30, 12], [30, 12.001]]) },
  container: { points: ring([[0, 0], [30, 0], [30, 12], [30.0005, 12], [40, 12], [40, 30], [0, 30]]) },
});
// Corners in thirds of a foot, as a sketch measured in inches has.
const t = 1 / 3, X = -11 / 3, Y = 17 / 6;
addAndCut('corners in thirds of a foot', [[X, Y], [X, Y + 2], [X - 3, Y + 2], [X - 3, Y]], 6, {
  target: { points: ring([[X - 8, Y - 10], [X, Y - 10], [X, Y], [X - 8, Y]]) },
  container: { points: ring([[-20, -10], [X - 8, -10], [X - 8, Y], [X, Y], [X, Y - 10], [10, Y - 10], [10, 20 + t], [-20, 20 + t]]) },
});

// After an add, moving the piece's far wall back onto the corner it was walked
// from (in both areas, as a Fence move does) must not leave a 0'0" wall or a
// corner on a straight run.
{
  // Mechanical has a 2 ft notch on top that belongs to the basement; the walk
  // starts at the notch corner (0,0): up 1, right 2, down 3, closed along walls.
  const T = { points: ring([[-10, 0], [0, 0], [0, 2], [15, 2], [15, 10], [-10, 10]]) };
  const B = { points: ring([[-10, -10], [15, -10], [15, 2], [0, 2], [0, 0], [-10, 0]]) };
  const piece = snapPieceToShapes(ring([[0, 0], [0, -1], [2, -1], [2, 2], [0, 2]]), [B, T]);
  const tM = shapeWithPiece(T, piece, 'union'), tB = shapeWithPiece(B, piece, 'difference');
  check('notch-corner piece adds 6 sf', !tM.error && !tB.error && Math.abs(polygonArea(tM.points) - polygonArea(T.points) - 6) < 1e-9, tM.error || tB.error);
  T.points = tM.points; B.points = tB.points;
  // Move the piece's top wall (y = -1) down 1 ft, in both areas, onto the start corner.
  const before = probsOf(T, B);
  [T, B].forEach(sh => sh.points.forEach(p => { if (Math.abs(p.y + 1) < 1e-9) p.y += 1; }));
  const unmerged = probsOf(T, B);
  [T, B].forEach(sh => ctx.mergeRepeatedCorners(sh));
  const after = probsOf(T, B);
  check('wall moved onto the start corner: 0\'0" walls appear, then are merged',
    !before.length && unmerged.length && !after.length, `before [${before}] unmerged [${unmerged}] after [${after}]`);
  // Mechanical 220 + 6 - 2 = 224, basement 280 - 6 + 2 = 276: the 2 sf the wall moved over goes back.
  check('… and the moved strip goes back to the basement (224 / 276 sf)', Math.abs(polygonArea(T.points) - 224) < 1e-9 && Math.abs(polygonArea(B.points) - 276) < 1e-9,
    `${polygonArea(T.points)} / ${polygonArea(B.points)}`);
}
function probsOf(T, B) {
  return [...outlineProblems(T.points).map(s => 'mech ' + s), ...outlineProblems(B.points).map(s => 'basement ' + s)];
}

// Moving a wall shared with another area moves that area's matching wall too:
// no overlap, no gap, and areas change only by the strip the wall moved over.
function joinedWallMove(name, A, B, wall, dx, dy, expectA, expectB) {
  const J = ctx.joined;
  const targets = J.joinedMoveTargets(A, 'wall', wall, [A, B]);
  J.moveWallByVector(A, wall, dx, dy);
  ctx.mergeRepeatedCorners(A);
  J.moveJoinedTargets(targets, dx, dy);
  const probs = probsOf(A, B), over = J.overlapArea(A.points, B.points);
  const aA = polygonArea(A.points), aB = polygonArea(B.points);
  check(name, !probs.length && over < 1e-9 && Math.abs(aA - expectA) < 1e-9 && Math.abs(aB - expectB) < 1e-9,
    `areas ${aA} / ${aB} (expected ${expectA} / ${expectB}), overlap ${over}, ${probs.join(', ') || 'outlines clean'}`);
}
// A mechanical room inside the basement, sharing three walls (the basement notches round it).
joinedWallMove('shared wall moved 6": both areas follow, total unchanged',
  { points: ring([[0, 10], [8, 10], [8, 16], [0, 16]]) },
  { points: ring([[0, 0], [30, 0], [30, 20], [0, 20], [0, 16], [8, 16], [8, 10], [0, 10]]) },
  2, 0, 0.5, 48 + 4, 552 - 4);   // the room's bottom wall (8,16)-(0,16) moves 6" down
// Partial shared wall: the neighbour's wall runs on past both ends, so it gets two corners there.
joinedWallMove('partial shared wall: neighbour gets a notch, total unchanged',
  { points: ring([[10, 5], [20, 5], [20, 15], [10, 15]]) },
  { points: ring([[0, 0], [10, 0], [10, 20], [0, 20]]) },
  3, -0.5, 0, 105, 195);         // B's left wall (10,15)-(10,5) moves 6" left into A
// The longer wall moved: the smaller neighbour's matching corners follow it.
joinedWallMove('longer wall moved: neighbour corners on it follow',
  { points: ring([[0, 0], [10, 0], [10, 20], [0, 20]]) },
  { points: ring([[10, 5], [20, 5], [20, 15], [10, 15]]) },
  1, 0.5, 0, 210, 95);
// A corner shared by two areas moves in both.
{
  const J = ctx.joined;
  const A = { points: ring([[0, 0], [10, 0], [10, 10], [0, 10]]) }, B = { points: ring([[10, 0], [20, 0], [20, 10], [10, 10]]) };
  const t = J.joinedMoveTargets(A, 'vertex', 2, [A, B]);
  J.moveVertexByVector(A, 2, 1, 0); J.moveJoinedTargets(t, 1, 0);
  check('shared corner moves in both areas', JSON.stringify(A.points[2]) === JSON.stringify(B.points[3]) && J.overlapArea(A.points, B.points) < 1e-9
    && Math.abs(polygonArea(A.points) + polygonArea(B.points) - 200) < 1e-9, JSON.stringify([A.points[2], B.points[3]]));
}

// Overlap warnings: a real double count is found; touching areas, open types and
// other floors are not.
{
  const sh = (type, pts, floor = 'basement') => ({ type, floor, building: 'Dwelling 1', points: ring(pts) });
  const base = sh('finished', [[0, 0], [30, 0], [30, 12], [40, 12], [40, 30], [0, 30]]);
  const over = sh('unfinished', [[30, 0], [40, 0], [40, 12.2], [30, 12.2]]);
  const touch = sh('unfinished', [[30, 0], [40, 0], [40, 12], [30, 12]]);
  const f = ctx.findOverlaps;
  const o = f([base, over]);
  check('overlap of 2 sf is found', o.length === 1 && Math.abs(o[0].area - 2) < 1e-6, JSON.stringify(o.map(x => x.area)));
  check('touching areas are not an overlap', f([base, touch]).length === 0, 'found one');
  check('a deck over an area is not flagged', f([base, { ...over, type: 'deck' }]).length === 0, 'found one');
  check('areas on different floors are not compared', f([base, { ...over, floor: 'main' }]).length === 0, 'found one');
}

// Settling an overlap: the chosen area keeps the strip, the other gives it up.
{
  const W = 7 + 2 / 12;   // a 7'2" x 2' strip
  const sh = (type, pts) => ({ type, floor: 'basement', building: 'Dwelling 1', points: ring(pts) });
  const make = () => [
    sh('finished', [[0, 0], [30, 0], [30, 12], [30 + W, 12], [30 + W, 0], [45, 0], [45, 30], [0, 30]]),
    sh('unfinished', [[30, 0], [30 + W, 0], [30 + W, 14], [30, 14]]),
  ];
  for (const [keep, name] of [[1, 'Mechanical'], [0, 'Basement']]) {
    const [base, mech] = make(), areas = [polygonArea(base.points), polygonArea(mech.points)];
    const o = ctx.findOverlaps([base, mech])[0];
    const lose = keep === 1 ? base : mech, kept = keep === 1 ? mech : base;
    const res = ctx.cutOverlapFrom(lose, o.rings);
    if (!res.error) lose.points = res.points;
    const after = ctx.findOverlaps([base, mech]);
    const dLose = (keep === 1 ? areas[0] : areas[1]) - polygonArea(lose.points);
    const dKept = polygonArea(kept.points) - (keep === 1 ? areas[1] : areas[0]);
    check(`add the 7'2" x 2' overlap to ${name}`, !res.error && !after.length && Math.abs(dLose - W * 2) < 1e-6 && Math.abs(dKept) < 1e-9
      && !outlineProblems(lose.points).length, res.error || `lost ${dLose}, kept changed ${dKept}, overlaps left ${after.length}`);
  }
  // A cut that would split the other area in two is refused.
  const long = sh('finished', [[0, 0], [10, 0], [10, 30], [0, 30]]), bar = sh('unfinished', [[-2, 10], [12, 10], [12, 12], [-2, 12]]);
  const o = ctx.findOverlaps([long, bar])[0];
  check('giving a strip that splits the other area is refused', !!ctx.cutOverlapFrom(long, o.rings).error, 'no error');
}

// Refusals: a cut that would leave a hole, an add that only touches at a corner.
check('cut in the middle of a room is refused', !!shapeWithPiece(basement(), ring([[5, 5], [10, 5], [10, 10], [5, 10]]), 'difference').error, 'no error');
check('add touching only at a corner is refused', !!shapeWithPiece(mech(), ring([[28, 12], [30, 12], [30, 14], [28, 14]]), 'union').error, 'no error');

// Typed lengths (parseSegment / parseLength): feet first, then inches.
{
  const p = vm.runInContext('({ parseSegment, parseLength })', ctx);
  const seg = t => { try { const s = p.parseSegment(t); return s; } catch (e) { return { error: e.message }; } };
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const wall = (t, len, dx, dy) => { const s = seg(t); check(`"${t}" is ${len} ft`, !s.error && near(s.length, len) && near(s.dx, dx) && near(s.dy, dy), JSON.stringify(s)); };
  const refused = (t, msg) => { const s = seg(t); check(`"${t}" is refused (${msg})`, !!s.error && s.error.includes(msg), JSON.stringify(s)); };
  wall('0 8 u', 8 / 12, 0, -8 / 12);
  wall('0 8u', 8 / 12, 0, -8 / 12);
  wall("0'8 u", 8 / 12, 0, -8 / 12);
  wall('8" u', 8 / 12, 0, -8 / 12);
  wall('10 6 r', 10.5, 10.5, 0);
  wall(`10' 6" r`, 10.5, 10.5, 0);
  wall(`10'6"r`, 10.5, 10.5, 0);
  wall('10 r', 10, 10, 0);
  const a = seg('10 6 r 45');
  check('"10 6 r 45" is 10\'6" at 45°', !a.error && near(a.length, 10.5) && a.angle === 45, JSON.stringify(a));
  refused('0 u', 'above zero');
  refused('0 0 u', 'above zero');
  refused('0 14 u', 'inches must be under 12');
  refused('10 14 r', 'inches must be under 12');
  wall("10'14 r", 10 + 14 / 12, 10 + 14 / 12, 0);   // with the mark, extra inches carry over as before
  check('parseLength "10 6" is 10.5 (was 10, the 6 dropped)', near(p.parseLength('10 6'), 10.5), p.parseLength('10 6'));
  check('parseLength "0 8" is 8"', near(p.parseLength('0 8'), 8 / 12), p.parseLength('0 8'));
  check('parseLength "10 45" is refused (was 10)', Number.isNaN(p.parseLength('10 45')), p.parseLength('10 45'));
  check('parseLength "12 ft" still 12', p.parseLength('12 ft') === 12, p.parseLength('12 ft'));
}

// --- Area label layout: typed breaks, word wrap, inside width ---
{
  const { labelParts, plainLabel, wrapLabelWords, insideSpan } = ctx;
  const m = s => s.length * 10;   // 10 px a character
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('label "|" breaks', same(labelParts('Covered entry | porch'), ['Covered entry', 'porch']), JSON.stringify(labelParts('Covered entry | porch')));
  check('label typed \\n breaks', same(labelParts('Covered\\nporch'), ['Covered', 'porch']), JSON.stringify(labelParts('Covered\\nporch')));
  check('plainLabel joins breaks', plainLabel('Covered|entry porch') === 'Covered entry porch', plainLabel('Covered|entry porch'));
  check('a label that fits stays one line', same(wrapLabelWords('Main Floor', 200, 3, m), ['Main Floor']), '');
  check('wraps on spaces only', same(wrapLabelWords('Covered entry porch', 80, 3, m), ['Covered', 'entry', 'porch']), JSON.stringify(wrapLabelWords('Covered entry porch', 80, 3, m)));
  check('two even lines', same(wrapLabelWords('Covered entry porch', 140, 3, m), ['Covered', 'entry porch']), JSON.stringify(wrapLabelWords('Covered entry porch', 140, 3, m)));
  check('never more than three lines', wrapLabelWords('a bb cc dd ee ff', 20, 3, m).length === 3, '');
  check('a long single word stays whole', same(wrapLabelWords('Conservatory', 30, 3, m), ['Conservatory']), '');
  const porch = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 10 }, { x: 0, y: 10 }, { x: 0, y: 0 }];
  check('inside width of a 4 x 10 porch', insideSpan(porch, { x: 2, y: 5 }, true) === 4 && insideSpan(porch, { x: 2, y: 5 }, false) === 10, '');
  check('no inside width outside the shape', insideSpan(porch, { x: 9, y: 5 }, true) === null, '');
  const L = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 30 }, { x: 0, y: 30 }, { x: 0, y: 0 }];
  check('inside width in the leg of an L', insideSpan(L, { x: 5, y: 20 }, true) === 10, insideSpan(L, { x: 5, y: 20 }, true));
}

// --- Merge straight walls: doubled corners and corners part-way along a straight wall ---
{
  const { mergeStraightWalls } = ctx;
  const near = (p, q) => Math.abs(p - q) < 1e-6;
  // A 20'5" bottom wall drawn as 13'3" + 0'0" + 7'2" on a 20'5" x 10' box.
  const a = 13.25, w = 20 + 5 / 12;
  const sh = { points: ring([[0, 0], [w, 0], [w, 10], [a, 10], [a, 10], [0, 10]]), segments: [] };
  const area = polygonArea(sh.points);
  const n = mergeStraightWalls(sh);
  check('merge removes the doubled and the mid-wall corner', n === 2 && sh.points.length === 5, `removed ${n}, ${sh.points.length} points`);
  check('merge keeps the area', near(polygonArea(sh.points), area), polygonArea(sh.points));
  check('merged outline is clean', outlineProblems(sh.points).length === 0, outlineProblems(sh.points).join());
  const box = { points: ring([[0, 0], [10, 0], [10, 10], [0, 10]]), segments: [] };
  check('nothing to merge on a plain box', mergeStraightWalls(box) === 0 && box.points.length === 5, box.points.length);
  const curved = { points: ring([[0, 0], [5, 0], [10, 0], [10, 10], [0, 10]]), arcs: { 0: 1 }, segments: [] };
  check('a corner on a curved wall is left', mergeStraightWalls(curved) === 0, curved.points.length);
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
