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
//     ref:    [pt] }
// Every point is in world feet, like shape.points. The detail is drawing only:
// nothing here is read by shapeArea() or the totals, so an area figure is the
// same with the detail on, off or deleted.
//
// `ref` is a copy of the area's corners as they were when the detail was last
// placed. fpFollow() compares it with the corners now: if the whole area has
// been slid (every corner moved by the same amount) the detail slides with
// it; if the area was reshaped the detail stays where the house is. That way
// no move, drag, fence or add-file code has to know the detail exists.

const FP_LINE_KINDS = ['wall', 'door', 'entrance', 'window', 'opening'];
const FP_DOOR_STYLES = ['swing', 'double', 'sliding', 'doubleSliding', 'pocket', 'bifold', 'overhead', 'opening'];
const FP_MOVE_TOL = 1e-3;   // feet; corners are saved to 4 decimals

function fpIsPoint(p) {
  return !!p && typeof p === 'object' && typeof p.x === 'number' && typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y);
}

// Detail as read from a scan (lidar-import.mjs, one floor) -> shape.detail.
// `toWorld` maps the importer's plan point to where the area was put;
// `corners` are the new area's points.
function fpDetailFromScan(src, toWorld, corners) {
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
  if (!lines.length && !rooms.length && !pieces.length && !paths.length) return undefined;
  const out = { lines, rooms, stairs: { pieces, paths } };
  if (list(d.ref).length && d.ref.every(fpIsPoint)) out.ref = d.ref.map(q => ({ x: q.x, y: q.y }));
  return out;
}

function fpEachPoint(d, fn) {
  (d.lines || []).forEach(l => { fn(l.a); fn(l.b); });
  (d.rooms || []).forEach(fn);
  const st = d.stairs || {};
  (st.pieces || []).forEach(p => { p.outline.forEach(fn); p.treads.forEach(t => { fn(t[0]); fn(t[1]); }); });
  (st.paths || []).forEach(p => p.points.forEach(fn));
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
  let result = 'kept';
  if (Array.isArray(ref) && ref.length === pts.length) {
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
    ref: toB ? ptsB : ptsA,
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
    ref: corners,
  });
}

// Every point the detail draws at, for fitting a view or a crop around it.
function fpExtentPoints(d) {
  const out = [];
  if (d) fpEachPoint(d, p => out.push(p));
  return out;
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FP_LINE_KINDS, FP_DOOR_STYLES, fpDetailFromScan, fpCleanDetail, fpTranslate, fpTransform, fpFollow, fpSplitDetail, fpMergeDetail, fpExtentPoints, fpDoorSymbol, fpLabelRoom, fpWrapWords };
}
