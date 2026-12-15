// CValRSketch core — pure geometry / parsing / edit operations shared by the desktop and mobile UIs.
// Copyright (C) 2026 CAA-EBV-CO-OP and the CValRSketch contributors.
// Part of OSASI, the Open Source Appraisal Software Initiative (https://osasi.org).
// SPDX-License-Identifier: AGPL-3.0-or-later
// Free software under the GNU AGPL v3 (or later); distributed WITHOUT ANY WARRANTY.
// Additional terms under AGPL Section 7(b)/(c) (preserved attribution, no misrepresentation
// of origin) are stated in the NOTICE file; licence text in LICENSE. Source: https://github.com/CAA-EBV-CO-OP/CValRSketch
// =============================================================================
// CValRSketch core — pure logic shared by desktop and mobile UIs.
// No DOM access, no global state. Each function takes everything it needs
// as arguments and returns plain data. Load via <script src="core.js"> before
// any UI script so these symbols are available as window globals.
// =============================================================================

// ----- Configuration constants -----

const TYPES = {
  living:     { name: 'Enclosed living',    fill: '#f4f0e6', dashed: false },
  finished:   { name: 'Finished basement',  fill: '#eaf4ea', dashed: false },
  unfinished: { name: 'Unfinished (mech)',  fill: 'url(#unfinishedHatch)', dashed: false },
  porch:      { name: 'Open covered porch', fill: 'url(#porchHatch)', dashed: true },
  garage:     { name: 'Garage',             fill: '#e3e4e6', dashed: false },
  deck:       { name: 'Open deck',          fill: '#e8dcc8', dashed: true },
  patio:      { name: 'Patio',              fill: '#e2e0d9', dashed: true },
  balcony:    { name: 'Balcony',            fill: '#d8d6cd', dashed: true },
  upper:      { name: 'Upper floor area',   fill: '#f0e6f4', dashed: false },
  outbuilding:{ name: 'Outbuilding',        fill: '#e6e0d4', dashed: false },
  barn:       { name: 'Barn',               fill: '#e9d3c4', dashed: false },
  shed:       { name: 'Shed',               fill: '#dfe6d2', dashed: false },
  shop:       { name: 'Shop',               fill: '#d6e0e8', dashed: false },
  carport:    { name: 'Carport',            fill: '#e6ddec', dashed: true },
  misc:       { name: 'Misc / other',       fill: '#ededed', dashed: false },
};

// Building / dwelling grouping for shapes. A shape's `building` is a free label
// from this list; totals subtotal by building. New/legacy shapes default to the
// first entry. Baked in (like TYPES) so it's consistent across files.
const BUILDINGS = ['Dwelling 1', 'Dwelling 2', 'Dwelling 3', 'Outbuildings', 'Other'];
const DEFAULT_BUILDING = BUILDINGS[0];

const DIR_BASE = { r: 0, d: 90, l: 180, u: -90 };

const SETTINGS_DEFAULTS = {
  showSegmentLabels: true,
  showCentroidLabels: true,
  sketchFontScale: 1,   // global multiplier for on-drawing label sizes (dimensions, area, notes)
  ghostDimFloors: [],   // names of non-active floors whose dimension labels should still show
  showVertexDots: true,
  showFloorGhosts: true,
  ghostOpacity: 0.45,
  exportIncludeTitle: true,
  exportIncludeLegend: true,
  wallStyle: 'solid',      // floor plan walls: 'solid' | 'double' (both at wall thickness) | 'line' (thin coloured single lines)
  showFixtures: true,      // cabinets, appliances, bath fixtures and fireplaces on a detailed floor plan
  showDetail: true,        // floor plan detail (interior walls, doors, windows, room names, stairs) on areas that have it
  exportPageSize: 'auto',  // 'auto' | 'letter-portrait' | 'letter-landscape'
  exportLayout: 'active',  // 'active' (live canvas) | 'horizontal' | 'vertical' (every floor as its own panel)
  exportBuildingScale: 'same',  // several buildings on one sheet: 'same' (one scale for all) | 'fit' (each as large as its space allows)
  showWallsText: true,    // a small button by the zoom buttons that pops out the walk as editable text, one wall per line
  touchpadPan: true,      // a two-finger slide on a touchpad pans the drawing (pinch zooms; a mouse wheel zooms)
  autosaveToFile: true,    // after Save As / Load via the picker, rewrite that file after every change (Chrome/Edge)
  typeStyles: {},          // fill palette overrides per area type: { [typeKey]: { color: '#rrggbb', pattern: 'none'|'planks'|'hatch'|'crosshatch'|'dots' } }
  confirmDelete: true,
  askOnLengthEdit: true,
  defaultLengthEditMode: 'stretch-end',
  snapAngleTo90: false,
  autoCloseFeet: 0.05,
};

const HISTORY_LIMIT = 100;

const EXPORT_PAGE_SIZES = {
  'auto':             null,
  'letter-portrait':  { w: 816,  h: 1056 }, // 8.5×11 in @ 96 DPI
  'letter-landscape': { w: 1056, h: 816 },
};

// ----- Loaded files -----
// A project read from a file, the clipboard or browser storage is somebody else's
// text until it has been through here. Fields a person types (names, labels, notes)
// keep whatever they hold, and the pages escape them when they show them. Every
// other field must be a number, true/false, or a plain word; anything else is dropped,
// so a value can only ever be what its field is for.
const LOADED_FREE_TEXT = new Set(['label', 'text', 'subject', 'subtitle', 'raw', 'name', 'floor', 'building', 'activeFloor', 'viewBuilding']);
const LOADED_FREE_TEXT_LISTS = new Set(['floors', 'buildings', 'ghostDimFloors']);
const LOADED_NAME_KEYED = new Set(['basements']);          // maps whose keys are building names
const LOADED_DROPPED = new Set(['__proto__', 'constructor', 'prototype', 'undoStack', 'redoStack']);
const LOADED_PLAIN = /^[A-Za-z0-9 _.,:;#%+()\/-]{0,100}$/;
const LOADED_COLOUR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const LOADED_IMAGE = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
const LOADED_TEXT_MAX = 4000;

function cleanLoadedProject(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('this is not a CValRSketch file');
  const DROP = {};   // marks a value to leave out
  const clean = (v, key, freeList, depth) => {
    if (depth > 12) return DROP;
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return isFinite(v) ? v : DROP;
    if (typeof v === 'string') {
      if (freeList || LOADED_FREE_TEXT.has(key)) return v.slice(0, LOADED_TEXT_MAX);
      if (key === 'src') return LOADED_IMAGE.test(v) ? v : DROP;
      if (key === 'color' || key === 'line') return LOADED_COLOUR.test(v) ? v : DROP;
      return LOADED_PLAIN.test(v) ? v : DROP;
    }
    if (Array.isArray(v)) {
      const free = LOADED_FREE_TEXT_LISTS.has(key);
      return v.map(x => clean(x, free ? '' : key, free, depth + 1))
        .filter(x => x !== DROP && !(free && (typeof x !== 'string' || !x.trim())));
    }
    if (typeof v === 'object') {
      if (freeList || LOADED_FREE_TEXT.has(key)) return DROP;      // a name must be text
      const out = {};
      Object.keys(v).forEach(k => {
        if (LOADED_DROPPED.has(k)) return;
        if (!LOADED_NAME_KEYED.has(key) && !LOADED_PLAIN.test(k)) return;
        const c = clean(v[k], k, false, depth + 1);
        if (c !== DROP) out[k.slice(0, LOADED_TEXT_MAX)] = c;
      });
      return out;
    }
    return DROP;
  };
  const out = clean(d, '', false, 0);

  const point = p => p && typeof p === 'object' && typeof p.x === 'number' && typeof p.y === 'number';
  const hasId = o => typeof o.id === 'number' || (typeof o.id === 'string' && o.id !== '');   // a text id is a plain word by now
  const numbered = (list, keep) => {            // every item an object with an id of its own
    const items = (Array.isArray(list) ? list : []).filter(o => o && typeof o === 'object' && !Array.isArray(o) && keep(o));
    let next = items.reduce((m, o) => typeof o.id === 'number' ? Math.max(m, o.id) : m, 0) + 1;
    const seen = new Set();
    items.forEach(o => { if (!hasId(o) || seen.has(o.id)) o.id = next++; seen.add(o.id); });
    return items;
  };
  out.shapes = numbered(out.shapes, sh => Array.isArray(sh.points) && sh.points.length >= 3 && sh.points.every(point));
  out.shapes.forEach(sh => {
    if (typeof sh.type !== 'string') sh.type = 'living';
    if (typeof sh.label !== 'string') sh.label = '';
    if (!Array.isArray(sh.segments)) sh.segments = [];
    // Floor plan detail is checked by floorplan.js; a page without it keeps the detail as cleaned above and never draws it.
    if ('detail' in sh && typeof fpCleanDetail === 'function') { const c = fpCleanDetail(sh.detail); if (c) sh.detail = c; else delete sh.detail; }
  });
  if (!Array.isArray(out.segments)) out.segments = [];
  if (!Array.isArray(out.floors) || !out.floors.length) delete out.floors;
  if ('labels' in out) out.labels = numbered(out.labels, l => typeof l.text === 'string' && typeof l.x === 'number' && typeof l.y === 'number');
  if ('annotations' in out) out.annotations = (Array.isArray(out.annotations) ? out.annotations : []).filter(a => a && point(a.a) && point(a.b));
  if ('startPoint' in out && !point(out.startPoint)) out.startPoint = null;
  if ('underlay' in out && !(out.underlay && typeof out.underlay.src === 'string')) out.underlay = null;
  ['settings', 'basements'].forEach(k => { if (k in out && (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k]))) delete out[k]; });
  ['subject', 'subtitle', 'activeFloor', 'viewBuilding'].forEach(k => { if (k in out && typeof out[k] !== 'string') delete out[k]; });
  return out;
}

// ----- Parsing & formatting -----

function parseLength(s) {
  s = String(s).trim();
  if (s.includes('+')) {
    const parts = s.split('+').map(p => p.trim()).filter(Boolean);
    let total = 0;
    for (const p of parts) {
      const v = parseLength(p);
      if (isNaN(v)) return NaN;
      total += v;
    }
    return total;
  }
  if (s.includes("'")) {
    const idx = s.indexOf("'");
    const ftStr = s.slice(0, idx).trim();
    const inStr = s.slice(idx+1).replace('"','').trim();
    const ft = parseFloat(ftStr) || 0;
    const inches = inStr ? parseFloat(inStr) : 0;
    if (isNaN(ft) || isNaN(inches)) return NaN;
    return ft + inches/12;
  }
  if (s.includes('"')) return parseFloat(s.replace('"','')) / 12;
  // Feet, a space, then inches: "10 6" is 10'6", "0 8" is 8". The inches must be under
  // 12; a bigger second number is more likely a slip (an angle in the wrong place) than
  // a length, and it used to be dropped without a word (parseFloat read "10 45" as 10).
  const fi = /^(\d+)\s+(\d+(?:\.\d+)?)$/.exec(s);
  if (fi) { const inch = parseFloat(fi[2]); return inch < 12 ? +fi[1] + inch / 12 : NaN; }
  return parseFloat(s);
}

// Heading of a segment in screen-coord degrees (0=east, 90=south, 180=west, -90=north).
function headingDeg(seg) {
  return Math.atan2(seg.dy, seg.dx) * 180 / Math.PI;
}

function parseSegment(text, priorHeadingDeg = null) {
  // Combined-components syntax: "5'd , 2'l" → one diagonal segment with summed dx/dy.
  // Comma is the separator (legacy '&' still accepted). Each side is parsed as its own
  // cardinal length+direction; angles aren't allowed here.
  if (text.includes(',') || text.includes('&')) {
    const parts = text.split(/[,&]/).map(p => p.trim()).filter(Boolean);
    if (parts.length < 2) throw new Error(`"${text}": ',' must combine two or more length-direction pairs`);
    let dx = 0, dy = 0;
    for (const part of parts) {
      const sub = parseSegment(part);
      if (sub.autoExtend) throw new Error(`"${text}": ',' requires an explicit length on every part`);
      if (sub.angle) throw new Error(`"${text}": ',' parts can't have angles — use a single diagonal segment instead`);
      dx += sub.dx;
      dy += sub.dy;
    }
    const length = Math.hypot(dx, dy);
    if (!(length > 0)) throw new Error(`"${text}": combined vector is zero`);
    const dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'r' : 'l') : (dy >= 0 ? 'd' : 'u');
    return { length, dir, angle: 0, dx, dy, raw: text.trim() };
  }

  let s = text.trim().toLowerCase()
    .replace(/→/g,' r').replace(/←/g,' l').replace(/↑/g,' u').replace(/↓/g,' d')
    .replace(/\bright\b/g, 'r').replace(/\bleft\b/g, 'l')   // accept full direction words
    .replace(/\bup\b/g, 'u').replace(/\bdown\b/g, 'd')
    .replace(/\s*\+\s*/g, '+')              // collapse spaces around + so "2'6 + 3'0" → "2'6+3'0"
    .replace(/([\d'"])([rlud])/g, '$1 $2')  // split length from direction: "3'0r" → "3'0 r"
    .replace(/([rlud])(-?\d)/g, '$1 $2');   // split direction from angle: "r90" → "r 90"
  // Feet first, then inches: "10 6 r" (or "10' 6\" r") is 10'6" right and "0 8 u" is 8" up.
  // These used to fail ("direction must be…" / "invalid length"); the move boxes already
  // read them this way. Inches of 12 or more are refused rather than carried over.
  const fiPair = /(^|\s)(\d+)'?\s+(\d+(?:\.\d+)?)"?(?=\s+[rlud](?:\s|$))/;
  const fim = fiPair.exec(s);
  if (fim && !(parseFloat(fim[3]) < 12)) throw new Error(`"${text}": inches must be under 12 (feet first, then inches, e.g. 10 6 r)`);
  s = s.replace(fiPair, "$1$2'$3");
  const tokens = s.split(/\s+/).filter(Boolean);
  // Auto-extend: just a direction with no length → snap to next aligned vertex (resolved by caller).
  if (tokens.length === 1 && tokens[0] in DIR_BASE) {
    return { autoExtend: true, dir: tokens[0], raw: text.trim() };
  }
  if (tokens.length < 2) throw new Error(`"${text}": need length and direction`);
  // Implicit combined components: "5'd 3'l" (or "5'd3'l") → one diagonal segment.
  // Triggers when tokens are pairs of (length, direction) with no angle.
  if (tokens.length >= 4 && tokens.length % 2 === 0) {
    let allPairs = true;
    for (let i = 0; i < tokens.length; i += 2) {
      const len = parseLength(tokens[i]);
      if (!(len > 0) || !(tokens[i+1] in DIR_BASE)) { allPairs = false; break; }
    }
    if (allPairs) {
      let dx = 0, dy = 0;
      for (let i = 0; i < tokens.length; i += 2) {
        const len = parseLength(tokens[i]);
        const a = DIR_BASE[tokens[i+1]] * Math.PI / 180;
        dx += Math.cos(a) * len;
        dy += Math.sin(a) * len;
      }
      const length = Math.hypot(dx, dy);
      if (!(length > 0)) throw new Error(`"${text}": combined vector is zero`);
      const dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'r' : 'l') : (dy >= 0 ? 'd' : 'u');
      return { length, dir, angle: 0, dx, dy, raw: text.trim() };
    }
  }
  const length = parseLength(tokens[0]);
  if (length === 0) throw new Error(`"${text}": the length must be above zero`);
  if (!(length > 0)) throw new Error(`"${text}": invalid length`);
  const dir = tokens[1];
  if (!(dir in DIR_BASE)) throw new Error(`"${text}": direction must be r, l, u, or d`);
  const userAngle = tokens[2] !== undefined ? parseFloat(tokens[2]) : 0;
  if (isNaN(userAngle)) throw new Error(`"${text}": invalid angle`);
  // Angle interpretation:
  //  - r/l with explicit angle AND a known prior heading → relative turn from the
  //    previous segment (r = turn right/CW, l = turn left/CCW). Matches how you'd
  //    walk a perimeter: "after going east, l 45 = NE; r 45 = SE".
  //  - Otherwise → degrees CW from the cardinal base (DIR_BASE).
  const relative = tokens[2] !== undefined && priorHeadingDeg !== null && (dir === 'r' || dir === 'l');
  const totalDeg = relative
    ? priorHeadingDeg + (dir === 'r' ? userAngle : -userAngle)
    : DIR_BASE[dir] + userAngle;
  const total = totalDeg * Math.PI / 180;
  return {
    length, dir, angle: userAngle,
    dx: Math.cos(total) * length,
    dy: Math.sin(total) * length,
    raw: text.trim()
  };
}

function formatLength(ft) {
  if (ft < 0) return '-' + formatLength(-ft);
  const whole = Math.floor(ft);
  const inches = Math.round((ft - whole) * 12);
  if (inches === 12) return `${whole+1}'0"`;
  return `${whole}'${inches}"`;
}

// dx, dy = vector FROM pen end TO start (what a closing segment would travel).
function formatGapBreakdown(dx, dy) {
  const tol = 1/24; // ~1/2"
  const parts = [];
  if (Math.abs(dx) > tol) parts.push(`${formatLength(Math.abs(dx))} ${dx > 0 ? 'right' : 'left'}`);
  if (Math.abs(dy) > tol) parts.push(`${formatLength(Math.abs(dy))} ${dy > 0 ? 'down' : 'up'}`);
  return parts.length ? parts.join(' + ') : 'aligned';
}

// ----- Geometry -----

// Returns the sequence of points the pen visits, including start.
// `start` is { x, y }; `segs` is an array of { dx, dy, ... }.
function pathPoints(segs, start) {
  const pts = [{ ...start }];
  let x = start.x, y = start.y;
  for (const s of segs) { x += s.dx; y += s.dy; pts.push({ x, y }); }
  return pts;
}

function polygonArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i+1];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function polygonCentroid(pts) {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i], p2 = pts[i+1];
    const cross = p1.x * p2.y - p2.x * p1.y;
    cx += (p1.x + p2.x) * cross;
    cy += (p1.y + p2.y) * cross;
    a += cross;
  }
  a /= 2;
  if (Math.abs(a) < 1e-9) return { x: pts[0].x, y: pts[0].y };
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

function wallVector(shape, i) {
  const a = shape.points[i], b = shape.points[i+1];
  return { x: b.x - a.x, y: b.y - a.y };
}
function wallLength(shape, i) {
  const v = wallVector(shape, i);
  return Math.hypot(v.x, v.y);
}
function wallUnit(shape, i) {
  const v = wallVector(shape, i);
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
}

// ----- Curved walls (circular arcs) -----
// A wall may bow into a circular arc. `shape.arcs = { [wallIdx]: rise }` where
// rise is the sagitta in feet: how far the wall's midpoint sits off the straight
// chord between its two vertices. Positive bows outward (away from the shape's
// interior), negative inward. The vertices stay the chord endpoints, so every
// vertex and wall edit keeps working unchanged; the curve is re-derived from
// the chord and rise each time it is drawn or measured.

// Positive when the ring runs clockwise on screen (Y grows downward).
function polygonSignedArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i+1];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

// Geometry of wall i's arc, or null when the wall is straight.
function wallArc(shape, i) {
  const rise = shape.arcs && shape.arcs[i];
  if (!rise) return null;
  const a = shape.points[i], b = shape.points[i+1];
  if (!a || !b) return null;
  const dx = b.x - a.x, dy = b.y - a.y;
  const c = Math.hypot(dx, dy);
  if (c < 1e-9) return null;
  const s = Math.abs(rise);
  // Outward is left of travel on a clockwise ring, right of travel otherwise.
  const cw = polygonSignedArea(shape.points) >= 0;
  const side = (rise > 0) === cw ? 1 : -1;        // +1 → left normal (dy, -dx)
  const nx = dy / c * side, ny = -dx / c * side;   // unit normal the arc bows toward
  const r = (c * c + 4 * s * s) / (8 * s);
  const half = Math.acos(Math.max(-1, Math.min(1, (r - s) / r)));   // half the central angle
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  return {
    rise, s, c, r, nx, ny,
    apex: { x: mx + nx * s, y: my + ny * s },
    center: { x: mx + nx * (s - r), y: my + ny * (s - r) },
    sweep: side === 1 ? 1 : 0,      // SVG sweep flag: 1 = clockwise on screen
    large: s > r ? 1 : 0,           // past a semicircle
    arcLength: 2 * r * half,
    segmentArea: r * r * half - (r - s) * Math.sqrt(Math.max(0, s * (2 * r - s))),
  };
}

// Set (or clear, with 0) the rise of wall i.
function setWallArc(shape, i, rise) {
  if (!shape.arcs) shape.arcs = {};
  if (rise && Math.abs(rise) > 1e-6) shape.arcs[i] = rise; else delete shape.arcs[i];
  if (!Object.keys(shape.arcs).length) delete shape.arcs;
}

// Re-key a { [wallIdx]: value } map after walls are inserted or removed.
// `fn(oldIdx)` returns the new index, or null to drop the entry.
function remapByWall(map, fn) {
  if (!map) return undefined;
  const o = {};
  for (const k in map) { const j = fn(+k); if (j != null) o[j] = map[k]; }
  return Object.keys(o).length ? o : undefined;
}

// Enclosed area: the polygon through the vertices, plus each outward arc's
// circular segment, minus each inward one.
function shapeArea(shape) {
  let area = polygonArea(shape.points);
  if (shape.arcs) for (const k in shape.arcs) {
    const arc = wallArc(shape, +k);
    if (arc) area += arc.rise > 0 ? arc.segmentArea : -arc.segmentArea;
  }
  return Math.max(0, area);
}

// Points that bound the shape when drawn: its vertices plus, for curved walls,
// the arc's apex and (past a semicircle) its widest points.
function shapeExtentPoints(shape) {
  const pts = shape.points.slice();
  if (shape.arcs) for (const k in shape.arcs) {
    const arc = wallArc(shape, +k);
    if (!arc) continue;
    pts.push(arc.apex);
    if (arc.large) {
      const ux = -arc.ny, uy = arc.nx;   // along the chord
      pts.push({ x: arc.center.x + ux * arc.r, y: arc.center.y + uy * arc.r });
      pts.push({ x: arc.center.x - ux * arc.r, y: arc.center.y - uy * arc.r });
    }
  }
  return pts;
}

// SVG path data for wall i, in whatever space `W` maps points into (screen
// for the canvas, identity for world-coordinate exports). W must be a uniform
// scale plus translation; the arc radius is scaled by the same factor as the chord.
function wallPathD(shape, i, W = p => p, moveTo = true) {
  const a = W(shape.points[i]), b = W(shape.points[i+1]);
  const d = moveTo ? `M${a.x} ${a.y} ` : '';
  const arc = wallArc(shape, i);
  if (!arc) return d + `L${b.x} ${b.y}`;
  const r = arc.r * Math.hypot(b.x - a.x, b.y - a.y) / arc.c;
  return d + `A${r} ${r} 0 ${arc.large} ${arc.sweep} ${b.x} ${b.y}`;
}

// Closed SVG path for the whole outline, curved walls included.
function shapePathD(shape, W = p => p) {
  const p0 = W(shape.points[0]);
  let d = `M${p0.x} ${p0.y}`;
  for (let i = 0; i < shape.points.length - 1; i++) d += ' ' + wallPathD(shape, i, W, false);
  return d + ' Z';
}

function findOpposingWall(shape, wallIdx) {
  const unit = wallUnit(shape, wallIdx);
  const n = shape.points.length - 1;
  let best = null, bestScore = -0.95; // require fairly antiparallel
  for (let j = 0; j < n; j++) {
    if (j === wallIdx) continue;
    const other = wallUnit(shape, j);
    const dot = unit.x * other.x + unit.y * other.y;
    if (dot < bestScore) { bestScore = dot; best = j; }
  }
  return best;
}

// One walk segment describing the straight line from a to b (nearest cardinal
// direction plus signed angle), in the same shape the parser produces.
function segmentBetween(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const theta = Math.atan2(dy, dx) * 180 / Math.PI;
  const bases = [['r', 0], ['d', 90], ['l', 180], ['u', -90]];
  let best = bases[0], bestDiff = Infinity;
  for (const [d, ba] of bases) {
    let diff = ((theta - ba + 540) % 360) - 180;
    if (Math.abs(diff) < Math.abs(bestDiff)) { bestDiff = diff; best = [d, ba]; }
  }
  return {
    length, dir: best[0], angle: bestDiff, dx, dy,
    raw: `${formatLength(length)} ${best[0]}${Math.abs(bestDiff) > 0.5 ? ' ' + bestDiff.toFixed(1) : ''}`
  };
}

function rebuildSegments(shape) {
  shape.segments = [];
  for (let i = 0; i < shape.points.length - 1; i++) {
    shape.segments.push(segmentBetween(shape.points[i], shape.points[i+1]));
  }
}

function syncClosure(shape, movedIdx) {
  // If we moved the first vertex, copy to last (or vice versa).
  const n = shape.points.length;
  if (movedIdx === 0) shape.points[n-1] = { ...shape.points[0] };
  else if (movedIdx === n-1) shape.points[0] = { ...shape.points[n-1] };
}

// ----- Edit operations -----

function setWallLength(shape, wallIdx, newLength, mode) {
  const unit = wallUnit(shape, wallIdx);
  const curLen = wallLength(shape, wallIdx);
  const delta = newLength - curLen;
  const startIdx = wallIdx;
  const endIdx = wallIdx + 1;

  if (mode === 'stretch-end') {
    shape.points[endIdx].x += unit.x * delta;
    shape.points[endIdx].y += unit.y * delta;
    syncClosure(shape, endIdx);
  } else if (mode === 'stretch-symmetric') {
    shape.points[startIdx].x -= unit.x * delta/2;
    shape.points[startIdx].y -= unit.y * delta/2;
    shape.points[endIdx].x += unit.x * delta/2;
    shape.points[endIdx].y += unit.y * delta/2;
    syncClosure(shape, startIdx); syncClosure(shape, endIdx);
  } else if (mode === 'maintain-rect') {
    const opp = findOpposingWall(shape, wallIdx);
    if (opp === null) {
      setWallLength(shape, wallIdx, newLength, 'stretch-end');
      return;
    }
    // Move end of this wall AND start of opposing wall by delta along this unit.
    shape.points[endIdx].x += unit.x * delta;
    shape.points[endIdx].y += unit.y * delta;
    shape.points[opp].x += unit.x * delta;
    shape.points[opp].y += unit.y * delta;
    syncClosure(shape, endIdx); syncClosure(shape, opp);
  }
  rebuildSegments(shape);
}

function moveWallByVector(shape, wallIdx, vx, vy) {
  const startIdx = wallIdx;
  const endIdx = wallIdx + 1;
  shape.points[startIdx].x += vx;
  shape.points[startIdx].y += vy;
  shape.points[endIdx].x += vx;
  shape.points[endIdx].y += vy;
  syncClosure(shape, startIdx); syncClosure(shape, endIdx);
  rebuildSegments(shape);
}

function moveVertexByVector(shape, vIdx, vx, vy) {
  shape.points[vIdx].x += vx;
  shape.points[vIdx].y += vy;
  syncClosure(shape, vIdx);
  rebuildSegments(shape);
}

// After a move: a corner that landed on its neighbour (leaving a 0'0" wall) is
// merged into it, and when that leaves the corner on a straight run (the moved
// wall now continues its neighbour), the corner goes too. Dimension nudges and
// curves are re-keyed by deleteVertex. True when the outline changed, so callers
// can drop selections that point at vertex or wall indices.
function mergeRepeatedCorners(shape) {
  let changed = false;
  for (let guard = 0; guard < 200; guard++) {
    const pts = shape.points, n = pts.length;
    let i = -1;
    for (let k = 0; k < n - 1; k++) if (samePt(pts[k], pts[k + 1])) { i = k; break; }
    if (i < 0) break;
    const keep = pts[i];
    if (!deleteVertex(shape, i + 1)) break;
    changed = true;
    const r = shape.points, m = r.length - 1;
    const j = r.indexOf(keep);
    if (j < 0 || j === m) continue;
    const pr = projectOnto(r[j], r[(j - 1 + m) % m], r[j + 1]);
    if (pr.off < STRAIGHT_TOL && pr.t > 0 && pr.t < 1) deleteVertex(shape, j);
  }
  return changed;
}

function insertVertexOnWall(shape, wallIdx, t = 0.5) {
  const a = shape.points[wallIdx], b = shape.points[wallIdx+1];
  const newP = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  shape.points.splice(wallIdx + 1, 0, newP);
  // Keep manual dimension-label nudges with their walls: the split wall's own nudge
  // is dropped (its two halves get fresh auto placement), later walls shift by one.
  if (shape.dimOffsets) {
    const o = {};
    for (const k in shape.dimOffsets) { const i = +k; if (i < wallIdx) o[i] = shape.dimOffsets[k]; else if (i > wallIdx) o[i + 1] = shape.dimOffsets[k]; }
    shape.dimOffsets = Object.keys(o).length ? o : undefined;
  }
  shape.arcs = remapByWall(shape.arcs, i => i < wallIdx ? i : i > wallIdx ? i + 1 : null);
  rebuildSegments(shape);
}

// Returns true on success, false if the caller should bail (shape too small).
// Caller is responsible for confirming via UI; this function does not prompt.
// Join walls that run on in one straight line: drops doubled corners (0'0" walls) and
// corners that sit part-way along a straight wall, so 13'3" + 7'2" becomes one 20'5"
// wall. Corners on a curved wall are left. Returns how many corners went.
function mergeStraightWalls(shape) {
  const before = shape.points.length;
  mergeRepeatedCorners(shape);
  for (let guard = 0; guard < 500; guard++) {
    const pts = shape.points, m = pts.length - 1;
    if (m <= 3) break;
    let hit = -1;
    for (let j = 0; j < m; j++) {
      const prev = (j - 1 + m) % m;
      if (shape.arcs && (shape.arcs[prev] || shape.arcs[j])) continue;
      const pr = projectOnto(pts[j], pts[prev], pts[j + 1]);
      if (pr.off < STRAIGHT_TOL && pr.t > 0 && pr.t < 1) { hit = j; break; }
    }
    if (hit < 0 || !deleteVertex(shape, hit)) break;
  }
  return before - shape.points.length;
}
function deleteVertex(shape, vIdx) {
  const n = shape.points.length;
  if (n <= 4) return false;
  // Handle closing vertex case
  if (vIdx === 0 || vIdx === n - 1) {
    shape.points.splice(n - 1, 1);
    shape.points.splice(0, 1);
    shape.points.push({ ...shape.points[0] });
  } else {
    shape.points.splice(vIdx, 1);
  }
  // Manual dimension-label nudges: the two walls that merge lose theirs, the rest
  // keep theirs under the shifted index.
  if (shape.dimOffsets) {
    const o = {};
    if (vIdx === 0 || vIdx === n - 1) {
      // walls 0 and n-2 merge into the new last wall (index n-3); walls 1..n-3 shift down
      for (const k in shape.dimOffsets) { const i = +k; if (i >= 1 && i <= n - 3) o[i - 1] = shape.dimOffsets[k]; }
    } else {
      // walls vIdx-1 and vIdx merge into wall vIdx-1; walls after vIdx shift down
      for (const k in shape.dimOffsets) { const i = +k; if (i < vIdx - 1) o[i] = shape.dimOffsets[k]; else if (i > vIdx) o[i - 1] = shape.dimOffsets[k]; }
    }
    shape.dimOffsets = Object.keys(o).length ? o : undefined;
  }
  shape.arcs = remapByWall(shape.arcs, (vIdx === 0 || vIdx === n - 1)
    ? (i => (i >= 1 && i <= n - 3) ? i - 1 : null)
    : (i => i < vIdx - 1 ? i : i > vIdx ? i - 1 : null));
  rebuildSegments(shape);
  return true;
}

// ----- Removing a wall: the ways an outline can close up without it ----------
// A wall shared with a neighbouring area (the cut a Split leaves) is best removed
// by merging the two areas back into one; otherwise its neighbours either meet
// where their lines cross, or are joined straight across one of its corners.
const WALL_TOL = 0.05;   // ft: points this close are the same point / on the line

function samePt(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) < WALL_TOL; }
// Where p projects onto line a→b (t: 0 at a, 1 at b) and how far off the line it is.
function projectOnto(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1e-12;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2;
  return { t, off: Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)) };
}
function ringOf(shape) { return shape.points.slice(0, -1).map(p => ({ x: p.x, y: p.y })); }
// Make p a vertex of the ring (inserting it into the wall it lies on); its index.
function ringVertex(ring, p) {
  const i = ring.findIndex(q => samePt(q, p));
  if (i >= 0) return i;
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k], b = ring[(k + 1) % ring.length], pr = projectOnto(p, a, b);
    if (pr.off < WALL_TOL && pr.t > 0 && pr.t < 1) { ring.splice(k + 1, 0, { x: p.x, y: p.y }); return k + 1; }
  }
  return -1;
}
// Drop the vertex at ring[i] if it is now just a point on a straight wall.
function dropIfStraight(ring, p) {
  const i = ring.findIndex(q => samePt(q, p));
  if (i < 0 || ring.length <= 3) return;
  const a = ring[(i - 1 + ring.length) % ring.length], b = ring[(i + 1) % ring.length];
  const pr = projectOnto(ring[i], a, b);
  if (pr.off < WALL_TOL && pr.t > 0 && pr.t < 1) ring.splice(i, 1);
}
// Curved walls survive a merge when the same wall (either direction) is in the result.
function carryArcs(points, sources) {
  const o = {};
  for (let i = 0; i < points.length - 1; i++) {
    const u = points[i], v = points[i + 1];
    for (const sh of sources) {
      if (!sh.arcs) continue;
      for (const k in sh.arcs) {
        const a = sh.points[+k], b = sh.points[+k + 1];
        if ((samePt(a, u) && samePt(b, v)) || (samePt(a, v) && samePt(b, u))) o[i] = sh.arcs[k];
      }
    }
  }
  return Object.keys(o).length ? o : undefined;
}

// The part of wall `wi` of `a` that also bounds `b` (collinear and overlapping by
// more than half a foot), as parameters along the wall, or null.
function sharedWallSpan(a, wi, b) {
  const p = a.points[wi], q = a.points[wi + 1], L = Math.hypot(q.x - p.x, q.y - p.y);
  if (L < WALL_TOL) return null;
  for (let j = 0; j < b.points.length - 1; j++) {
    const u = projectOnto(b.points[j], p, q), v = projectOnto(b.points[j + 1], p, q);
    if (u.off > WALL_TOL || v.off > WALL_TOL) continue;
    const t0 = Math.max(0, Math.min(u.t, v.t)), t1 = Math.min(1, Math.max(u.t, v.t));
    if ((t1 - t0) * L > 0.5) return { t0, t1 };
  }
  return null;
}

// One outline for `a` and `b` joined across wall `wi` of `a`, or null when they
// do not share it cleanly (the merged area must equal the two areas added up).
function mergeAcrossWall(a, wi, b) {
  const span = sharedWallSpan(a, wi, b);
  if (!span) return null;
  const p = a.points[wi], q = a.points[wi + 1];
  const at = t => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const s = at(span.t0), t = at(span.t1);
  const A = ringOf(a), B = ringOf(b);
  const as = ringVertex(A, s), atI = ringVertex(A, t);
  if (as < 0 || atI < 0) return null;
  const bs = ringVertex(B, s), bt = ringVertex(B, t);
  if (bs < 0 || bt < 0) return null;
  // Orient so A has the shared wall as head→tail; walk A from tail round to head,
  // then B (run the other way along the shared wall) from head round to tail.
  const n = A.length, m = B.length, idx = (R, p) => R.findIndex(r => samePt(r, p));
  let head = s, tail = t;
  if (!samePt(A[(idx(A, s) + 1) % n], t)) { if (!samePt(A[(idx(A, t) + 1) % n], s)) return null; head = t; tail = s; }
  let Bw = B;
  if (!samePt(Bw[(idx(Bw, tail) + 1) % m], head)) {
    Bw = B.slice().reverse();
    if (!samePt(Bw[(idx(Bw, tail) + 1) % m], head)) return null;
  }
  const out = [];
  for (let k = idx(A, tail); ; k = (k + 1) % n) { out.push(A[k]); if (samePt(A[k], head)) break; }
  for (let k = (idx(Bw, head) + 1) % m; !samePt(Bw[k], tail); k = (k + 1) % m) out.push(Bw[k]);
  dropIfStraight(out, s); dropIfStraight(out, t);
  for (let k = out.length - 1; k > 0; k--) if (samePt(out[k], out[k - 1])) out.splice(k, 1);
  if (out.length < 3) return null;
  const points = [...out, { ...out[0] }];
  const merged = { points, arcs: carryArcs(points, [a, b]) };
  if (Math.abs(shapeArea(merged) - shapeArea(a) - shapeArea(b)) > 1) return null;
  return merged;
}

// Wall `wi` removed by running its two neighbours on until their lines cross.
// Null when they are parallel or would meet unreasonably far away.
function extendNeighboursAcross(shape, wi) {
  const ring = ringOf(shape), n = ring.length;
  if (n < 4) return null;
  const p0 = ring[(wi - 1 + n) % n], p = ring[wi], q = ring[(wi + 1) % n], q1 = ring[(wi + 2) % n];
  const d1 = { x: p.x - p0.x, y: p.y - p0.y }, d2 = { x: q1.x - q.x, y: q1.y - q.y };
  const den = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(den) < 1e-9) return null;
  const k = ((q.x - p0.x) * d2.y - (q.y - p0.y) * d2.x) / den;
  const X = { x: p0.x + d1.x * k, y: p0.y + d1.y * k };
  const wl = Math.hypot(q.x - p.x, q.y - p.y);
  if (Math.hypot(X.x - p.x, X.y - p.y) > 3 * wl + 10 || Math.hypot(X.x - q.x, X.y - q.y) > 3 * wl + 10) return null;
  if (samePt(X, p) || samePt(X, q)) return null;   // that is just dropping a corner
  const out = ring.slice();
  out[wi] = X;
  out.splice((wi + 1) % n, 1);
  if (out.length < 3) return null;
  return [...out, { ...out[0] }];
}

// ----- Auto-extend (snap to next aligned vertex) -----
// Returns sorted candidates (closest first), each with { along, point, segment }.
function findAlignedCandidates(priorSegments, dir, start, shapes) {
  let x = start.x, y = start.y;
  const pts = [{ x, y }];
  for (const s of priorSegments) { x += s.dx; y += s.dy; pts.push({ x, y }); }
  const pen = pts[pts.length - 1];

  const rad = DIR_BASE[dir] * Math.PI / 180;
  const dx = Math.cos(rad), dy = Math.sin(rad);
  const tol = 0.05;
  const minForward = 0.01;

  const seen = new Set();
  const out = [];
  function add(p) {
    const key = `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    if (seen.has(key)) return;
    const along = (p.x - pen.x) * dx + (p.y - pen.y) * dy;
    const perp = Math.abs((p.x - pen.x) * (-dy) + (p.y - pen.y) * dx);
    if (along > minForward && perp < tol) {
      seen.add(key);
      out.push({
        along,
        point: { x: p.x, y: p.y },
        segment: { length: along, dir, angle: 0, dx: dx * along, dy: dy * along, raw: `${formatLength(along)} ${dir} (auto)` },
      });
    }
  }
  for (const sh of shapes) for (let i = 0; i < sh.points.length - 1; i++) add(sh.points[i]);
  for (const p of pts) add(p);

  // Perpendicular-projection candidates, ALWAYS merged in (not just a fallback).
  // A landing point where walking in `dir` brings the pen's MOVING coordinate in line
  // with another vertex — i.e. "walk up until my Y matches that vertex's Y". This gives
  // the nearer alignment options (e.g. line up with each step of a staircase) in addition
  // to any vertex sitting directly on the ray, so there's more than one candidate to
  // cycle through. On-ray hits already added above are de-duped by landing-point key.
  const isHoriz = Math.abs(dx) > Math.abs(dy);   // r/l move X; u/d move Y
  function addProj(p) {
    const perp = Math.abs((p.x - pen.x) * (-dy) + (p.y - pen.y) * dx);
    if (perp < tol) return;                      // already added as an on-ray candidate
    const landing = isHoriz ? { x: p.x, y: pen.y } : { x: pen.x, y: p.y };
    const along = (landing.x - pen.x) * dx + (landing.y - pen.y) * dy;
    if (along <= minForward) return;             // must be a forward walk in `dir`
    const key = `${landing.x.toFixed(3)},${landing.y.toFixed(3)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      along,
      point: landing,
      segment: { length: along, dir, angle: 0, dx: dx * along, dy: dy * along, raw: `${formatLength(along)} ${dir} (align)` },
    });
  }
  for (const sh of shapes) for (let i = 0; i < sh.points.length - 1; i++) addProj(sh.points[i]);
  for (const p of pts) addProj(p);

  out.sort((a, b) => a.along - b.along);
  return out;
}

// ----- Adding a walked piece to an area, or cutting it out of one -------------
// A small polygon overlay for the simple, mostly rectilinear outlines this app
// draws. Vertices of each ring are first snapped onto the other ring's vertices
// and walls (within WALL_TOL), so a piece walked against an existing wall shares
// that wall exactly instead of leaving a hairline gap or sliver. Every wall piece
// is then kept or dropped by which side of it lies inside the result.

function ptInRing(p, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// Distance in feet from a point to a shape: 0 inside it, else to its nearest wall
// (a curved wall counts as its chord).
function distToShape(p, shape) {
  const ring = ringOf(shape);
  if (ring.length < 2) return Infinity;
  if (ptInRing(p, ring)) return 0;
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy;
    const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2)) : 0;
    best = Math.min(best, Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy)));
  }
  return best;
}

// Which building(s) a measurement or a note belongs to. Neither carries a building
// name (an area can be handed to another building later), so it goes by where it
// sits: the building whose areas on `floor` are nearest its points. An exact tie
// (buildings drawn over one another) names each of them; [] when no building has an
// area on that floor.
function ownerBuildings(pts, shapes, floor, defaultBuilding) {
  const total = {};
  pts.forEach(p => {
    const near = {};
    shapes.forEach(sh => {
      if (sh.floor !== floor || !sh.points || sh.points.length < 3) return;
      const b = sh.building || defaultBuilding;
      near[b] = Math.min(b in near ? near[b] : Infinity, distToShape(p, sh));
    });
    Object.keys(near).forEach(b => { total[b] = (total[b] || 0) + near[b]; });
  });
  const names = Object.keys(total);
  if (!names.length) return [];
  const best = Math.min(...names.map(b => total[b]));
  return names.filter(b => total[b] - best < WALL_TOL);
}

// Arrange panels (sizes in drawing pixels) in a grid on a page area (page pixels):
// each column as wide as its widest panel, each row as tall as its tallest, `gap`
// between cells and `captionH` under each row. Tries every column count in
// `colChoices` and keeps the one that draws the panels largest.
function packPanelGrid(sizes, availW, availH, gap, captionH, colChoices) {
  const n = sizes.length;
  let best = null;
  (colChoices || sizes.map((_, i) => i + 1)).forEach(cols => {
    if (cols < 1 || cols > n) return;
    const rows = Math.ceil(n / cols);
    const colW = Array(cols).fill(0), rowH = Array(rows).fill(0);
    sizes.forEach((s, i) => {
      colW[i % cols] = Math.max(colW[i % cols], s.w);
      rowH[Math.floor(i / cols)] = Math.max(rowH[Math.floor(i / cols)], s.h);
    });
    const contentW = colW.reduce((a, b) => a + b, 0), contentH = rowH.reduce((a, b) => a + b, 0);
    const fixedW = gap * (cols - 1), fixedH = captionH * rows + gap * (rows - 1);
    const scale = Math.min((availW - fixedW) / contentW, (availH - fixedH) / contentH);
    if (!best || scale > best.scale * 1.001) best = { cols, rows, colW, rowH, contentW, contentH, fixedW, fixedH, scale };
  });
  return best;
}

// Move each vertex of `ring` onto a nearby vertex, or else a nearby wall, of `other`.
function snapRingTo(ring, other) {
  return ring.map(p => {
    const v = other.find(q => samePt(p, q));
    if (v) return { x: v.x, y: v.y };
    for (let k = 0; k < other.length; k++) {
      const a = other[k], b = other[(k + 1) % other.length], pr = projectOnto(p, a, b);
      if (pr.off < WALL_TOL && pr.t > 0 && pr.t < 1) return { x: a.x + (b.x - a.x) * pr.t, y: a.y + (b.y - a.y) * pr.t };
    }
    return { x: p.x, y: p.y };
  });
}

// Where segments a→b and c→d cross strictly inside both, or null.
function segCross(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den, u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  if (t <= 1e-9 || t >= 1 - 1e-9 || u <= 1e-9 || u >= 1 - 1e-9) return null;
  return { x: a.x + r.x * t, y: a.y + r.y * t };
}

// Drop vertices that repeat their neighbour (closer than WALL_TOL, a 0'0" wall)
// or sit on a straight run between their neighbours (within 1/8"), on an open ring.
const STRAIGHT_TOL = 0.01;
function cleanRing(ring) {
  let out = ring.slice(), changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i - 1 + out.length) % out.length], p = out[i], b = out[(i + 1) % out.length];
      if (samePt(a, p)) { out.splice(i, 1); changed = true; break; }
      const pr = projectOnto(p, a, b);
      if (pr.off < STRAIGHT_TOL && pr.t > 0 && pr.t < 1) { out.splice(i, 1); changed = true; break; }
    }
  }
  return out;
}

// Boolean of two closed outlines (`points` arrays whose last point repeats the
// first). op: 'union' | 'difference' (a minus b) | 'intersection'.
// Returns { rings, pinched }: each ring closed, interior on the same turning side
// as `a`; `pinched` when two parts of the result only touch at a corner.
function polygonBoolean(aPts, bPts, op) {
  let A = aPts.slice(0, -1).map(p => ({ x: p.x, y: p.y }));
  let B = snapRingTo(bPts.slice(0, -1), A);
  A = snapRingTo(A, B);
  const nodes = [];
  const nodeId = p => {
    for (let i = 0; i < nodes.length; i++) if (samePt(nodes[i], p)) return i;
    nodes.push({ x: p.x, y: p.y });
    return nodes.length - 1;
  };
  A.forEach(nodeId); B.forEach(nodeId);
  const edges = R => R.map((p, i) => [p, R[(i + 1) % R.length]]);
  const eA = edges(A), eB = edges(B);
  for (const [a, b] of eA) for (const [c, d] of eB) { const x = segCross(a, b, c, d); if (x) nodeId(x); }
  // Wall pieces between consecutive nodes along each wall, deduplicated.
  const pieces = new Map();
  for (const [a, b] of [...eA, ...eB]) {
    const on = [];
    nodes.forEach((n, id) => {
      const pr = projectOnto(n, a, b);
      if (pr.off < WALL_TOL && pr.t > -1e-6 && pr.t < 1 + 1e-6) on.push({ id, t: pr.t });
    });
    on.sort((p, q) => p.t - q.t);
    for (let k = 0; k < on.length - 1; k++) {
      const u = on[k].id, v = on[k + 1].id;
      if (u !== v) pieces.set(Math.min(u, v) + ':' + Math.max(u, v), [u, v]);
    }
  }
  const keep = p => {
    const ia = ptInRing(p, A), ib = ptInRing(p, B);
    return op === 'union' ? ia || ib : op === 'intersection' ? ia && ib : ia && !ib;
  };
  // Directed boundary edges, result on the left (screen coordinates, Y down).
  const out = new Map();
  for (const [u, v] of pieces.values()) {
    const p = nodes[u], q = nodes[v], L = Math.hypot(q.x - p.x, q.y - p.y);
    if (L < 1e-9) continue;
    const d = Math.min(0.01, L / 4), m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const nx = (q.y - p.y) / L, ny = -(q.x - p.x) / L;           // left of p→q on screen
    const inL = keep({ x: m.x + nx * d, y: m.y + ny * d }), inR = keep({ x: m.x - nx * d, y: m.y - ny * d });
    if (inL === inR) continue;
    const [s, e] = inL ? [u, v] : [v, u];
    if (!out.has(s)) out.set(s, []);
    out.get(s).push(e);
  }
  let pinched = false;
  for (const l of out.values()) if (l.length > 1) pinched = true;
  const rings = [];
  for (const [s0] of out) {
    while (out.get(s0) && out.get(s0).length) {
      const ring = [];
      let cur = s0, guard = 0;
      while (guard++ < 10000) {
        const l = out.get(cur);
        if (!l || !l.length) break;
        ring.push(nodes[cur]);
        cur = l.shift();
        if (cur === s0) break;
      }
      const r = cleanRing(ring);
      if (r.length >= 3) rings.push(r);
    }
  }
  const sA = polygonSignedArea(aPts) >= 0;
  return {
    pinched,
    rings: rings.map(r => {
      const c = [...r, { ...r[0] }];
      return (polygonSignedArea(c) >= 0) === sA ? c : c.reverse();
    }),
  };
}

// Start the closed ring `pts` at the point nearest `ref[0]`, so the first walls
// of an edited area stay where they were.
function rotateRingTo(pts, ref) {
  const r = pts.slice(0, -1);
  let best = 0, bd = Infinity;
  r.forEach((p, i) => { const d = Math.hypot(p.x - ref[0].x, p.y - ref[0].y); if (d < bd) { bd = d; best = i; } });
  const o = [...r.slice(best), ...r.slice(0, best)];
  return [...o, { ...o[0] }];
}

// Overlap area of two outlines (straight walls), in square feet.
function overlapArea(aPts, bPts) {
  return polygonBoolean(aPts, bPts, 'intersection').rings.reduce((s, r) => s + polygonArea(r), 0);
}

// The outline `shape` would have after adding (op 'union') or cutting out
// (op 'difference') the closed outline `piecePts`, or { error } when the result
// would not be one simple area. Walls that survive whole keep their curve and
// dimension-label nudge; a curved wall the piece would touch blocks the edit.
function shapeWithPiece(shape, piecePts, op) {
  const res = polygonBoolean(shape.points, piecePts, op);
  if (!res.rings.length) return { error: op === 'union' ? 'nothing left' : 'it would remove the whole area' };
  if (res.rings.length > 1 || res.pinched) {
    return { error: op === 'union' ? 'they don’t share a wall' : 'it would leave a hole or split the area in two' };
  }
  const points = rotateRingTo(tidyOutline(res.rings[0]), shape.points);
  const wallMap = map => remapByWall(map, i => {
    const a = shape.points[i], b = shape.points[i + 1];
    for (let j = 0; j < points.length - 1; j++) if (samePt(points[j], a) && samePt(points[j + 1], b)) return j;
    return null;
  });
  const arcs = wallMap(shape.arcs);
  if (Object.keys(shape.arcs || {}).length !== Object.keys(arcs || {}).length) return { error: 'it would cut a curved wall' };
  return { points, arcs, dimOffsets: wallMap(shape.dimOffsets) };
}

// A closed outline without 0'0" walls or straight-through corners. The closing
// point is made to repeat the first exactly.
function tidyOutline(points) {
  let r = points.slice(0, -1);
  if (!samePt(points[points.length - 1], points[0])) r = points.slice();
  r = cleanRing(r);
  return [...r.map(p => ({ x: p.x, y: p.y })), { x: r[0].x, y: r[0].y }];
}

// The closed outline `piecePts` with each corner moved onto a nearby corner of
// any of `shapes`, or else onto a nearby wall, so the edits made to several
// areas from one piece agree to the last digit (no hairline between them).
function snapPieceToShapes(piecePts, shapes) {
  let r = piecePts.slice(0, -1);
  const rings = shapes.map(ringOf);
  r = r.map(p => { for (const R of rings) { const v = R.find(q => samePt(p, q)); if (v) return { x: v.x, y: v.y }; } return p; });
  for (const R of rings) r = snapRingTo(r, R);
  return tidyOutline([...r, { ...r[0] }]);
}

// Distances (ascending) that moving the points `moving` in direction `dir`
// (r l u d) would take one of them into line with a corner in `fixed`: on the
// same line, or level with it across. Uses the walk's aligned-corner search.
function alignedMoveSteps(moving, dir, fixed) {
  if (!fixed.length) return [];
  const shape = { points: [...fixed, fixed[0]] };
  const alongs = [];
  for (const p of moving) for (const c of findAlignedCandidates([], dir, p, [shape])) alongs.push(c.along);
  alongs.sort((a, b) => a - b);
  const out = [];
  for (const a of alongs) if (!out.length || a - out[out.length - 1] > 0.01) out.push(a);
  return out;
}

// ----- Moving a wall or corner together with the areas joined to it -----------
// Other areas that share the moved wall or corner of `shape`, with the corners of
// theirs that should move by the same vector: for a corner, their corners at the
// same spot; for a wall, their corners lying on it (within its span). Where a
// neighbour's straight wall runs on past an end of the moved wall, a corner is
// inserted there first (insertVertexOnWall re-keys dimOffsets/arcs), so only the
// shared part moves. With `insert` false nothing is changed (a preview: the
// neighbour is reported whenever it shares any of the wall).
// Returns [{ shape, idxs }]. Call it before moving `shape` itself.
function joinedMoveTargets(shape, kind, idx, others, insert = true) {
  const a = shape.points[idx], b = kind === 'wall' ? shape.points[idx + 1] : null;
  const out = [];
  for (const o of others) {
    if (o === shape) continue;
    if (kind !== 'wall') {
      const idxs = [];
      for (let k = 0; k < o.points.length - 1; k++) if (samePt(o.points[k], a)) idxs.push(k);
      if (idxs.length) out.push({ shape: o, idxs });
      continue;
    }
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L < WALL_TOL) continue;
    const onSpan = q => { const pr = projectOnto(q, a, b); return pr.off < WALL_TOL && pr.t * L > -WALL_TOL && pr.t * L < L + WALL_TOL; };
    // A straight wall of o along the moved wall, overlapping it by more than a point.
    const overlaps = j => {
      if (o.arcs && o.arcs[j]) return false;
      const p = o.points[j], q = o.points[j + 1], u = projectOnto(p, a, b), v = projectOnto(q, a, b);
      if (u.off > WALL_TOL || v.off > WALL_TOL) return false;
      return (Math.min(1, Math.max(u.t, v.t)) - Math.max(0, Math.min(u.t, v.t))) * L > WALL_TOL;
    };
    let shared = false;
    for (let j = 0; j < o.points.length - 1; j++) if (overlaps(j)) shared = true;
    if (!shared && !o.points.slice(0, -1).some(onSpan)) continue;
    if (!insert) { out.push({ shape: o, idxs: [] }); continue; }
    // Corner where the moved wall's ends fall inside one of o's overlapping walls.
    for (const end of [a, b]) {
      for (let j = 0; j < o.points.length - 1; j++) {
        if (!overlaps(j)) continue;
        const p = o.points[j], q = o.points[j + 1], pr = projectOnto(end, p, q);
        if (pr.off < WALL_TOL && pr.t > 0 && pr.t < 1 && !samePt(end, p) && !samePt(end, q)) { insertVertexOnWall(o, j, pr.t); break; }
      }
    }
    // At an end of the moved wall, if o's wall carries on straight past it, the
    // corner there is doubled: the copy on the outside stays, the inside one moves,
    // so o steps out square instead of slanting.
    const beyond = q => { const pr = projectOnto(q, a, b); return pr.off < WALL_TOL && (pr.t * L < -WALL_TOL || pr.t * L > L + WALL_TOL); };
    const stays = new Set();
    for (const end of [a, b]) {
      const m = o.points.length - 1;
      const k = o.points.findIndex((q, i) => i < m && samePt(q, end));
      if (k < 0) continue;
      const prev = o.points[(k - 1 + m) % m], next = o.points[(k + 1) % m];
      if (beyond(prev)) { insertVertexOnWall(o, (k - 1 + m) % m, 1); stays.add(o.points[k === 0 ? m : k]); }
      else if (beyond(next)) { insertVertexOnWall(o, k, 0); stays.add(o.points[k + 1]); }
    }
    const idxs = [];
    for (let k = 0; k < o.points.length - 1; k++) if (onSpan(o.points[k]) && !stays.has(o.points[k])) idxs.push(k);
    if (idxs.length) out.push({ shape: o, idxs });
  }
  return out;
}
// Move the corners joinedMoveTargets() found, then tidy each outline.
function moveJoinedTargets(targets, dx, dy) {
  for (const { shape, idxs } of targets) {
    for (const k of idxs) { shape.points[k].x += dx; shape.points[k].y += dy; syncClosure(shape, k); }
    rebuildSegments(shape);
    mergeRepeatedCorners(shape);
  }
}

// ----- Overlapping areas -------------------------------------------------------
// Pairs of areas on the same floor and building that cover the same ground by
// more than `minArea` sq ft (a real double count, not rounding). Open types drawn
// dashed (porch, deck, patio, balcony, carport) may sit over or under other areas and are skipped.
// Walls are taken as straight (curves ignored). Returns
// [{ a, b, area, rings }] with `rings` the overlap outline(s).
function findOverlaps(shapes, minArea = 0.5) {
  const solid = shapes.filter(sh => !(TYPES[sh.type] && TYPES[sh.type].dashed) && sh.points.length >= 4);
  const out = [];
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i], b = solid[j];
      if (a.floor !== b.floor || (a.building || '') !== (b.building || '')) continue;
      if (!bboxesOverlap(a.points, b.points)) continue;
      const rings = polygonBoolean(a.points, b.points, 'intersection').rings;
      const area = rings.reduce((s, r) => s + polygonArea(r), 0);
      if (area > minArea) out.push({ a, b, area, rings });
    }
  }
  return out;
}
function bboxesOverlap(p, q) {
  const box = pts => pts.reduce((m, v) => ({ x0: Math.min(m.x0, v.x), y0: Math.min(m.y0, v.y), x1: Math.max(m.x1, v.x), y1: Math.max(m.y1, v.y) }),
    { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const A = box(p), B = box(q);
  return A.x0 < B.x1 - 1e-9 && B.x0 < A.x1 - 1e-9 && A.y0 < B.y1 - 1e-9 && B.y0 < A.y1 - 1e-9;
}

// Settle an overlap: `loser` gives up the overlap rings (from findOverlaps) to the
// area that keeps them. Returns the loser's new { points, arcs, dimOffsets }, or
// { error } when the cut would split it, leave a hole or cut a curved wall.
function cutOverlapFrom(loser, rings) {
  let cur = { points: loser.points, arcs: loser.arcs, dimOffsets: loser.dimOffsets };
  for (const r of rings) {
    const res = shapeWithPiece(cur, r, 'difference');
    if (res.error) return res;
    cur = res;
  }
  return cur;
}

// ----- Area label layout ---------------------------------------------------------
// A label may carry line breaks the user typed: "|", a typed "\n", or a real newline.
// labelParts() gives the lines they asked for; plainLabel() the same text on one line
// (lists, headings, menus).
function labelParts(label) {
  return String(label == null ? '' : label).split(/\s*(?:\||\\n|\r?\n)\s*/).map(s => s.trim()).filter(Boolean);
}
function plainLabel(label) { return labelParts(label).join(' '); }

// Break `text` on spaces (never inside a word) into lines no wider than `maxW`, at most
// `maxLines` of them, as even in width as that line count allows. `measure(str)` gives
// a width in the same units as maxW. A single word wider than maxW stays whole.
function wrapLabelWords(text, maxW, maxLines, measure) {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (words.length < 2) return [words.join(' ')];
  let count = 1, cur = words[0];
  for (let i = 1; i < words.length; i++) {
    if (measure(cur + ' ' + words[i]) <= maxW) cur += ' ' + words[i];
    else { count++; cur = words[i]; }
  }
  const n = Math.min(count, maxLines, words.length);
  if (n < 2) return [words.join(' ')];
  // Fewest-width split into exactly n lines.
  let best = null;
  const walk = (start, left, lines, widest) => {
    if (best && widest >= best.widest) return;
    if (left === 1) {
      const line = words.slice(start).join(' ');
      const w = Math.max(widest, measure(line));
      if (!best || w < best.widest) best = { widest: w, lines: [...lines, line] };
      return;
    }
    for (let end = start + 1; end <= words.length - (left - 1); end++) {
      const line = words.slice(start, end).join(' ');
      walk(end, left - 1, [...lines, line], Math.max(widest, measure(line)));
    }
  };
  walk(0, n, [], 0);
  return best.lines;
}

// Width of the inside of a polygon along the horizontal (or vertical) line through
// `c`: the stretch between the two walls either side of c. null when c is outside.
// Walls are taken as straight.
function insideSpan(pts, c, horizontal) {
  const u = p => horizontal ? p.x : p.y, v = p => horizontal ? p.y : p.x;
  const cv = v(c), cu = u(c), hits = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if ((v(a) > cv) === (v(b) > cv)) continue;
    hits.push(u(a) + (cv - v(a)) / (v(b) - v(a)) * (u(b) - u(a)));
  }
  hits.sort((p, q) => p - q);
  for (let i = 0; i + 1 < hits.length; i += 2) if (cu >= hits[i] && cu <= hits[i + 1]) return hits[i + 1] - hits[i];
  return null;
}

// ----- Rotating a sketch by quarter turns -----
// rotateSketchParts turns the chosen shapes, measurements and notes by 90 degrees about
// one pivot, in place. `turns` is 1 for clockwise (as seen on the drawing, y runs down),
// -1 for counter-clockwise. `scope` is { shapeIds, annotationIdx, labelIds } (arrays).
// The pivot is the centre of the bounding box of everything turned, snapped to a whole
// inch so every corner stays on the inch grid. Walls are re-walked from the turned
// corners (r becomes d, d becomes l ...); lengths and arcs, so areas, are untouched,
// and moved label positions (labelOffset, dimOffsets) turn with their shapes.
// Returns { pivot, shapes, annotations, labels }, or null when nothing was chosen.
function quarterPivot(data, scope) {
  const ids = new Set(scope.shapeIds || []), pts = [];
  (data.shapes || []).forEach(sh => { if (ids.has(sh.id)) pts.push(...shapeExtentPoints(sh)); });
  (scope.annotationIdx || []).forEach(i => { const a = (data.annotations || [])[i]; if (a) pts.push(a.a, a.b); });
  const lids = new Set(scope.labelIds || []);
  (data.labels || []).forEach(l => { if (lids.has(l.id)) pts.push({ x: l.x, y: l.y }); });
  if (!pts.length) return null;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const snap = v => Math.round(v * 12) / 12;
  return { x: snap((Math.min(...xs) + Math.max(...xs)) / 2), y: snap((Math.min(...ys) + Math.max(...ys)) / 2) };
}

function rotateSketchParts(data, scope, turns) {
  const pivot = quarterPivot(data, scope);
  if (!pivot) return null;
  const cw = turns > 0;
  const clean = v => { const r = Math.round(v * 1e9) / 1e9; return r === 0 ? 0 : r; };   // no -0, no float dust
  const pt = p => cw ? { x: clean(pivot.x - (p.y - pivot.y)), y: clean(pivot.y + (p.x - pivot.x)) }
                     : { x: clean(pivot.x + (p.y - pivot.y)), y: clean(pivot.y - (p.x - pivot.x)) };
  const vec = o => cw ? { dx: clean(-o.dy), dy: clean(o.dx) } : { dx: clean(o.dy), dy: clean(-o.dx) };
  const ids = new Set(scope.shapeIds || []);
  let shapes = 0, annotations = 0, labels = 0;
  (data.shapes || []).forEach(sh => {
    if (!ids.has(sh.id)) return;
    sh.points = sh.points.map(pt);
    rebuildSegments(sh);
    if (sh.detail && typeof fpTransform === 'function') fpTransform(sh, pt);   // floor plan detail turns with its area (floorplan.js)
    if (sh.labelOffset) sh.labelOffset = vec(sh.labelOffset);
    if (sh.dimOffsets) { const o = {}; for (const k in sh.dimOffsets) o[k] = vec(sh.dimOffsets[k]); sh.dimOffsets = o; }
    shapes++;
  });
  (scope.annotationIdx || []).forEach(i => {
    const a = (data.annotations || [])[i];
    if (a) { a.a = pt(a.a); a.b = pt(a.b); annotations++; }
  });
  const lids = new Set(scope.labelIds || []);
  (data.labels || []).forEach(l => { if (lids.has(l.id)) { const p = pt(l); l.x = p.x; l.y = p.y; labels++; } });
  return { pivot, shapes, annotations, labels };
}
