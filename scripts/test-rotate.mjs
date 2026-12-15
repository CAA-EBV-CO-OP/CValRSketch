/* CValR Sketch: rotate by quarter turns (rotateSketchParts in core.js). Made-up sketch, no client data.
 * Run from the repository root:  node --test scripts/test-rotate.mjs
 * Areas never change, four turns give the sketch back, other floors turn about the same
 * pivot, shapes outside the scope stay put, and the page offers the commands.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = (rel) => readFile(new URL('../' + rel, import.meta.url), 'utf8');
const core = await read('core.js');
const ctx = vm.createContext({ Math, JSON, Set, Object, Array, Number, console });
vm.runInContext(core + '\n;this.api = { rotateSketchParts, quarterPivot, shapeArea, rebuildSegments };', ctx);
const api = ctx.api;

function rect(id, x, y, w, h, floor = 'main', extra = {}) {
  const sh = { id, floor, building: 'Outbuildings', type: 'living', label: 'S' + id,
    points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }, { x, y }], segments: [], ...extra };
  api.rebuildSegments(sh);
  return sh;
}
const sketch = () => ({
  shapes: [rect(1, 0, 0, 24, 24), rect(2, 0, -12 - 1 / 6, 24, 12 + 1 / 6), rect(3, 0, 24, 24, 12),
    rect(4, 0, 0, 24, 24, 'upper', { labelOffset: { dx: 1, dy: 2 }, dimOffsets: { 0: { dx: 0, dy: -1 } } }),
    rect(9, 100, 100, 10, 10)],
  annotations: [{ a: { x: 0, y: 0 }, b: { x: 24, y: 0 }, floor: 'main' }],
  labels: [{ id: 1, x: 5, y: 5, text: 'note', floor: 'main' }],
});
const copy = (o) => JSON.parse(JSON.stringify(o));
const scopeAll = { shapeIds: [1, 2, 3, 4], annotationIdx: [0], labelIds: [1] };
const near = (a, b) => Math.abs(a - b) < 1e-6;

test('clockwise turns walks r to d, d to l, l to u, u to r', () => {
  const d = sketch();
  api.rotateSketchParts(d, { shapeIds: [1] }, 1);
  assert.deepEqual(copy(d.shapes[0].segments.map(s => s.dir)), ['d', 'l', 'u', 'r']);
  api.rotateSketchParts(d, { shapeIds: [1] }, -1);
  assert.deepEqual(copy(d.shapes[0].segments.map(s => s.dir)), ['r', 'd', 'l', 'u']);
});

test('areas do not change, and four turns give the sketch back', () => {
  for (const turns of [1, -1]) {
    const d = sketch(), before = copy(d);
    const areas = d.shapes.map(s => api.shapeArea(s));
    for (let i = 0; i < 4; i++) {
      api.rotateSketchParts(d, scopeAll, turns);
      d.shapes.forEach((s, k) => assert.ok(near(api.shapeArea(s), areas[k])));
    }
    d.shapes.forEach((s, i) => {
      s.points.forEach((p, k) => {
        assert.ok(near(p.x, before.shapes[i].points[k].x) && near(p.y, before.shapes[i].points[k].y));
      });
      assert.deepEqual(copy(s.segments.map(x => x.dir)), before.shapes[i].segments.map(x => x.dir));
    });
    assert.deepEqual(copy(d.shapes[3].labelOffset), before.shapes[3].labelOffset);
    assert.deepEqual(copy(d.shapes[3].dimOffsets), before.shapes[3].dimOffsets);
    assert.deepEqual(copy(d.annotations), before.annotations);
    assert.deepEqual(copy(d.labels), before.labels);
  }
});

test('the example: lean-tos above and below end up right and left, areas 576, 292, 288', () => {
  const d = sketch();
  api.rotateSketchParts(d, { shapeIds: [1, 2, 3] }, 1);
  const [shop, up, down] = d.shapes;
  assert.deepEqual([shop, up, down].map(s => Math.round(api.shapeArea(s))), [576, 292, 288]);
  const cx = s => s.points.slice(0, 4).reduce((t, p) => t + p.x, 0) / 4;
  assert.ok(cx(down) < cx(shop) && cx(shop) < cx(up), 'the one that was below is now left, the one above is right');
});

test('all floors share one pivot and shapes outside the scope stay put', () => {
  const d = sketch(), outside = copy(d.shapes[4]);
  const res = api.rotateSketchParts(d, scopeAll, 1);
  assert.deepEqual(copy(d.shapes[4]), outside);
  assert.equal(res.shapes, 4);
  // the upper floor sat exactly over the shop, so it still does
  assert.deepEqual(copy(d.shapes[3].points), copy(d.shapes[0].points));
  assert.deepEqual(copy(d.shapes[3].labelOffset), { dx: -2, dy: 1 });
  assert.deepEqual(copy(d.shapes[3].dimOffsets[0]), { dx: 1, dy: 0 });
});

test('the pivot is the bounding-box centre snapped to the inch, and corners stay on the inch grid', () => {
  const d = { shapes: [rect(1, 0, 0, 10 + 1 / 12, 7)] };
  const p = api.quarterPivot(d, { shapeIds: [1] });
  assert.ok(near(p.x * 12, Math.round(p.x * 12)) && near(p.y * 12, Math.round(p.y * 12)));
  api.rotateSketchParts(d, { shapeIds: [1] }, 1);
  d.shapes[0].points.forEach(q => { assert.ok(near(q.x * 12, Math.round(q.x * 12))); assert.ok(near(q.y * 12, Math.round(q.y * 12))); });
});

test('nothing chosen turns nothing', () => {
  assert.equal(api.rotateSketchParts(sketch(), { shapeIds: [] }, 1), null);
});

test('the page offers the commands in the shape menu, the canvas menu, the building bar and the fence panel', async () => {
  const html = await read('index.html');
  for (const needle of ["'rotshape+'", "'rotbuilding-'", 'openCanvasMenu(ev)', 'id="btn-rotate-cw"', 'data-act="rotateFenceCW"', 'rotateSketchParts(state, scope, turns)', 'name="rot-floors"']) {
    assert.ok(html.includes(needle), needle);
  }
  assert.ok(html.includes('#rotate-notice { display: none; }'));
});

// ----- rotateCollect (index.html): which parts each scope picks up ------------------
const pageHtml = await read('index.html');
const fnStart = pageHtml.indexOf('function rotateBuildingName()');
const fnEnd = pageHtml.indexOf('function rotateMenuItems()');
assert.ok(fnStart > 0 && fnEnd > fnStart, 'rotateCollect source found');
const cctx = vm.createContext({ Math, JSON, Set, Object, Array, Number, console });
vm.runInContext(core + `
var state = null, view = 'all', whole = null;
function viewBuildingOrAll() { return view; }
function buildingsPresent() { return [...new Set(state.shapes.map(s => s.building || DEFAULT_BUILDING))]; }
function fencedWhole() { return whole; }
` + pageHtml.slice(fnStart, fnEnd) + '\n;this.rc = { rotateCollect, set(s, v, w) { state = s; view = v; whole = w; } };', cctx);
const rc = cctx.rc;

function world() {
  const s = sketch();
  s.floors = ['main', 'upper'];
  s.activeFloor = 'main';
  s.shapes.push(rect(5, 0, 0, 24, 24, 'main', { building: 'Barn' }));
  s.annotations.push({ a: { x: 100, y: 100 }, b: { x: 110, y: 100 }, floor: 'main' },
    { a: { x: 2, y: 2 }, b: { x: 6, y: 2 }, floor: 'upper' });
  s.labels.push({ id: 2, x: 105, y: 105, text: 'far', floor: 'main' }, { id: 3, x: 5, y: 5, text: 'up', floor: 'upper' });
  return s;
}
const collect = (kind, sh, all, view = 'all', whole = null) => {
  const s = world();
  rc.set(s, view, whole);
  return rc.rotateCollect(kind, kind === 'shape' ? s.shapes.find(x => x.id === sh) : null, all);
};
const sorted = r => ({ shapeIds: [...r.shapeIds].sort(), annotationIdx: [...r.annotationIdx].sort(), labelIds: [...r.labelIds].sort() });

test('rotateCollect, shape: this floor only, or the stacked shape on other floors too', () => {
  const here = sorted(collect('shape', 1, false));
  assert.deepEqual(here.shapeIds, [1]);
  assert.deepEqual(here.annotationIdx, [0]);
  assert.deepEqual(here.labelIds, [1]);
  const all = sorted(collect('shape', 1, true));
  assert.deepEqual(all.shapeIds, [1, 4]);
  assert.deepEqual(all.annotationIdx, [0, 2]);
  assert.deepEqual(all.labelIds, [1, 3]);
});

test('rotateCollect, shape: nearby shapes, far notes and other buildings stay out', () => {
  const all = collect('shape', 1, true);
  for (const id of [2, 3, 5, 9]) assert.ok(!all.shapeIds.includes(id), 'shape ' + id);
  assert.ok(!all.annotationIdx.includes(1));
  assert.ok(!all.labelIds.includes(2));
});

test('rotateCollect, fence: only what the fence caught whole', () => {
  const whole = { shapes: [1, 3], anns: [0] };
  const here = sorted(collect('fence', null, false, 'all', whole));
  assert.deepEqual(here.shapeIds, [1, 3]);
  assert.deepEqual(here.annotationIdx, [0]);
  const all = sorted(collect('fence', null, true, 'all', whole));
  assert.ok(all.shapeIds.includes(1) && all.shapeIds.includes(3));
  assert.ok(!all.shapeIds.includes(2) && !all.shapeIds.includes(9) && !all.shapeIds.includes(5));
  const none = collect('fence', null, true, 'all', { shapes: [], anns: [] });
  assert.deepEqual(none.shapeIds, []);
});

test('rotateCollect, building: every shape of the named building, on this floor or all', () => {
  const here = sorted(collect('building', null, false, 'Outbuildings'));
  assert.deepEqual(here.shapeIds, [1, 2, 3, 9]);
  const all = sorted(collect('building', null, true, 'Outbuildings'));
  assert.deepEqual(all.shapeIds, [1, 2, 3, 4, 9]);
  assert.ok(!all.shapeIds.includes(5), 'other building stays');
  const barn = sorted(collect('building', null, false, 'Barn'));
  assert.deepEqual(barn.shapeIds, [5]);
});

test('rotateCollect, building: with several present and none picked, nothing is collected', () => {
  assert.equal(collect('building', null, true, 'all').shapeIds.length, 0);
});
