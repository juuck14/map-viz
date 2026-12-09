// How the work grows with the size of the map: measured on random maps.
//
// A random map here: n points scattered in a disk, each point's Voronoi cell
// is a region, and a ring of sea points outside the disk closes the coast.
// Two regions are neighbors when their cells share an edge (a Delaunay edge
// between two land points). These maps are denser than the page's drawn maps:
// inland cells have about six neighbors, like a honeycomb (coastal cells fewer,
// so small maps average less: 3.5 at 10 regions, 5.7 at 400).
//
// Writes src/growth-data.js. Needs the dev dependency d3-delaunay:
//   npm install && node tools/growth.js
const fs = require('fs');
const path = require('path');
const { Delaunay } = require('d3-delaunay');
const Core = require('../src/core.js');

const SIZES = [10, 15, 20, 25, 30, 35, 40, 50, 60, 80, 100, 140, 200, 280, 400];
const SEARCH_MAPS = 40; // maps per size for the searches
const RULE_MAPS = 200; // maps per size for greedy and DSATUR (cheap)
const CAP = 1e6; // tries before a search is stopped

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomMap(n, seed) {
  const rand = mulberry32(seed);
  const pts = [];
  while (pts.length < n) {
    const x = 2 * rand() - 1;
    const y = 2 * rand() - 1;
    if (x * x + y * y < 1) pts.push([x, y]);
  }
  const sea = Math.max(24, Math.round(2 * Math.PI * Math.sqrt(n)));
  for (let k = 0; k < sea; k++) {
    const a = (2 * Math.PI * (k + rand() * 0.5)) / sea;
    pts.push([1.15 * Math.cos(a), 1.15 * Math.sin(a)]);
  }
  const { triangles } = Delaunay.from(pts);
  const nb = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < triangles.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = triangles[i + j];
      const b = triangles[i + ((j + 1) % 3)];
      if (a < n && b < n) {
        nb[a].add(b);
        nb[b].add(a);
      }
    }
  }
  return {
    n,
    ids: Array.from({ length: n }, (_, i) => String(i)),
    neighbors: nb.map((s) => [...s].sort((a, b) => a - b)),
  };
}

const mapSeed = (n, k) => n * 1000 + k;
const randomOrder = (g, k) => Core.ORDERS.random.make(null, g, k);

function quartiles(values) {
  const a = values.slice().sort((x, y) => x - y);
  const q = (p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  return [q(0.25), q(0.5), q(0.75)];
}

// One row of the table. `searches` false skips the two searches that blow up.
function measure(n, { searches = { plain: true, fixed: true } } = {}) {
  const row = { n, maps: { rules: RULE_MAPS, search: SEARCH_MAPS }, borders: 0 };
  let greedyStuck = 0;
  let dsaturStuck = 0;
  let borders = 0;
  for (let k = 1; k <= RULE_MAPS; k++) {
    const g = randomMap(n, mapSeed(n, k));
    borders += g.neighbors.reduce((s, l) => s + l.length, 0) / 2;
    if (!Core.greedyTrace(g, randomOrder(g, k)).success) greedyStuck++;
    if (!Core.dsaturTrace(g).success) dsaturStuck++;
  }
  row.borders = +(borders / RULE_MAPS).toFixed(1);
  row.greedyStuck = greedyStuck / RULE_MAPS;
  row.dsaturStuck = dsaturStuck / RULE_MAPS;
  const runs = { plain: [], fixed: [], cornered: [] };
  const capped = { plain: 0, fixed: 0, cornered: 0 };
  for (let k = 1; k <= SEARCH_MAPS; k++) {
    const g = randomMap(n, mapSeed(n, k));
    const order = randomOrder(g, k);
    const go = (key, o, lookahead) => {
      const r = Core.searchCount(g, o, { lookahead, cap: CAP });
      runs[key].push(r.capped ? CAP : r.tries);
      if (r.capped) capped[key]++;
      else if (!r.success) throw new Error(`no coloring for n=${n} map ${k}: impossible on a map`);
    };
    if (searches.plain) go('plain', order, false);
    if (searches.fixed) go('fixed', order, true);
    go('cornered', null, true);
  }
  row.searches = {};
  for (const key of Object.keys(runs)) {
    if (!runs[key].length) continue;
    row.searches[key] = { q: quartiles(runs[key]), capped: capped[key] };
  }
  return row;
}

function measureAll(sizes = SIZES, log = () => {}) {
  const rows = [];
  const going = { plain: true, fixed: true };
  for (const n of sizes) {
    const row = measure(n, { searches: { ...going } });
    rows.push(row);
    // Once a search's median hits the cap, larger maps only hit it too.
    for (const key of ['plain', 'fixed']) if (row.searches[key] && row.searches[key].q[1] >= CAP) going[key] = false;
    log(row);
  }
  return { cap: CAP, sizes, rows };
}

if (require.main === module) {
  const t0 = Date.now();
  const data = measureAll(SIZES, (r) => {
    const s = (k) => (r.searches[k] ? `${r.searches[k].q[1]}${r.searches[k].capped ? ` (${r.searches[k].capped} capped)` : ''}` : '-');
    console.log(`n=${r.n}  greedy stuck ${(100 * r.greedyStuck).toFixed(0)}%  DSATUR stuck ${(100 * r.dsaturStuck).toFixed(0)}%  ` +
      `median tries: plain ${s('plain')}, fixed ${s('fixed')}, cornered ${s('cornered')}`);
  });
  const out = path.join(__dirname, '..', 'src', 'growth-data.js');
  const js =
    '/* Generated by tools/growth.js. Do not edit by hand. */\n' +
    '(function (root, data) {\n' +
    "  if (typeof module === 'object' && module.exports) module.exports = data;\n" +
    '  else root.GrowthData = data;\n' +
    "})(typeof self !== 'undefined' ? self : this, " +
    JSON.stringify(data) +
    ');\n';
  fs.writeFileSync(out, js);
  console.log(`Wrote ${path.relative(process.cwd(), out)} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

module.exports = { randomMap, measure, measureAll, SIZES, CAP };
