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
  ';this.api = { shapeWithPiece, snapPieceToShapes, polygonArea };', ctx);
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
const t = 1 / 3, X = -8 / 3, Y = 29 / 6;
addAndCut('corners in thirds of a foot', [[X, Y], [X, Y + 2], [X - 3, Y + 2], [X - 3, Y]], 6, {
  target: { points: ring([[X - 8, Y - 10], [X, Y - 10], [X, Y], [X - 8, Y]]) },
  container: { points: ring([[-20, -10], [X - 8, -10], [X - 8, Y], [X, Y], [X, Y - 10], [10, Y - 10], [10, 20 + t], [-20, 20 + t]]) },
});

// Refusals: a cut that would leave a hole, an add that only touches at a corner.
check('cut in the middle of a room is refused', !!shapeWithPiece(basement(), ring([[5, 5], [10, 5], [10, 10], [5, 10]]), 'difference').error, 'no error');
check('add touching only at a corner is refused', !!shapeWithPiece(mech(), ring([[28, 12], [30, 12], [30, 14], [28, 14]]), 'union').error, 'no error');

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
