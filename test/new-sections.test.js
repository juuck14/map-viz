// Sections 6, 9 and 10: where DSATUR goes wrong, how the cost grows, and the
// proof's induction. Every claim the page makes there is checked here, with
// neighbors from the generator's record (via the checker), not from core.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { Core, Checker, built, byId, asColoring, checkerNeighborLists } = require('./helpers.js');

const GROWTH = require('../src/growth-data.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');

// Brute force, on the checker's neighbors: can `colors` be completed with 4 colors?
function bruteFinish(nbrs, colors) {
  const c = Array.from(colors);
  const free = c.map((x, v) => (x ? -1 : v)).filter((v) => v >= 0);
  function rec(k) {
    if (k === free.length) return true;
    const v = free[k];
    for (let col = 1; col <= 4; col++) {
      if (nbrs[v].some((u) => c[u] === col)) continue;
      c[v] = col;
      if (rec(k + 1)) return true;
      c[v] = 0;
    }
    return false;
  }
  for (let v = 0; v < c.length; v++) for (const u of nbrs[v]) if (c[v] && c[v] === c[u]) return false;
  return rec(0);
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function properAndComplete(data, graph, colors) {
  const result = Checker.checkColoring(data, asColoring(graph, colors));
  assert.ok(result.complete && result.proper, JSON.stringify(result));
}

// ---------------------------------------------------------------------------
// canFinish and trappedGroup

for (const id of ['corners', 'ring', 'trap']) {
  test(`${id}: canFinish agrees with brute force on random partial colorings`, () => {
    const { data, graph } = byId(id);
    const nbrs = checkerNeighborLists(data, graph);
    const rand = mulberry(graph.n * 97 + 3);
    let no = 0;
    for (let trial = 0; trial < 300; trial++) {
      const colors = Uint8Array.from({ length: graph.n }, () => (rand() < 0.5 ? 1 + Math.floor(rand() * 4) : 0));
      const want = bruteFinish(nbrs, colors);
      if (!want) no++;
      assert.equal(Core.canFinish(graph, colors), want);
    }
    assert.ok(no > 10, 'the trials include colorings that cannot be finished');
  });
}

test('trappedGroup: the group cannot be colored, and dropping any one region makes it colorable', () => {
  const { data, graph } = byId('trap');
  const nbrs = checkerNeighborLists(data, graph);
  const rand = mulberry(4242);
  let seen = 0;
  for (let trial = 0; trial < 400 && seen < 25; trial++) {
    const colors = Uint8Array.from({ length: graph.n }, () => (rand() < 0.5 ? 1 + Math.floor(rand() * 4) : 0));
    if (Core.countConflicts(graph, colors) || bruteFinish(nbrs, colors)) continue;
    seen++;
    const group = Core.trappedGroup(graph, colors);
    const only = (keep) => nbrs.map((l, v) => (colors[v] || keep.includes(v) ? l.filter((u) => colors[u] || keep.includes(u)) : []));
    assert.equal(bruteFinish(only(group), colors), false, 'the group alone is impossible');
    for (const v of group) {
      const rest = group.filter((u) => u !== v);
      assert.equal(bruteFinish(only(rest), colors), true, `without ${graph.ids[v]} it is possible`);
    }
  }
  assert.ok(seen >= 10);
});

// ---------------------------------------------------------------------------
// Section 6: Blind spot

test('§6: DSATUR is doomed at one step, notices only several steps later, and the other color saves it', () => {
  const { data, graph } = byId('blindspot');
  const nbrs = checkerNeighborLists(data, graph);
  const run = Core.dsaturTrace(graph);
  assert.equal(run.success, false, 'DSATUR gets stuck');
  const can = run.steps.map((s) => bruteFinish(nbrs, s.colors));
  const fatal = can.indexOf(false);
  assert.ok(fatal > 0);
  assert.ok(can.slice(fatal).every((x) => !x), 'once doomed, always doomed');
  run.steps.forEach((s, k) => assert.equal(Core.canFinish(graph, s.colors), can[k], `canFinish at step ${k}`));
  const s = run.steps[fatal];
  assert.equal(s.kind, 'assign');
  assert.equal(s.color, s.available[0], 'DSATUR took the first free color');
  // "several steps before any region runs out"
  const firstDead = run.steps.findIndex((st) => Core.deadRegions(graph, st.colors).length > 0);
  assert.ok(firstDead - fatal >= 3, `doomed at ${fatal}, first dead at ${firstDead}`);
  // The other free color keeps a way out, and DSATUR then finishes.
  const other = s.available.find((c) => c !== s.color);
  const trial = run.steps[fatal - 1].colors.slice();
  trial[s.v] = other;
  assert.equal(bruteFinish(nbrs, trial), true);
  const alt = Core.dsaturTrace(graph, { force: { pos: s.pos, color: other } });
  assert.equal(alt.success, true);
  properAndComplete(data, graph, alt.steps[alt.steps.length - 1].colors);
  // Same choices as before up to the forced step.
  for (let k = 0; k < fatal; k++) assert.deepEqual(alt.steps[k].colors, run.steps[k].colors);
});

test('§6: the trapped regions all touch each other and have fewer colors left than regions', () => {
  const { data, graph } = byId('blindspot');
  const nbrs = checkerNeighborLists(data, graph);
  const run = Core.dsaturTrace(graph);
  const fatal = run.steps.findIndex((s) => Core.canFinish(graph, s.colors) === false);
  const colors = run.steps[fatal].colors;
  const group = Core.trappedGroup(graph, colors);
  for (const v of group) for (const u of group) if (u !== v) assert.ok(nbrs[v].includes(u), `${graph.ids[v]} touches ${graph.ids[u]}`);
  let left = 0;
  for (const v of group) {
    let used = 0;
    for (const u of nbrs[v]) if (colors[u]) used |= 1 << (colors[u] - 1);
    assert.ok(15 & ~used, `${graph.ids[v]} still has a stripe`);
    left |= 15 & ~used;
  }
  const count = [1, 2, 4, 8].filter((b) => left & b).length;
  assert.ok(count < group.length, `${count} colors for ${group.length} regions`);
});

test('§6 promise: for every map, greedy succeeds in the order "all regions of one color, then the next"', () => {
  for (const { data, graph } of built) {
    const good = Core.forwardCheckTrace(graph, null);
    const colors = good.steps[good.steps.length - 1].colors;
    const order = [...colors.keys()].sort((a, b) => colors[a] - colors[b] || a - b);
    const run = Core.greedyTrace(graph, order);
    assert.ok(run.success, data.id);
    properAndComplete(data, graph, run.steps[run.steps.length - 1].colors);
  }
});

test('§6 promise: DSATUR never needs a third color when two are enough (grids and even rings)', () => {
  const grid = (w, h) => {
    const n = w * h;
    const neighbors = Array.from({ length: n }, () => []);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = y * w + x;
        if (x + 1 < w) neighbors[v].push(v + 1), neighbors[v + 1].push(v);
        if (y + 1 < h) neighbors[v].push(v + w), neighbors[v + w].push(v);
      }
    return { n, ids: neighbors.map((_, i) => String(i)), neighbors };
  };
  const ring = (n) => ({ n, ids: [...Array(n).keys()].map(String), neighbors: [...Array(n).keys()].map((v) => [(v + n - 1) % n, (v + 1) % n]) });
  for (const g of [grid(2, 2), grid(3, 5), grid(6, 6), grid(9, 4), ring(4), ring(10), ring(30)]) {
    const run = Core.dsaturTrace(g);
    assert.ok(run.success);
    assert.equal(run.steps[run.steps.length - 1].used, 2);
  }
});

test('§6 promise: greedy never needs more than (most neighbors + 1) colors', () => {
  // With four colors and at most three neighbors everywhere, greedy can never get stuck.
  for (const { graph } of built) {
    const most = Math.max(...graph.neighbors.map((l) => l.length));
    if (most > 3) continue;
    for (let seed = 1; seed <= 20; seed++) assert.ok(Core.greedyTrace(graph, Core.ORDERS.random.make(null, graph, seed)).success);
  }
  // And in general, each step has at most `most` blocked colors.
  for (const { graph } of built) {
    const run = Core.greedyTrace(graph, Core.ORDERS.random.make(null, graph, 1));
    for (const s of run.steps) if (s.kind === 'assign') assert.ok(s.color <= graph.neighbors[s.v].length + 1);
  }
});

// ---------------------------------------------------------------------------
// Section 9: counting tries without recording, and the measured table

for (const { data, map, graph } of built) {
  test(`${data.id}: searchCount agrees with the recorded searches`, () => {
    for (const key of ['alphabetical', 'leftToRight', 'mostNeighbors', 'random']) {
      for (const seed of [1, 2]) {
        const order = Core.ORDERS[key].make(map, graph, seed);
        const b = Core.backtrackTrace(graph, order, 200000);
        if (b.steps[b.steps.length - 1].kind !== 'limit') {
          const c = Core.searchCount(graph, order);
          assert.equal(c.tries, b.nodes.length, `backtracking, ${key}`);
          assert.equal(c.success, b.success);
        }
        const f = Core.forwardCheckTrace(graph, order, 200000);
        if (f.steps[f.steps.length - 1].kind !== 'limit') assert.equal(Core.searchCount(graph, order, { lookahead: true }).tries, f.nodes.length, `forward, ${key}`);
      }
    }
    assert.equal(Core.searchCount(graph, null, { lookahead: true }).tries, Core.forwardCheckTrace(graph, null).nodes.length);
  });
}

test('§9: the stored measurements match a fresh run for the small sizes', () => {
  const growth = require('../tools/growth.js');
  for (const row of GROWTH.rows.filter((r) => r.n <= 25)) assert.deepEqual(growth.measure(row.n), row, `n = ${row.n}`);
});

test('§9: random maps are maps (at most 3n - 6 borders), and the text matches the numbers', () => {
  const growth = require('../tools/growth.js');
  for (const n of [10, 40, 200]) {
    const g = growth.randomMap(n, n * 1000 + 1);
    const E = g.neighbors.reduce((s, l) => s + l.length, 0) / 2;
    assert.ok(E <= 3 * n - 6);
  }
  const rows = GROWTH.rows;
  const first = rows[0];
  const last = rows[rows.length - 1];
  assert.ok(first.dsaturStuck < 0.05 && last.dsaturStuck > 0.9, 'DSATUR gets stuck more often as maps grow');
  assert.ok(first.greedyStuck < 0.2 && last.greedyStuck > 0.9, 'greedy too');
  // "each one hits a wall": every search reaches the cap in the median at some size.
  for (const key of ['plain', 'fixed', 'cornered']) assert.ok(rows.some((r) => r.searches[key] && r.searches[key].q[1] >= GROWTH.cap), key);
  // "Looking ahead moves the wall": the size where the median first passes 10,000 tries grows.
  const wall = (key) => rows.find((r) => r.searches[key] && r.searches[key].q[1] > 1e4).n;
  assert.ok(wall('plain') < wall('fixed') && wall('fixed') < wall('cornered'));
  // The caption's counts.
  assert.ok(rows.every((r) => r.maps.rules === 200 && r.maps.search === 40));
});

// ---------------------------------------------------------------------------
// Section 10: the proof's induction

test("§10: every map has at most 3n - 6 borders (Euler), from the checker's neighbors", () => {
  for (const { data, graph } of built) {
    const nbrs = checkerNeighborLists(data, graph);
    const E = nbrs.reduce((s, l) => s + l.length, 0) / 2;
    assert.ok(E <= 3 * graph.n - 6, data.id);
  }
});

for (const { data, graph } of built) {
  test(`${data.id}: the proof's peel-and-return colors the map, with valid Kempe swaps`, () => {
    const nbrs = checkerNeighborLists(data, graph);
    const run = Core.proofTrace(graph);
    assert.ok(run.success);
    const peeled = new Uint8Array(graph.n);
    let prev = run.steps[0].colors;
    for (const s of run.steps) {
      if (s.kind === 'peel') {
        // At most five neighbors left, and the most connected such region.
        const left = (v) => nbrs[v].filter((u) => !peeled[u]).length;
        assert.equal(s.degree, left(s.v));
        assert.ok(s.degree <= 5);
        for (let u = 0; u < graph.n; u++) if (!peeled[u] && left(u) <= 5) assert.ok(left(u) <= s.degree);
        peeled[s.v] = 1;
      }
      if (s.kind === 'blocked' || s.kind === 'chain') {
        const c = s.colors;
        // A Kempe chain: only colors a and b, closed (no a/b neighbor outside), containing the starts.
        for (const u of s.chain) {
          assert.ok(c[u] === s.a || c[u] === s.b);
          for (const w of nbrs[u]) if (c[w] === s.a || c[w] === s.b) assert.ok(s.chain.includes(w), 'closed');
        }
        for (const u of s.starts) assert.ok(s.chain.includes(u) && nbrs[s.v].includes(u) && c[u] === s.a);
        const bNeighbors = nbrs[s.v].filter((u) => c[u] === s.b);
        const hits = bNeighbors.filter((u) => s.chain.includes(u));
        if (s.kind === 'blocked') assert.ok(hits.length > 0);
        else assert.equal(hits.length, 0);
      }
      if (s.kind === 'swap') {
        assert.equal(Core.countConflicts(graph, s.colors), 0, 'a swap keeps the coloring valid');
        assert.ok(!nbrs[s.v].some((u) => s.colors[u] === s.a), 'and frees color a');
      }
      prev = s.colors;
    }
    properAndComplete(data, graph, prev);
  });
}

test('§10: on Greedy trap, one chain is blocked and the next one works', () => {
  const { graph } = byId('trap');
  const kinds = Core.proofTrace(graph).steps.map((s) => s.kind);
  assert.equal(kinds.filter((k) => k === 'blocked').length, 1);
  assert.equal(kinds.filter((k) => k === 'chain').length, 1);
  assert.equal(kinds.indexOf('chain'), kinds.indexOf('blocked') + 1);
  const chain = Core.proofTrace(graph).steps.find((s) => s.kind === 'chain');
  assert.ok(chain.chain.length >= 2, 'a chain of more than one region');
});

test('the page numbers its sections 1 to 11', () => {
  const nums = [...html.matchAll(/<p class="num">(\d+)<\/p>/g)].map((m) => +m[1]);
  assert.deepEqual(nums, [...Array(11).keys()].map((k) => k + 1));
});
