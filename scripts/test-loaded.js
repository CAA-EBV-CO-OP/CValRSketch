#!/usr/bin/env node
// Checks for cleanLoadedProject in core.js: a loaded file keeps what a person typed
// and what the app itself writes, and loses anything that is not what its field is for.
// Made-up sketch, no client data. Run from the repository root:  node scripts/test-loaded.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { console, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8') + ';this.clean = cleanLoadedProject;', ctx);
const clean = d => JSON.parse(JSON.stringify(ctx.clean(JSON.parse(JSON.stringify(d)))));

let failed = 0;
const ok = (name, cond) => { console.log((cond ? 'ok   ' : 'FAIL ') + name); if (!cond) failed++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ring = pts => [...pts.map(([x, y]) => ({ x, y })), { x: pts[0][0], y: pts[0][1] }];
const MARK = `x'"><b>not a value</b>`;
const project = () => ({
  segments: [{ length: 5, dir: 'r', angle: 0, dx: 5, dy: 0, raw: `5'0" r` }],
  shapes: [
    { id: 1, label: `Bob's "den" & office`, type: 'living', floor: 'main', building: 'Dwelling 1', points: ring([[0, 0], [10, 0], [10, 10], [0, 10]]), segments: [],
      style: { color: '#aabbcc', pattern: 'dots' }, labelLayout: 'auto', arcs: { 0: 1.5 }, dimOffsets: { 1: 2 }, labelOffset: { dx: 1, dy: -1 } },
    { id: 2, label: 'Shop', type: 'shop', floor: 'main', building: 'Outbuildings', points: ring([[30, 0], [40, 0], [40, 10], [30, 10]]), segments: [] },
  ],
  floors: ['basement', 'main', 'upper', 'other'], buildings: ['Dwelling 1', 'Outbuildings'], activeFloor: 'main', viewBuilding: 'all',
  mode: 'walk', nextShapeId: 3, startPoint: null,
  annotations: [{ a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, floor: 'main' }],
  basements: { 'Dwelling 1': { areaOverride: null, pctFinished: 80 } },
  labels: [{ id: 1, x: 2, y: 2, text: 'A note\nwith <two> lines', floor: 'main', headingFirst: true }], nextLabelId: 2,
  underlay: { src: 'data:image/jpeg;base64,AAAA', w: 10, h: 10, x: 0, y: 0, ftPerPx: 1, opacity: 0.5, floor: 'main', locked: false, onTop: false, name: 'scan 1.jpg' },
  subject: '123 Sample Rd, Anytown', subtitle: 'Sample "sketch"',
  settings: { showSegmentLabels: true, ghostOpacity: 0.45, exportPageSize: 'letter-portrait', defaultLengthEditMode: 'stretch-end', ghostDimFloors: ['upper'], typeStyles: { living: { color: '#ddeeff', pattern: 'hatch' } } },
});

// 1. What the app writes comes back unchanged.
ok('an honest project is unchanged', same(clean(project()), project()));
const sample = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'sample-house.json'), 'utf8'));
ok('docs/sample-house.json is unchanged', same(clean(sample), sample));

// 2. Typed text keeps every character.
const c = clean(project());
ok('a label keeps quotes and ampersands', c.shapes[0].label === `Bob's "den" & office`);
ok('a note keeps angle brackets and line breaks', c.labels[0].text === 'A note\nwith <two> lines');
ok('a wall entry keeps its foot and inch marks', c.segments[0].raw === `5'0" r`);

// 3. Every field that is not typed text must be a number, true/false or a plain word.
const paths = [];
(function walk(o, p) {
  if (Array.isArray(o)) o.forEach((v, i) => walk(v, p.concat(i)));
  else if (o && typeof o === 'object') Object.keys(o).forEach(k => walk(o[k], p.concat(k)));
  else paths.push(p);
})(project(), []);
const FREE = new Set(['label', 'text', 'subject', 'subtitle', 'raw', 'name', 'floor', 'building', 'activeFloor', 'viewBuilding']);
const FREE_LISTS = new Set(['floors', 'buildings', 'ghostDimFloors']);
let leaked = [];
for (const p of paths) {
  const last = p[p.length - 1], parent = p[p.length - 2];
  if (FREE.has(last) || FREE_LISTS.has(parent)) continue;
  const d = project(); let o = d; for (let i = 0; i < p.length - 1; i++) o = o[p[i]]; o[last] = MARK;
  let out; try { out = JSON.stringify(clean(d)); } catch (e) { out = ''; }
  if (out.includes('not a value')) leaked.push(p.join('.'));
}
ok('no other field carries text it should not (' + paths.length + ' fields tried)' + (leaked.length ? ': ' + leaked.join(', ') : ''), leaked.length === 0);

// 4. Names used as keys, and things that are not sketch data at all.
let d = project(); d.settings.typeStyles[MARK] = { color: '#ffffff', pattern: 'none' };
ok('a palette entry with an odd name is left out', !JSON.stringify(clean(d)).includes('not a value'));
d = project(); d.shapes[0].style.color = 'red; ' + MARK;
ok('a colour must be a hex colour', clean(d).shapes[0].style.color === undefined);
d = project(); d.underlay.src = 'https://example.invalid/picture.png';
ok('an underlay must be an image stored in the file', clean(d).underlay === null);
d = project(); d.undoStack = ['{}']; d.redoStack = ['{}'];
ok('undo history from a file is not carried in', !('undoStack' in clean(d)) && !('redoStack' in clean(d)));
d = project(); d.shapes.push({ id: 9, label: 'no walls', type: 'living', floor: 'main', points: 'nothing' });
ok('an area without points is left out', clean(d).shapes.length === 2);
d = project(); d.shapes[1].id = 1;
ok('two areas never share an id', new Set(clean(d).shapes.map(s => s.id)).size === 2);
let threw = false; try { ctx.clean([1, 2, 3]); } catch (e) { threw = true; }
ok('something that is not a project is refused', threw);
d = project();
d.exportPanels = [{ layout: 'horizontal', building: 'all', floor: 'Games room (upper)', x: 12.5, y: -3 },
                  { layout: 'vertical', building: 'Dwelling 1', floor: 'basement', x: 0, y: 40 }];
ok('floors placed by hand in the export preview are kept', same(clean(d).exportPanels, d.exportPanels));
d.exportPanels = [{ layout: MARK, building: 'all', floor: 'main', x: MARK, y: 3 }];
ok('a placed floor keeps only what its fields are for', same(clean(d).exportPanels, [{ building: 'all', floor: 'main', y: 3 }]));

console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed');
process.exit(failed ? 1 : 0);
