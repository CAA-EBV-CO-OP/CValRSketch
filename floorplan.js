// CValRSketch: floor plan detail (interior walls, doors, windows, room names, stairs).
// Copyright (C) 2026 CAA-EBV-CO-OP and the CValRSketch contributors.
// SPDX-License-Identifier: AGPL-3.0-or-later
// See the LICENSE and NOTICE files.
//
// Pure logic, like core.js: no DOM, no global state. Loaded by a plain
// <script src="floorplan.js"> tag, so it works from disk and in a saved app copy.
//
// An area may carry `shape.detail`:
//   { lines:  [{ a, b, kind, hinge?, side?, style? }],   kind: wall | door | entrance | window | opening
//     rooms:  [{ x, y, name }],
//     stairs: { pieces: [{ outline: [pt], treads: [[pt, pt]] }], paths: [{ points: [pt], label }] },
//     fixtures: [{ kind, outline: [pt, pt, pt, pt] }],   cabinets, appliances, bath fixtures, fireplace (optional)
//     ref:    [pt],
//     ext, int: thickness of the outside and the interior walls, feet (optional) }
// A fixture's outline starts with its back edge (the one against a wall).
// Every point is in world feet, like shape.points. The detail is drawing only:
// nothing here is read by shapeArea() or the totals, so an area figure is the
// same with the detail on, off or deleted.
//
// A detail with no `ref` is the earlier fork's format (points measured from the
// area's first corner); fpFollow() converts it the first time it sees it.
//
// `ref` is a copy of the area's corners as they were when the detail was last
// placed. fpFollow() compares it with the corners now: if the whole area has
// been slid (every corner moved by the same amount) the detail slides with
// it; if the area was reshaped the detail stays where the house is. That way
// no move, drag, fence or add-file code has to know the detail exists.

const FP_LINE_KINDS = ['wall', 'door', 'entrance', 'window', 'opening'];
const FP_DOOR_STYLES = ['swing', 'double', 'sliding', 'doubleSliding', 'pocket', 'bifold', 'overhead', 'opening'];
const FP_FIXTURE_KINDS = ['cabinet', 'upper', 'fridge', 'range', 'dishwasher', 'sink', 'laundry', 'toilet', 'tub', 'fireplace', 'woodstove'];
const FP_MOVE_TOL = 1e-3;   // feet; corners are saved to 4 decimals

function fpIsPoint(p) {
  return !!p && typeof p === 'object' && typeof p.x === 'number' && typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y);
}

// Detail as read from a scan (lidar-import.mjs, one floor) -> shape.detail.
// `toWorld` maps the importer's plan point to where the area was put;
// `corners` are the new area's points.
function fpDetailFromScan(src, toWorld, corners, ext, int) {
  const pt = p => { const q = toWorld(p); return { x: +q.x.toFixed(4), y: +q.y.toFixed(4) }; };
  const st = (src && src.stairs) || {};
  return fpCleanDetail({
    lines: ((src && src.lines) || []).map(l => ({
      a: pt(l.a), b: pt(l.b), kind: l.kind,
      ...(l.hinge ? { hinge: l.hinge, side: l.side < 0 ? -1 : 1, style: l.style || 'swing' } : {}),
    })),
    rooms: ((src && src.rooms) || []).map(r => ({ ...pt(r), name: r.name })),
    stairs: {
      pieces: (st.pieces || []).map(p => ({ outline: p.outline.map(pt), treads: (p.treads || []).map(t => [pt(t[0]), pt(t[1])]) })),
      paths: (st.paths || []).map(p => ({ points: p.points.map(pt), label: p.label })),
    },
    ref: corners.map(p => ({ x: p.x, y: p.y })),
    ext, int,
  });
}

// A detail object with everything that is not what its field is for left out,
// or undefined when nothing drawable is left. Used on every file as it is
// opened, so the drawing code can trust what it is handed.
function fpCleanDetail(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return undefined;
  const list = v => Array.isArray(v) ? v : [];
  const text = v => typeof v === 'string' ? v.slice(0, 80) : '';
  const lines = list(d.lines).filter(l => l && fpIsPoint(l.a) && fpIsPoint(l.b)).map(l => {
    const out = { a: { x: l.a.x, y: l.a.y }, b: { x: l.b.x, y: l.b.y }, kind: FP_LINE_KINDS.includes(l.kind) ? l.kind : 'wall' };
    if (l.hinge === 'a' || l.hinge === 'b') {
      out.hinge = l.hinge;
      out.side = l.side < 0 ? -1 : 1;
      out.style = FP_DOOR_STYLES.includes(l.style) ? l.style : 'swing';
    }
    return out;
  });
  const rooms = list(d.rooms).filter(r => fpIsPoint(r) && text(r.name).trim()).map(r => ({ x: r.x, y: r.y, name: text(r.name) }));
  const st = d.stairs && typeof d.stairs === 'object' ? d.stairs : {};
  const pieces = list(st.pieces).filter(p => p && list(p.outline).length >= 3 && p.outline.every(fpIsPoint)).map(p => ({
    outline: p.outline.map(q => ({ x: q.x, y: q.y })),
    treads: list(p.treads).filter(t => Array.isArray(t) && fpIsPoint(t[0]) && fpIsPoint(t[1])).map(t => [{ x: t[0].x, y: t[0].y }, { x: t[1].x, y: t[1].y }]),
  }));
  const paths = list(st.paths).filter(p => p && list(p.points).length >= 2 && p.points.every(fpIsPoint)).map(p => ({
    points: p.points.map(q => ({ x: q.x, y: q.y })), label: text(p.label),
  }));
  const fixtures = list(d.fixtures).filter(f => f && FP_FIXTURE_KINDS.includes(f.kind) && list(f.outline).length === 4 && f.outline.every(fpIsPoint))
    .map(f => ({ kind: f.kind, outline: f.outline.map(q => ({ x: q.x, y: q.y })) }));
  // `walls`: an area with nothing inside it that is still drawn with walls at their thickness.
  if (!lines.length && !rooms.length && !pieces.length && !paths.length && !fixtures.length && d.walls !== true) return undefined;
  const out = { lines, rooms, stairs: { pieces, paths } };
  if (d.walls === true) out.walls = true;
  if (fixtures.length) out.fixtures = fixtures;
  if (list(d.ref).length && d.ref.every(fpIsPoint)) out.ref = d.ref.map(q => ({ x: q.x, y: q.y }));
  ['ext', 'int'].forEach(k => { if (typeof d[k] === 'number' && d[k] > 0 && d[k] <= 3) out[k] = d[k]; });
  return out;
}

function fpEachPoint(d, fn) {
  (d.lines || []).forEach(l => { fn(l.a); fn(l.b); });
  (d.rooms || []).forEach(fn);
  const st = d.stairs || {};
  (st.pieces || []).forEach(p => { p.outline.forEach(fn); p.treads.forEach(t => { fn(t[0]); fn(t[1]); }); });
  (st.paths || []).forEach(p => p.points.forEach(fn));
  (d.fixtures || []).forEach(f => f.outline.forEach(fn));
}

function fpTranslate(d, dx, dy) {
  fpEachPoint(d, p => { p.x += dx; p.y += dy; });
}

// For code that turns an area (a rotate): call this after shape.points has been
// turned, with the same point map, so the detail turns with it. fpFollow() only
// recognises a slide; a turn it would take for a reshape and leave the detail
// behind. A turn keeps left and right, so door swings need no change; a mirror
// (flip) would, and must also negate each door's `side`.
function fpTransform(shape, pt) {
  const d = shape && shape.detail;
  if (!d) return;
  fpEachPoint(d, p => { const q = pt(p); p.x = q.x; p.y = q.y; });
  d.ref = shape.points.map(p => ({ x: p.x, y: p.y }));
}

// Keeps an area's detail with the area. Returns 'moved' when the detail was
// slid along with it, 'kept' when the area changed shape and the detail was
// left in place, and null when nothing changed (or there is no detail).
function fpFollow(shape) {
  const d = shape && shape.detail;
  if (!d || !Array.isArray(shape.points) || !shape.points.length) return null;
  const pts = shape.points, ref = d.ref;
  // A sketch saved by the earlier scan build (the 0.45 fork) kept the detail measured
  // from the area's first corner and had no `ref`. Read as world feet it would sit
  // off by that corner's position, so it is moved there once.
  if (!Array.isArray(ref) || !ref.length) {
    fpTranslate(d, pts[0].x, pts[0].y);
    d.ref = pts.map(p => ({ x: p.x, y: p.y }));
    return 'moved';
  }
  let result = 'kept';
  if (ref.length === pts.length) {
    const dx = pts[0].x - ref[0].x, dy = pts[0].y - ref[0].y;
    const slid = pts.every((p, i) => Math.abs(p.x - ref[i].x - dx) < FP_MOVE_TOL && Math.abs(p.y - ref[i].y - dy) < FP_MOVE_TOL);
    if (slid) {
      if (Math.abs(dx) < FP_MOVE_TOL && Math.abs(dy) < FP_MOVE_TOL) return null;
      fpTranslate(d, dx, dy);
      result = 'moved';
    }
  }
  d.ref = pts.map(p => ({ x: p.x, y: p.y }));
  return result;
}

function fpInside(p, poly) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}
const fpMid = pts => ({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length });

// An area cut in two: each line, room name and stair goes with the piece its
// middle lies in (anything on neither side stays with A). -> { a, b }, either
// undefined when that piece gets nothing.
function fpSplitDetail(d, ptsA, ptsB) {
  const copy = JSON.parse(JSON.stringify(d));
  const st = copy.stairs || {};
  const inB = p => !fpInside(p, ptsA) && fpInside(p, ptsB);
  const part = toB => fpCleanDetail({
    lines: (copy.lines || []).filter(l => inB(fpMid([l.a, l.b])) === toB),
    rooms: (copy.rooms || []).filter(r => inB(r) === toB),
    stairs: { pieces: (st.pieces || []).filter(p => inB(fpMid(p.outline)) === toB), paths: (st.paths || []).filter(p => inB(fpMid(p.points)) === toB) },
    fixtures: (copy.fixtures || []).filter(f => inB(fpMid(f.outline)) === toB),
    ref: toB ? ptsB : ptsA, ext: copy.ext, int: copy.int,
  });
  return { a: part(false), b: part(true) };
}

// Two areas made one: the detail of both, placed against the merged corners.
function fpMergeDetail(d1, d2, corners) {
  const parts = [d1, d2].filter(Boolean).map(d => JSON.parse(JSON.stringify(d)));
  if (!parts.length) return undefined;
  return fpCleanDetail({
    lines: parts.flatMap(d => d.lines || []),
    rooms: parts.flatMap(d => d.rooms || []),
    stairs: { pieces: parts.flatMap(d => (d.stairs || {}).pieces || []), paths: parts.flatMap(d => (d.stairs || {}).paths || []) },
    fixtures: parts.flatMap(d => d.fixtures || []),
    ref: corners, ext: parts[0].ext, int: parts[0].int,
  });
}

// Every point the detail draws at, for fitting a view or a crop around it.
function fpExtentPoints(d) {
  const out = [];
  if (d) fpEachPoint(d, p => out.push(p));
  return out;
}

// ---- Fixtures from the phone's room capture ----
// CValRScan saves Apple RoomPlan's own record of a scan beside the plan
// (.capturedstructure.json). It lists the things RoomPlan recognised, each a box
// with a position, a turn and a size in metres; x and z there are the plan's x
// and y. Kitchen and bath fixtures, cabinets and fireplaces are read; furniture
// is left out. -> { stories: { [n]: { walls: [{ a, b }], fixtures: [{ kind, outline }] } } }
// in feet, still in the capture's own position, or null if this is not a capture.
const FP_FT_PER_M = 3.28084;
const FP_CAPTURE_KINDS = { refrigerator: 'fridge', stove: 'range', oven: 'range', dishwasher: 'dishwasher', sink: 'sink',
  washerDryer: 'laundry', toilet: 'toilet', bathtub: 'tub', fireplace: 'fireplace' };
const FP_UPPER_M = 0.9;      // a cabinet whose underside is this far off the floor is a wall cabinet
function fpReadCapture(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.objects) || !Array.isArray(c.walls)) return null;
  const box = o => o && Array.isArray(o.transform) && o.transform.length === 16 && o.transform.every(v => typeof v === 'number' && isFinite(v)) &&
    Array.isArray(o.dimensions) && o.dimensions.length >= 3 && o.dimensions.every(v => typeof v === 'number' && isFinite(v));
  const category = o => typeof o.category === 'string' ? o.category : (o.category && typeof o.category === 'object' ? Object.keys(o.category)[0] : '');
  const stories = {};
  const at = n => stories[n] || (stories[n] = { walls: [], fixtures: [], floor: Infinity });
  for (const w of c.walls.filter(box)) {
    const t = w.transform, h = w.dimensions[0] / 2, s = at(w.story || 0);
    s.walls.push({ a: { x: (t[12] - t[0] * h) * FP_FT_PER_M, y: (t[14] - t[2] * h) * FP_FT_PER_M }, b: { x: (t[12] + t[0] * h) * FP_FT_PER_M, y: (t[14] + t[2] * h) * FP_FT_PER_M } });
    s.floor = Math.min(s.floor, t[13] - w.dimensions[1] / 2);
  }
  for (const o of c.objects.filter(box)) {
    const cat = category(o), t = o.transform, [w, h, dp] = o.dimensions, s = at(o.story || 0);
    let kind = FP_CAPTURE_KINDS[cat];
    if (cat === 'storage' && o.attributes && o.attributes.StorageType === 'cabinet') kind = isFinite(s.floor) && t[13] - h / 2 - s.floor > FP_UPPER_M ? 'upper' : 'cabinet';
    if (!kind || w < 0.15 || dp < 0.15) continue;
    const pt = (i, j) => ({ x: (t[12] + t[0] * i * w / 2 + t[8] * j * dp / 2) * FP_FT_PER_M, y: (t[14] + t[2] * i * w / 2 + t[10] * j * dp / 2) * FP_FT_PER_M });
    s.fixtures.push({ kind, outline: [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)] });
  }
  // RoomPlan lists a range twice (stove and oven): one is enough.
  for (const s of Object.values(stories)) {
    s.fixtures = s.fixtures.filter((f, i, all) => f.kind !== 'range' ||
      !all.some((g, j) => j < i && g.kind === 'range' && Math.hypot(fpMid(g.outline).x - fpMid(f.outline).x, fpMid(g.outline).y - fpMid(f.outline).y) < 1));
    delete s.floor;
  }
  return { stories };
}

function fpSegDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

// Where a capture sits on an area: the turn and slide that lay the capture's
// walls on the walls the area's detail already has (both came from the same
// scan). It works from the walls alone, so it still finds its place after the
// area was moved or turned, or a few walls were edited. -> { pt, matched, of }
// or null when the walls do not fit.
const FP_FIT_TOL = 0.35;     // feet between a capture wall end and a detail wall end that are the same end
function fpFitCapture(detailWalls, captureWalls) {
  const len = w => Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
  const ends = detailWalls.flatMap(w => [w.a, w.b]), from = captureWalls.flatMap(w => [w.a, w.b]);
  if (ends.length < 4 || from.length < 4) return null;
  const make = (cs, sn, tx, ty) => p => ({ x: cs * p.x - sn * p.y + tx, y: sn * p.x + cs * p.y + ty });
  const pairs = pt => from.map(p => { const q = pt(p); let best = null, bd = FP_FIT_TOL; for (const e of ends) { const d = Math.hypot(e.x - q.x, e.y - q.y); if (d < bd) { bd = d; best = e; } } return best && [p, best]; }).filter(Boolean);
  let top = null;
  for (const cw of [...captureWalls].sort((p, q) => len(q) - len(p)).slice(0, 6)) {
    for (const dw of detailWalls) {
      if (Math.abs(len(dw) - len(cw)) > 0.2) continue;
      for (const [da, db] of [[dw.a, dw.b], [dw.b, dw.a]]) {
        const th = Math.atan2(db.y - da.y, db.x - da.x) - Math.atan2(cw.b.y - cw.a.y, cw.b.x - cw.a.x), cs = Math.cos(th), sn = Math.sin(th);
        const pt = make(cs, sn, da.x - (cs * cw.a.x - sn * cw.a.y), da.y - (sn * cw.a.x + cs * cw.a.y));
        const got = pairs(pt);
        if (!top || got.length > top.got.length) top = { got };
      }
    }
  }
  if (!top || top.got.length < Math.max(4, from.length * 0.25)) return null;
  // Least squares over every end that matched, so one wall's error is not the whole fit's.
  const n = top.got.length, mean = k => ({ x: top.got.reduce((s, g) => s + g[k].x, 0) / n, y: top.got.reduce((s, g) => s + g[k].y, 0) / n });
  const m0 = mean(0), m1 = mean(1);
  let dot = 0, cross = 0;
  for (const [p, q] of top.got) { const ax = p.x - m0.x, ay = p.y - m0.y, bx = q.x - m1.x, by = q.y - m1.y; dot += ax * bx + ay * by; cross += ax * by - ay * bx; }
  const th = Math.atan2(cross, dot), cs = Math.cos(th), sn = Math.sin(th);
  return { pt: make(cs, sn, m1.x - (cs * m0.x - sn * m0.y), m1.y - (sn * m0.x + cs * m0.y)), matched: n, of: from.length };
}

// Puts a capture's fixtures on an area that has scanned detail, replacing any it
// had. -> { count, kinds: { [kind]: n }, matched, of } or null when the capture
// does not belong to this area (its walls do not fit). Drawing only, like the
// rest of the detail.
function fpPlaceFixtures(shape, capture) {
  const d = shape && shape.detail;
  if (!d || !capture || !capture.stories) return null;
  const walls = (d.lines || []).filter(l => l.kind === 'wall');
  let best = null;
  for (const s of Object.values(capture.stories)) {
    const fit = fpFitCapture(walls, s.walls);
    if (fit && (!best || fit.matched > best.fit.matched)) best = { fit, s };
  }
  if (!best) return null;
  const near = [...(d.lines || []).map(l => [l.a, l.b]), ...shape.points.map((p, i) => [p, shape.points[(i + 1) % shape.points.length]])];
  const xs = near.flatMap(s => [s[0].x, s[1].x]), ys = near.flatMap(s => [s[0].y, s[1].y]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const fixtures = [], kinds = {};
  for (const f of best.s.fixtures) {
    let o = f.outline.map(p => { const q = best.fit.pt(p); return { x: +q.x.toFixed(4), y: +q.y.toFixed(4) }; });
    const c = fpMid(o);
    if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1) continue;
    // Back edge first: the edge nearest a wall.
    const gap = i => { const m = fpMid([o[i], o[(i + 1) % 4]]); return Math.min(...near.map(s => fpSegDist(m, s[0], s[1]))); };
    const back = [0, 1, 2, 3].reduce((b, i) => gap(i) < gap(b) - 1e-6 ? i : b, 0);
    o = [0, 1, 2, 3].map(i => o[(back + i) % 4]);
    fixtures.push({ kind: f.kind, outline: o });
    kinds[f.kind] = (kinds[f.kind] || 0) + 1;
  }
  if (fixtures.length) d.fixtures = fixtures; else delete d.fixtures;
  return { count: fixtures.length, kinds, matched: best.fit.matched, of: best.fit.of };
}

// ---- Changing the detail by hand (Plan mode) ----
const fpR4 = v => +v.toFixed(4);
function fpPolyArea(o) { let s = 0; for (let i = 0; i < o.length; i++) { const q = o[(i + 1) % o.length]; s += o[i].x * q.y - q.x * o[i].y; } return Math.abs(s) / 2; }

// What is under a point: a door, window or opening before the wall it sits in,
// then the smallest fixture, then a stair. -> { type: 'line' | 'fixture' | 'stair', i } or null.
function fpHit(d, p, tol) {
  let best = null, bd = Infinity;
  (d.lines || []).forEach((l, i) => {
    let dist = fpSegDist(p, l.a, l.b);
    // A door is clicked on its leaf or arc as often as on the gap in the wall.
    if (dist > tol && l.hinge && (l.kind === 'door' || l.kind === 'entrance')) {
      const L = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) || 1, s = l.side < 0 ? -1 : 1;
      const n = { x: -(l.b.y - l.a.y) / L * s * L, y: (l.b.x - l.a.x) / L * s * L };
      if (fpInside(p, [l.a, l.b, { x: l.b.x + n.x, y: l.b.y + n.y }, { x: l.a.x + n.x, y: l.a.y + n.y }])) dist = tol;
    }
    if (dist <= tol) { const score = dist + (l.kind === 'wall' ? tol : 0); if (score < bd) { bd = score; best = i; } }
  });
  if (best !== null) return { type: 'line', i: best };
  // A room name: about the box its text takes up, which grows with the tolerance (a screen distance).
  (d.rooms || []).forEach((r, i) => { const dx = Math.abs(p.x - r.x), dy = Math.abs(p.y - r.y); if (dx <= tol * Math.max(2, r.name.length * 0.45) && dy <= tol * 1.6 && dx + dy < bd) { bd = dx + dy; best = i; } });
  if (best !== null) return { type: 'room', i: best };
  bd = Infinity;
  (d.fixtures || []).forEach((f, i) => { if (fpInside(p, f.outline)) { const a = fpPolyArea(f.outline); if (a < bd) { bd = a; best = i; } } });
  if (best !== null) return { type: 'fixture', i: best };
  const pieces = (d.stairs || {}).pieces || [];
  for (let i = 0; i < pieces.length; i++) if (fpInside(p, pieces[i].outline)) return { type: 'stair', i };
  return null;
}

// The walking lines that belong to a stair piece: those whose middle is on it.
function fpStairPaths(d, i) {
  const st = d.stairs || {}, piece = (st.pieces || [])[i];
  if (!piece) return [];
  const xs = piece.outline.map(p => p.x), ys = piece.outline.map(p => p.y);
  return (st.paths || []).filter(p => { const m = fpMid(p.points); return m.x > Math.min(...xs) - 0.5 && m.x < Math.max(...xs) + 0.5 && m.y > Math.min(...ys) - 0.5 && m.y < Math.max(...ys) + 0.5; });
}
// A quarter turn of one stair about its own middle (dir +1 clockwise on screen, -1 the other way).
function fpTurnStair(d, i, dir) {
  const piece = ((d.stairs || {}).pieces || [])[i];
  if (!piece) return false;
  const paths = fpStairPaths(d, i);
  const xs = piece.outline.map(p => p.x), ys = piece.outline.map(p => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, k = dir < 0 ? -1 : 1;
  const turn = p => { const x = p.x - cx, y = p.y - cy; p.x = fpR4(cx - k * y); p.y = fpR4(cy + k * x); };
  piece.outline.forEach(turn);
  piece.treads.forEach(t => { turn(t[0]); turn(t[1]); });
  paths.forEach(p => p.points.forEach(turn));
  return true;
}
// The same stair walked the other way: the arrow at the other end. The label (UP or DN) stays as it is.
function fpReverseStair(d, i) { const paths = fpStairPaths(d, i); paths.forEach(p => p.points.reverse()); return paths.length > 0; }
function fpRelabelStair(d, i) { const paths = fpStairPaths(d, i); paths.forEach(p => { p.label = /^dn|down/i.test(p.label || '') ? 'UP' : 'DN'; }); return paths.length > 0; }

// The plan's main direction: the way its longest wall runs.
function fpAxis(d) {
  let best = 0, len = 0;
  (d.lines || []).forEach(l => { if (l.kind !== 'wall') return; const L = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y); if (L > len) { len = L; best = Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x); } });
  return best;
}
// Where a click should land when drawing on the plan: on a wall end if one is
// near; else, with a first point given, square to the plan, and stopped on a wall
// it nearly reaches; else on the nearest wall. -> { p, kind: 'end' | 'wall' | 'square' | 'free' }
function fpSnap(d, corners, p, tol, from) {
  const segs = [...(d.lines || []).map(l => [l.a, l.b]), ...corners.map((c, i) => [c, corners[(i + 1) % corners.length]])];
  let e = null, ed = tol;
  for (const s of segs) for (const q of s) { const dd = Math.hypot(q.x - p.x, q.y - p.y); if (dd < ed) { ed = dd; e = q; } }
  if (e) return { p: { x: e.x, y: e.y }, kind: 'end' };
  let q = { x: p.x, y: p.y }, kind = 'free', dir = null;
  if (from && Math.hypot(p.x - from.x, p.y - from.y) > 1e-6) {
    const ax = fpAxis(d), ang = Math.atan2(p.y - from.y, p.x - from.x), a2 = ax + Math.round((ang - ax) / (Math.PI / 2)) * Math.PI / 2;
    let off = Math.abs(ang - a2) % (2 * Math.PI); if (off > Math.PI) off = 2 * Math.PI - off;
    if (off < 12 * Math.PI / 180) {
      dir = { x: Math.cos(a2), y: Math.sin(a2) };
      const t = (p.x - from.x) * dir.x + (p.y - from.y) * dir.y;
      q = { x: from.x + dir.x * t, y: from.y + dir.y * t }; kind = 'square';
    }
  }
  let near = null, nd = tol;
  for (const s of segs) { const dd = fpSegDist(q, s[0], s[1]); if (dd < nd) { nd = dd; near = s; } }
  if (near) {
    const sx = near[1].x - near[0].x, sy = near[1].y - near[0].y, L2 = sx * sx + sy * sy;
    if (dir && L2) {
      const den = dir.x * sy - dir.y * sx;
      // A wall running nearly the same way is one being drawn along, not one to stop on.
      if (Math.abs(den) > 0.17 * Math.sqrt(L2)) {
        const t = ((near[0].x - from.x) * sy - (near[0].y - from.y) * sx) / den, x = { x: from.x + dir.x * t, y: from.y + dir.y * t };
        if (t > 0 && fpSegDist(x, near[0], near[1]) < 0.05) return { p: { x: fpR4(x.x), y: fpR4(x.y) }, kind: 'wall' };
      }
    } else if (L2) {
      const t = Math.max(0, Math.min(1, ((q.x - near[0].x) * sx + (q.y - near[0].y) * sy) / L2));
      return { p: { x: fpR4(near[0].x + sx * t), y: fpR4(near[0].y + sy * t) }, kind: 'wall' };
    }
  }
  return { p: { x: fpR4(q.x), y: fpR4(q.y) }, kind };
}
// A new wall, opening, window or door between two points. -> its index, or -1 if too short.
function fpAddLine(d, a, b, kind) {
  if (Math.hypot(b.x - a.x, b.y - a.y) < 0.25) return -1;
  const l = { a: { x: fpR4(a.x), y: fpR4(a.y) }, b: { x: fpR4(b.x), y: fpR4(b.y) }, kind: FP_LINE_KINDS.includes(kind) ? kind : 'wall' };
  if (l.kind === 'door' || l.kind === 'entrance') { l.hinge = 'a'; l.side = 1; l.style = 'swing'; }
  if (!Array.isArray(d.lines)) d.lines = [];
  d.lines.push(l);
  return d.lines.length - 1;
}
// One end of a line ('a' or 'b') run on to the next wall or outside wall in its path. -> true if it moved.
function fpExtendLine(d, corners, i, end) {
  const l = (d.lines || [])[i];
  if (!l) return false;
  const p = end === 'a' ? l.a : l.b, o = end === 'a' ? l.b : l.a, L = Math.hypot(p.x - o.x, p.y - o.y);
  if (!L) return false;
  const ux = (p.x - o.x) / L, uy = (p.y - o.y) / L;
  const segs = [...d.lines.filter((m, j) => j !== i && m.kind === 'wall').map(m => [m.a, m.b]), ...corners.map((c, k) => [c, corners[(k + 1) % corners.length]])];
  let best = Infinity;
  for (const [a, b] of segs) {
    const sx = b.x - a.x, sy = b.y - a.y, den = ux * sy - uy * sx;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a.x - p.x) * sy - (a.y - p.y) * sx) / den, u = ((a.x - p.x) * uy - (a.y - p.y) * ux) / den;
    if (t > 0.05 && t < best && u > -0.02 && u < 1.02) best = t;
  }
  if (!isFinite(best) || best > 60) return false;
  p.x = fpR4(p.x + ux * best); p.y = fpR4(p.y + uy * best);
  return true;
}
// A line set to a length, moving the given end and leaving the other where it is.
function fpSetLineLength(d, i, end, len) {
  const l = (d.lines || [])[i];
  if (!l || !(len >= 0.25) || len > 500) return false;
  const p = end === 'a' ? l.a : l.b, o = end === 'a' ? l.b : l.a, L = Math.hypot(p.x - o.x, p.y - o.y);
  if (!L) return false;
  p.x = fpR4(o.x + (p.x - o.x) / L * len); p.y = fpR4(o.y + (p.y - o.y) / L * len);
  return true;
}
// Takes out what fpHit() found. A stair goes with its walking lines.
// Give an area with no detail its walls at thickness, and hand it the doors,
// windows and wall lines a neighbour's scan recorded on it: a scan of the house
// that also walked the mudroom keeps the mudroom's outside door in the house's detail.
// `donors` are the other areas on the floor. Changes target and donors in place.
function fpWallsFor(target, donors) {
  if (target.detail) return false;
  const pts = target.points, lines = [];
  const near = p => { let m = Infinity; for (let i = 0; i < pts.length; i++) m = Math.min(m, fpSegDist(p, pts[i], pts[(i + 1) % pts.length])); return m; };
  for (const o of donors || []) {
    if (!o.detail || !o.detail.lines) continue;
    o.detail.lines = o.detail.lines.filter(l => {
      const mid = { x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2 };
      const mine = !fpInside(mid, o.points) && (fpInside(mid, pts) || near(mid) <= 1) && near(l.a) <= FP_SAME_WALL && near(l.b) <= FP_SAME_WALL;
      if (mine) lines.push(l);
      return !mine;
    });
  }
  target.detail = { lines, rooms: [], stairs: { pieces: [], paths: [] }, walls: true, ref: pts.map(p => ({ x: p.x, y: p.y })) };
  return true;
}

// A fixture is four corners, edge 0 -> 1 its back: width along the back, depth out from it.
function fpFixtureSize(f) {
  const o = f.outline;
  return { w: Math.hypot(o[1].x - o[0].x, o[1].y - o[0].y), depth: Math.hypot(o[2].x - o[1].x, o[2].y - o[1].y) };
}
function fpMoveFixture(d, i, dx, dy) {
  const f = (d.fixtures || [])[i];
  if (!f || !(Math.hypot(dx, dy) > 1e-6)) return false;
  f.outline = f.outline.map(p => ({ x: fpR4(p.x + dx), y: fpR4(p.y + dy) }));
  return true;
}
// A quarter turn about its own middle (dir +1 clockwise on screen, y down). The
// corners keep their order, so the back edge turns with it.
function fpTurnFixture(d, i, dir) {
  const f = (d.fixtures || [])[i];
  if (!f) return false;
  const c = { x: f.outline.reduce((s, p) => s + p.x, 0) / 4, y: f.outline.reduce((s, p) => s + p.y, 0) / 4 }, k = dir < 0 ? -1 : 1;
  f.outline = f.outline.map(p => ({ x: fpR4(c.x - k * (p.y - c.y)), y: fpR4(c.y + k * (p.x - c.x)) }));
  return true;
}
// Which way edge k (corner k to k + 1) faces: unit vector away from the opposite edge.
function fpFixtureOut(f, k) {
  const o = f.outline, m = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const here = m(o[k], o[(k + 1) % 4]), there = m(o[(k + 2) % 4], o[(k + 3) % 4]);
  const L = Math.hypot(here.x - there.x, here.y - there.y);
  return L > 1e-6 ? { x: (here.x - there.x) / L, y: (here.y - there.y) / L, across: L, mid: here } : null;
}
// Push edge k out by `by` feet (in, when negative). The opposite edge stays.
function fpResizeFixture(d, i, k, by) {
  const f = (d.fixtures || [])[i], n = f && fpFixtureOut(f, k);
  if (!n || !(Math.abs(by) > 1e-6) || n.across + by < 0.25) return false;
  const a = k, b = (k + 1) % 4;
  f.outline = f.outline.map((p, j) => j === a || j === b ? { x: fpR4(p.x + n.x * by), y: fpR4(p.y + n.y * by) } : { x: p.x, y: p.y });
  return true;
}
// What a press at p on fixture i takes hold of: an edge (its middle within tol), the body, or nothing.
function fpFixtureGrip(d, i, p, tol) {
  const f = (d.fixtures || [])[i];
  if (!f) return null;
  let best = null, bd = tol;
  for (let k = 0; k < 4; k++) { const n = fpFixtureOut(f, k); if (!n) continue; const dist = Math.hypot(p.x - n.mid.x, p.y - n.mid.y); if (dist <= bd) { bd = dist; best = k; } }
  if (best !== null) return { edge: best };
  return fpInside(p, f.outline) ? { edge: null } : null;
}

function fpAddRoom(d, p, name) {
  const text = String(name || '').trim().slice(0, 80);
  if (!text) return -1;
  d.rooms = d.rooms || [];
  d.rooms.push({ x: fpR4(p.x), y: fpR4(p.y), name: text });
  return d.rooms.length - 1;
}
function fpRenameRoom(d, i, name) {
  const r = (d.rooms || [])[i], text = String(name || '').trim().slice(0, 80);
  if (!r || !text || text === r.name) return false;
  r.name = text;
  return true;
}
function fpMoveRoom(d, i, dx, dy) {
  const r = (d.rooms || [])[i];
  if (!r || !(Math.hypot(dx, dy) > 1e-6)) return false;
  r.x = fpR4(r.x + dx); r.y = fpR4(r.y + dy);
  return true;
}
function fpRemove(d, hit) {
  if (!hit) return false;
  if (hit.type === 'room' && d.rooms && d.rooms[hit.i]) { d.rooms.splice(hit.i, 1); return true; }
  if (hit.type === 'line' && d.lines && d.lines[hit.i]) { d.lines.splice(hit.i, 1); return true; }
  if (hit.type === 'fixture' && d.fixtures && d.fixtures[hit.i]) { d.fixtures.splice(hit.i, 1); if (!d.fixtures.length) delete d.fixtures; return true; }
  if (hit.type === 'stair' && d.stairs && d.stairs.pieces && d.stairs.pieces[hit.i]) {
    const gone = fpStairPaths(d, hit.i);
    d.stairs.paths = (d.stairs.paths || []).filter(p => !gone.includes(p));
    d.stairs.pieces.splice(hit.i, 1);
    return true;
  }
  return false;
}

// A door's plan symbol as SVG path data, from the two jambs `a` and `b`
// already in screen pixels. side +1 is the (-dy, dx) side of a -> b.
//   swing: the open leaf at the hinge and the quarter circle its edge sweeps
//   double: a leaf at each jamb, meeting in the middle
//   sliding / doubleSliding: overlapping panels
//   pocket: the leaf dashed inside the wall beyond the hinge end
//   bifold: leaves folded out from each jamb
//   overhead: a garage door, dashed just inside the opening
// -> { d, dash } (dash is a stroke-dasharray or null).
function fpDoorSymbol(l, a, b) {
  const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
  const side = l.side < 0 ? -1 : 1;
  const nx = -uy * side, ny = ux * side;
  const P = (t, o) => `${+(a.x + ux * t + nx * o).toFixed(2)} ${+(a.y + uy * t + ny * o).toFixed(2)}`;
  const f = v => +v.toFixed(2);
  let d = '', dash = null;
  if (l.style === 'opening') {
    d = '';
  } else if (l.style === 'pocket') {
    d = l.hinge === 'b' ? `M${P(L * 0.15, 2)} L${P(L * 2, 2)}` : `M${P(-L, 2)} L${P(L * 0.85, 2)}`; dash = '4,3';
  } else if (l.style === 'bifold') {
    const k = L * 0.18;
    d = `M${P(0, 0)} L${P(L * 0.125, k)} L${P(L * 0.25, 0)} M${P(L, 0)} L${P(L * 0.875, k)} L${P(L * 0.75, 0)}`;
  } else if (l.style === 'double') {
    const m = L / 2;
    const leafA = { x: a.x + nx * m, y: a.y + ny * m }, leafB = { x: b.x + nx * m, y: b.y + ny * m };
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const sA = ((mid.x - a.x) * ny - (mid.y - a.y) * nx) > 0 ? 1 : 0, sB = ((mid.x - b.x) * ny - (mid.y - b.y) * nx) > 0 ? 1 : 0;
    d = `M${f(a.x)} ${f(a.y)} L${f(leafA.x)} ${f(leafA.y)} M${f(mid.x)} ${f(mid.y)} A${f(m)} ${f(m)} 0 0 ${sA} ${f(leafA.x)} ${f(leafA.y)} `
      + `M${f(b.x)} ${f(b.y)} L${f(leafB.x)} ${f(leafB.y)} M${f(mid.x)} ${f(mid.y)} A${f(m)} ${f(m)} 0 0 ${sB} ${f(leafB.x)} ${f(leafB.y)}`;
  } else if (l.style === 'overhead') {
    const o = Math.min(L * 0.12, 14);
    d = `M${P(0, o)} L${P(L, o)}`; dash = '6,4';
  } else if (l.style === 'doubleSliding') {
    d = `M${P(0, 2.5)} L${P(L * 0.3, 2.5)} M${P(L * 0.25, -2.5)} L${P(L * 0.75, -2.5)} M${P(L * 0.7, 2.5)} L${P(L, 2.5)}`;
  } else if (l.style === 'sliding') {
    d = `M${P(0, 2.5)} L${P(L * 0.55, 2.5)} M${P(L * 0.45, -2.5)} L${P(L, -2.5)}`;
  } else {
    const h = l.hinge === 'b' ? b : a, e = l.hinge === 'b' ? a : b;
    const leaf = { x: h.x + nx * L, y: h.y + ny * L };
    const sweep = ((e.x - h.x) * ny - (e.y - h.y) * nx) > 0 ? 1 : 0;
    d = `M${f(h.x)} ${f(h.y)} L${f(leaf.x)} ${f(leaf.y)} M${f(e.x)} ${f(e.y)} A${f(L)} ${f(L)} 0 0 ${sweep} ${f(leaf.x)} ${f(leaf.y)}`;
  }
  return { d, dash };
}

// How wide a room name at p can be: twice the distance to the nearer line
// across from it (segs are [a, b] pairs), less a margin, never under `min`.
function fpLabelRoom(p, segs, min, max) {
  let left = Infinity, right = Infinity;
  for (const [a, b] of segs) {
    if ((a.y - p.y) * (b.y - p.y) > 0 || Math.abs(b.y - a.y) < 0.5) continue;
    const x = a.x + (b.x - a.x) * (p.y - a.y) / (b.y - a.y);
    if (x < p.x) left = Math.min(left, p.x - x); else right = Math.min(right, x - p.x);
  }
  return Math.max(2 * Math.min(left, right, max) - 8, min);
}

// Text split into lines no wider than `width`, breaking between words.
// `measure(text)` gives a width in the same units.
function fpWrapWords(text, width, measure) {
  const lines = [];
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && measure(last + ' ' + word) <= width) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
  }
  return lines.length ? lines : [''];
}

// ===== Wall thickness =====
// For the look of the drawing only. Outlines are measured to the outside face
// (ANSI Z765), so an outside wall's thickness is drawn inward from the outline
// and an interior wall's is centred on its line. Nothing here changes an area.
//
// fpFrame, fpSharedStretches, fpSharedWalls, fpInsetWalls and fpWallRank are
// adapted from appraiser-sketch (src/geometry/thickness.ts),
// https://github.com/LongTrailAppraisal/appraiser-sketch, MIT License,
// Copyright (c) 2026 robert. The licence text is in the NOTICE file.

const FP_SHARED_TOL = 0.01;       // feet (about 1/8"): outlines this close are the same wall line
const FP_DEFAULT_EXT = 6 / 12;    // outside wall, feet
const FP_DEFAULT_INT = 4.5 / 12;  // interior wall, feet
const FP_FACE_SLACK = 0.35;       // feet a scanned inside face may sit off where the thickness puts it
// A scanned wall running along an outside wall this close to the outline IS that
// outside wall: the outline was taped or squared up and the scan sits a little
// inside it. No room is this shallow, so nothing real is lost by merging them.
const FP_SAME_WALL = 2;

const fpSigned = ps => ps.reduce((a, p, i) => a + p.x * ps[(i + 1) % ps.length].y - ps[(i + 1) % ps.length].x * p.y, 0) / 2;

// An outline with repeated points dropped, and each wall's direction, length and inward side.
function fpFrame(poly) {
  const pts = poly.filter((p, i) => {
    const q = poly[(i + poly.length - 1) % poly.length];
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-9;
  });
  if (pts.length < 3) return null;
  const area = fpSigned(pts);
  if (Math.abs(area) < 1e-9) return null;
  const turn = area > 0 ? 1 : -1;
  const n = pts.length;
  const len = pts.map((p, i) => Math.hypot(pts[(i + 1) % n].x - p.x, pts[(i + 1) % n].y - p.y));
  const dir = pts.map((p, i) => ({ x: (pts[(i + 1) % n].x - p.x) / len[i], y: (pts[(i + 1) % n].y - p.y) / len[i] }));
  const inward = dir.map(d => ({ x: -d.y * turn, y: d.x * turn }));
  return { pts, area, turn, dir, len, inward };
}

// For each wall of f, the stretches (distances along it) that run along a wall
// of g with the two insides on opposite sides: a wall the two outlines share.
function fpSharedStretches(f, g) {
  return f.pts.map((p, i) => {
    const d = f.dir[i], out = [];
    for (let j = 0; j < g.pts.length; j++) {
      const e = g.dir[j];
      if (Math.abs(d.x * e.y - d.y * e.x) > 1e-6) continue;                                   // not parallel
      if (f.inward[i].x * g.inward[j].x + f.inward[i].y * g.inward[j].y > 0) continue;         // same side
      const a = g.pts[j], b = g.pts[(j + 1) % g.pts.length];
      if (Math.abs(d.x * (a.y - p.y) - d.y * (a.x - p.x)) > FP_SHARED_TOL) continue;           // parallel but apart
      const s0 = (a.x - p.x) * d.x + (a.y - p.y) * d.y, s1 = (b.x - p.x) * d.x + (b.y - p.y) * d.y;
      const lo = Math.max(0, Math.min(s0, s1)), hi = Math.min(f.len[i], Math.max(s0, s1));
      if (hi - lo > FP_SHARED_TOL) out.push([lo, hi]);
    }
    return out;
  });
}

// The stretches of poly's walls shared with other: [{ wall, from, to }].
function fpSharedWalls(poly, other) {
  const f = fpFrame(poly), g = fpFrame(other);
  if (!f || !g) return [];
  return fpSharedStretches(f, g).flatMap((spans, wall) => spans.map(([from, to]) => ({ wall, from, to })));
}

// Which of two areas draws the wall they share: the higher number does, so the
// wall is drawn once. Living space keeps it over a garage, finished over unfinished.
function fpWallRank(type) {
  return (type === 'living' || type === 'upper' || type === 'finished' ? 2 : 0) + (type === 'unfinished' ? 0 : 1);
}

// The inside face of an outline's walls: the polygon t in from every side, with
// no thickness where a wall runs along one of the `bare` outlines (neighbours
// that draw the shared wall themselves). A wall only partly shared is thick up
// to where the neighbour starts and ends square there. Null when the outline
// is too small for walls that thick or there is no wall left to draw.
function fpInsetWalls(poly, t, bare) {
  const f = fpFrame(poly);
  if (!f || !(t > 0)) return null;
  const n = f.pts.length;
  const spans = f.pts.map(() => []);
  for (const other of bare || []) {
    const g = fpFrame(other);
    if (g) fpSharedStretches(f, g).forEach((s, i) => spans[i].push(...s));
  }
  // Cut each wall where it changes between thick and bare.
  const pts = [], thick = [];
  for (let i = 0; i < n; i++) {
    const p = f.pts[i], d = f.dir[i], len = f.len[i];
    const cuts = [0, len];
    for (const [lo, hi] of spans[i]) cuts.push(lo, hi);
    cuts.sort((a, b) => a - b);
    let last = -1;
    for (let c = 0; c + 1 < cuts.length; c++) {
      const from = cuts[c], to = cuts[c + 1];
      if (to - from <= FP_SHARED_TOL) continue;
      const mid = (from + to) / 2;
      const w = spans[i].some(([lo, hi]) => mid > lo && mid < hi) ? 0 : t;
      if (w === last) continue;
      pts.push(from <= FP_SHARED_TOL ? p : { x: p.x + d.x * from, y: p.y + d.y * from });
      thick.push(w);
      last = w;
    }
    if (last === -1) { pts.push(p); thick.push(t); }   // a wall shorter than the tolerance: keep it, thick
  }
  if (thick.every(w => w === 0)) return null;

  const m = pts.length;
  const dir = pts.map((p, i) => { const q = pts[(i + 1) % m], len = Math.hypot(q.x - p.x, q.y - p.y); return { x: (q.x - p.x) / len, y: (q.y - p.y) / len }; });
  const inward = dir.map(d => ({ x: -d.y * f.turn, y: d.x * f.turn }));
  const out = [];
  for (let i = 0; i < m; i++) {
    const p = pts[i], k = (i + m - 1) % m;             // k: the wall arriving at this corner
    const d0 = dir[k], d1 = dir[i], t0 = thick[k], t1 = thick[i];
    const a = { x: p.x + inward[k].x * t0, y: p.y + inward[k].y * t0 };
    const b = { x: p.x + inward[i].x * t1, y: p.y + inward[i].y * t1 };
    const cross = d0.x * d1.y - d0.y * d1.x;
    if (Math.abs(cross) < 1e-9) {
      if (Math.abs(t0 - t1) > 1e-12) out.push(a);      // walls in line: where the thickness changes the wall ends square
      out.push(b);
      continue;
    }
    const s = ((b.x - a.x) * d1.y - (b.y - a.y) * d1.x) / cross;
    let c = { x: a.x + d0.x * s, y: a.y + d0.y * s };  // where the two inside faces meet
    // A very sharp corner would throw the point far off: hold it within a few thicknesses.
    const reach = Math.hypot(c.x - p.x, c.y - p.y), far = 4 * Math.max(t0, t1);
    if (reach > far) c = far > 0 ? { x: p.x + (c.x - p.x) * far / reach, y: p.y + (c.y - p.y) * far / reach } : p;
    out.push(c);
  }
  // Walls thicker than the room: nothing left inside, or it has turned inside out.
  const left = fpSigned(out);
  if (left * f.turn <= 1e-6 || Math.abs(left) >= Math.abs(f.area)) return null;
  // Pushed in past the middle from both sides, a face comes out running backwards
  // (a small square turns right round and still looks the right way up). A short jog
  // may do that harmlessly; most of the outline doing it means the walls do not fit.
  if (out.length === m) {
    let back = 0, all = 0;
    for (let i = 0; i < m; i++) {
      const q = out[(i + 1) % m], len = Math.hypot(q.x - out[i].x, q.y - out[i].y);
      all += len;
      if ((q.x - out[i].x) * dir[i].x + (q.y - out[i].y) * dir[i].y < 0) back += len;
    }
    if (back > all / 2) return null;
  }
  return out;
}

// What to draw for an area's walls at their thickness (world feet):
//   outer:    the outline's corners (repeats dropped), or null with no outside band
//   inner:    the inside face of the outside walls; outer + inner is the band
//   walls:    interior wall centre lines [{ a, b }], each `int` thick
//   openings: doors, windows and openings [{ a, b, kind, t, outside, hinge?, side?, style? }],
//             a to b along the middle of the wall they sit in, t that wall's thickness
// A scan gives the outside walls as lines along their inside face; those are
// the band, so they are not walls again, and an opening in one is moved out to
// the middle of the band. `bare` are neighbours' outlines that draw a shared
// wall themselves. An area with a curved wall gets no band (single lines).
function fpWallPlan(shape, bare, ext, int) {
  const d = shape.detail || {};
  const f = fpFrame(shape.points);
  const curved = shape.arcs && Object.keys(shape.arcs).length;
  const inner = f && !curved && ext > 0 ? fpInsetWalls(f.pts, ext, bare) : null;
  const reach = ext + FP_FACE_SLACK;
  // The outline wall a line runs along, just inside it: { i, off } (off = how far in), else null.
  const hostOf = (a, b) => {
    if (!inner) return null;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L < 1e-6) return null;
    const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
    let best = null;
    for (let i = 0; i < f.pts.length; i++) {
      const p = f.pts[i], e = f.dir[i], nrm = f.inward[i];
      if (Math.abs(u.x * e.y - u.y * e.x) > 0.2) continue;                          // not along this wall
      const offA = (a.x - p.x) * nrm.x + (a.y - p.y) * nrm.y, offB = (b.x - p.x) * nrm.x + (b.y - p.y) * nrm.y;
      if (Math.min(offA, offB) < -FP_FACE_SLACK || Math.max(offA, offB) > Math.max(reach, FP_SAME_WALL)) continue;
      const sA = (a.x - p.x) * e.x + (a.y - p.y) * e.y, sB = (b.x - p.x) * e.x + (b.y - p.y) * e.y;
      // Beside the wall, not along it. A wall that only meets the end of this side
      // (an interior wall carrying on past a jog) is not along it either.
      if (Math.min(Math.max(sA, sB), f.len[i] + reach) - Math.max(Math.min(sA, sB), -reach) < Math.min(L, 1)) continue;
      const off = (offA + offB) / 2;
      if (!best || off < best.off) best = { i, off, sA, sB };
    }
    return best;
  };
  const walls = [], openings = [];
  // A scanned wall can be outside wall for part of its length and interior wall for
  // the rest (it runs on past a jog in the outline): the part along the outline is
  // the band, and what sticks out past either end of that side is drawn as a wall.
  // An interior wall that ended on a scanned wall since merged into the outside
  // wall is run on to the inside face, or it would stop short of it.
  const toFace = (p, q) => {
    if (!inner) return p;
    const L = Math.hypot(p.x - q.x, p.y - q.y);
    if (L < 1e-6) return p;
    const u = { x: (p.x - q.x) / L, y: (p.y - q.y) / L };
    for (let i = 0; i < f.pts.length; i++) {
      const c = f.pts[i], e = f.dir[i], nrm = f.inward[i];
      const off = (p.x - c.x) * nrm.x + (p.y - c.y) * nrm.y, s = (p.x - c.x) * e.x + (p.y - c.y) * e.y;
      const out = -(u.x * nrm.x + u.y * nrm.y);          // how squarely the wall heads for this side
      if (off <= ext || off > FP_SAME_WALL + FP_FACE_SLACK || s < 0 || s > f.len[i] || out < 0.7) continue;
      const t = (off - ext) / out;
      return { x: p.x + u.x * t, y: p.y + u.y * t };
    }
    return p;
  };
  const addWall = (a, b, depth) => {
    const host = hostOf(a, b);
    if (!host || depth > 4) { walls.push(host ? { a, b } : { a: toFace(a, b), b: toFace(b, a) }); return; }
    const lo = -reach, hi = f.len[host.i] + reach, s0 = host.sA, s1 = host.sB;
    if (Math.abs(s1 - s0) < 1e-9) return;
    const at = s => { const t = (s - s0) / (s1 - s0); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; };
    if (Math.min(s0, s1) < lo - 0.5) addWall(s0 < s1 ? a : b, at(lo), depth + 1);
    if (Math.max(s0, s1) > hi + 0.5) addWall(at(hi), s0 < s1 ? b : a, depth + 1);
  };
  for (const l of d.lines || []) {
    if (l.kind === 'wall') { addWall(l.a, l.b, 0); continue; }
    const host = hostOf(l.a, l.b);
    const more = l.hinge ? { hinge: l.hinge, side: l.side, style: l.style } : {};
    if (!host) { openings.push({ a: l.a, b: l.b, kind: l.kind, t: int, outside: false, ...more }); continue; }
    const p = f.pts[host.i], e = f.dir[host.i], nrm = f.inward[host.i];
    const on = s => ({ x: p.x + e.x * s + nrm.x * ext / 2, y: p.y + e.y * s + nrm.y * ext / 2 });
    openings.push({ a: on(host.sA), b: on(host.sB), kind: l.kind, t: ext, outside: true, ...more });
  }
  return { outer: inner ? f.pts : null, inner, walls, openings };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FP_LINE_KINDS, FP_DOOR_STYLES, fpDetailFromScan, fpCleanDetail, fpTranslate, fpTransform, fpFollow, fpSplitDetail, fpMergeDetail, fpExtentPoints, fpDoorSymbol, fpLabelRoom, fpWrapWords,
    FP_DEFAULT_EXT, FP_DEFAULT_INT, fpFrame, fpSharedWalls, fpWallRank, fpInsetWalls, fpWallPlan,
    FP_FIXTURE_KINDS, fpReadCapture, fpFitCapture, fpPlaceFixtures, fpInside,
    fpHit, fpTurnStair, fpReverseStair, fpRelabelStair, fpWallsFor, fpAddRoom, fpRenameRoom, fpMoveRoom, fpFixtureSize, fpTurnFixture, fpMoveFixture, fpFixtureOut, fpResizeFixture, fpFixtureGrip, fpSnap, fpAddLine, fpExtendLine, fpSetLineLength, fpRemove };
}
