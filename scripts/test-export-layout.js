#!/usr/bin/env node
// Checks for the several-buildings export sheet (core.js): a measurement or a note goes
// with the building it sits on or nearest (ownerBuildings), and the buildings are
// arranged whichever way draws them largest (packPanelGrid).
// Made-up sketch, no client data. Run from the repository root:  node scripts/test-export-layout.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { console, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8') +
  ';this.owners = ownerBuildings; this.pack = packPanelGrid; this.dist = distToShape; this.area = shapeArea;', ctx);

let failed = 0;
const ok = (name, cond) => { console.log((cond ? 'ok   ' : 'FAIL ') + name); if (!cond) failed++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const rect = (building, floor, x, y, w, h) => ({ building, floor, type: 'living',
  points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }, { x, y }] });
// A dwelling with a deck, and a garage and shed drawn well away from it.
const shapes = [
  rect('Dwelling 1', 'main', 0, 0, 48, 24),
  rect('Dwelling 1', 'main', 0, 24, 48, 7),
  rect('Dwelling 1', 'upper', 0, 0, 30, 24),
  rect('Outbuildings', 'main', 75, 40, 24, 24),
  rect('Outbuildings', 'main', 106, 40, 16, 12),
];
const owners = (pts, floor = 'main', list = shapes) => Array.from(ctx.owners(pts, list, floor, 'Dwelling 1'));

// 1. Distance to a shape.
ok('a point inside a shape is at distance 0', ctx.dist({ x: 10, y: 10 }, shapes[0]) === 0);
ok('a point beside a wall is its distance from that wall', Math.abs(ctx.dist({ x: 58, y: 10 }, shapes[0]) - 10) < 1e-9);
ok('a point off a corner is its distance from the corner', Math.abs(ctx.dist({ x: 51, y: -4 }, shapes[0]) - 5) < 1e-9);

// 2. Who a measurement or note belongs to.
ok('a measurement along the house, running past its end, belongs to the dwelling',
  same(owners([{ x: 0, y: 0 }, { x: 62, y: 0 }]), ['Dwelling 1']));
ok('a measurement from the garage to the shed belongs to the outbuildings',
  same(owners([{ x: 99, y: 45 }, { x: 106, y: 45 }]), ['Outbuildings']));
ok('a note inside the shed belongs to the outbuildings', same(owners([{ x: 110, y: 45 }]), ['Outbuildings']));
ok('a note in open ground goes to the nearer building', same(owners([{ x: 70, y: 50 }]), ['Outbuildings']));
ok('only areas on the same floor count', same(owners([{ x: 110, y: 45 }], 'upper'), ['Dwelling 1']));
ok('a floor with no areas names no building', same(owners([{ x: 0, y: 0 }], 'basement'), []));
const stacked = [rect('Dwelling 1', 'main', 0, 0, 40, 30), rect('Dwelling 2', 'main', 0, 0, 40, 30)];
ok('buildings drawn over one another share a measurement equally near both',
  same(owners([{ x: 5, y: 5 }, { x: 20, y: 5 }], 'main', stacked).sort(), ['Dwelling 1', 'Dwelling 2']));
ok('an area with no building name counts as the default building',
  same(owners([{ x: 1, y: 1 }], 'main', [{ floor: 'main', points: rect('', 'main', 0, 0, 5, 5).points }]), ['Dwelling 1']));
const before = shapes.map(s => ctx.area(s));
owners([{ x: 0, y: 0 }, { x: 62, y: 0 }]);
ok('areas are untouched', same(shapes.map(s => ctx.area(s)), before));

// 3. Arranging the buildings on the page (Letter less margins, title and legend).
const two = [{ w: 700, h: 450 }, { w: 600, h: 320 }];
const usualFirst = n => [n <= 2 ? n : (n <= 4 ? 2 : 3)].concat([1, 2, 3, 4, 5, 6].filter(c => c <= n));
const portrait = ctx.pack(two, 768, 800, 28, 22, usualFirst(2));
const sideBySide = ctx.pack(two, 768, 800, 28, 22, [2]);
ok('two wide buildings stack on a portrait page', portrait.cols === 1 && portrait.rows === 2);
ok('stacked draws them larger than side by side', portrait.scale > sideBySide.scale * 1.5);
const landscape = ctx.pack(two, 1008, 560, 28, 22, usualFirst(2));
ok('the same two sit side by side on a landscape page', landscape.cols === 2);
const fits = (g, w, h) => g.contentW * g.scale + g.fixedW <= w + 1e-6 && g.contentH * g.scale + g.fixedH <= h + 1e-6;
ok('the arrangement fits the page area', fits(portrait, 768, 800) && fits(landscape, 1008, 560));
const four = [{ w: 700, h: 450 }, { w: 600, h: 320 }, { w: 300, h: 400 }, { w: 400, h: 300 }];
const g4 = ctx.pack(four, 768, 800, 28, 22, usualFirst(4));
ok('four buildings: columns as wide as their widest, rows as tall as their tallest',
  g4.cols === 2 && same(Array.from(g4.colW), [700, 600]) && same(Array.from(g4.rowH), [450, 400]) && fits(g4, 768, 800));
const squares = [{ w: 400, h: 400 }, { w: 400, h: 400 }, { w: 400, h: 400 }, { w: 400, h: 400 }];
ok('an equal choice keeps the usual arrangement', ctx.pack(squares, 800, 800, 0, 0, [2, 1, 4]).cols === 2);
ok('one building is one cell', ctx.pack([{ w: 500, h: 300 }], 768, 800, 28, 22, usualFirst(1)).cols === 1);
ok('a single allowed arrangement is used as given (Auto page)', ctx.pack(two, 1, 1, 28, 22, [2]).cols === 2);

// 4. The scale choice for several buildings on one sheet.
vm.runInContext('this.defaults = SETTINGS_DEFAULTS; this.clean = cleanLoadedProject;', ctx);
ok('several buildings are drawn at one scale unless asked otherwise', ctx.defaults.exportBuildingScale === 'same');
ok('the scale choice is kept when a sketch is opened',
  ctx.clean({ shapes: [], settings: { exportBuildingScale: 'fit' } }).settings.exportBuildingScale === 'fit');

console.log(failed ?'\n' + failed + ' FAILED' : '\nall passed');
process.exit(failed ? 1 : 0);
