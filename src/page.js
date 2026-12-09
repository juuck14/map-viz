/*
 * Page wiring: each chapter gets one figure built from MapView, TreeView and
 * Player. All runs come from core.js; nothing here decides a color.
 */
(function () {
  'use strict';

  const Core = window.MapCore;
  const DATA = window.MapData;
  const FX = window.MapFX;
  const h = window.h;
  const NAMES = ['', 'blue', 'yellow', 'pink', 'green'];
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------------------
  // Maps, built once each.
  const cache = {};
  function get(id) {
    if (!cache[id]) {
      const data = DATA.find((d) => d.id === id);
      const map = Core.buildMap(data);
      cache[id] = { data, map, graph: Core.buildGraph(map) };
    }
    return cache[id];
  }

  // ---------------------------------------------------------------------------
  // Small text helpers. Everything interpolated is a region name or a number.
  const sw = (c) => `<i class="sw c${c}"></i>`;
  const swn = (c) => `<span class="swn">${sw(c)}${c}</span>`;
  const nm = (g, v) => `<b class="rn">${g.ids[v]}</b>`;
  function list(items) {
    if (items.length <= 1) return items.join('');
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }
  const nms = (g, vs) => list(vs.map((v) => nm(g, v)));
  const plural = (k, one, many) => `${k.toLocaleString('en-US')} ${k === 1 ? one : many || one + 's'}`;
  const bitsOf = (m) => [1, 2, 3, 4].filter((c) => m & (1 << (c - 1)));
  const popcount = Core.popcount;

  // Four slots, one per color: free, or crossed out with the neighbors that block it.
  function slots(g, colors, v, { tried = 0, chosen = 0, limit = 4 } = {}) {
    const block = [[], [], [], [], []];
    for (const u of g.neighbors[v]) if (colors[u]) block[colors[u]].push(u);
    let out = '<div class="slots">';
    for (let c = 1; c <= limit; c++) {
      const b = block[c];
      const t = tried & (1 << (c - 1));
      const cls = chosen === c ? 'chosen' : b.length || t ? 'blocked' : 'free';
      const why = b.length ? b.map((u) => g.ids[u]).join(' ') : t ? 'tried' : chosen === c ? 'chosen' : 'free';
      out += `<div class="slot ${cls}"><span class="slot-sw c${c}"></span><span class="slot-why">${why}</span></div>`;
    }
    return out + '</div>';
  }

  function brushes(host, count, onPick, start = 1) {
    let cur = start;
    const btns = [];
    for (let c = 1; c <= count; c++) {
      const b = h('button', { type: 'button', class: `brush c${c}`, 'aria-label': `Paint ${NAMES[c]}`, title: NAMES[c] });
      b.addEventListener('click', () => set(c));
      btns.push(b);
      host.appendChild(b);
    }
    const er = h('button', { type: 'button', class: 'brush eraser', 'aria-label': 'Erase', title: 'Erase' });
    er.addEventListener('click', () => set(0));
    btns.push(er);
    host.appendChild(er);
    function set(c) {
      cur = c;
      btns.forEach((b, k) => b.classList.toggle('on', c ? k === c - 1 : k === count));
      onPick && onPick(c);
    }
    set(start);
    return { get: () => cur, set };
  }

  function tabs(host, items, onPick, start) {
    const btns = items.map((it) => {
      const b = h('button', { type: 'button', class: 'tab' }, it.label);
      if (it.sub) b.append(h('small', null, it.sub));
      b.addEventListener('click', () => pick(it.key));
      host.appendChild(b);
      return b;
    });
    function pick(key) {
      btns.forEach((b, k) => b.classList.toggle('on', items[k].key === key));
      onPick(key);
    }
    btns.forEach((b, k) => b.classList.toggle('on', items[k].key === start));
    return { pick };
  }

  // Run something only while it is on screen.
  function whenVisible(el, on, off) {
    if (typeof IntersectionObserver !== 'function') return on();
    new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? on() : off && off())), { threshold: 0.15 }).observe(el);
  }

  // For each step of a run: the regions that are dead (no color left) there.
  function deadPerStep(g, trace) {
    return trace.steps.map((s) => Core.deadRegions(g, s.colors));
  }

  // The step at which region v became dead and stayed dead until step k.
  function deadSince(dead, v, k) {
    let j = k;
    while (j > 0 && dead[j - 1].includes(v)) j--;
    return j;
  }

  // The step at which u got the color it has at step k.
  function coloredAt(trace, u, k) {
    const s = trace.steps;
    let j = k;
    while (j > 0 && s[j - 1].colors[u] === s[k].colors[u]) j--;
    return j;
  }

  // Blame arrows into v: one per neighbor that holds a color.
  function blame(g, colors, v) {
    return g.neighbors[v].filter((u) => colors[u]).map((u) => ({ from: u, to: v, color: colors[u] }));
  }

  // ===========================================================================
  // Hero: DSATUR coloring a map on its own, over and over.
  // ===========================================================================
  (function hero() {
    const b = get('continent');
    const host = $('hero');
    const view = new MapView(host, b, { labels: 'none', hover: false });
    const trace = Core.dsaturTrace(b.graph);
    let i = 0;
    let timer = null;
    const tick = () => {
      const s = trace.steps[i];
      if (s.kind === 'assign') view.paint(s.colors, { pulseFrom: s.v });
      else view.paint(s.colors);
      view.setMarks(s.kind === 'assign' ? { [s.v]: 'active' } : {});
      i = (i + 1) % trace.steps.length;
      timer = setTimeout(tick, i === 0 ? 3200 : i === 1 ? 900 : 480);
    };
    whenVisible(host, () => !timer && tick(), () => {
      clearTimeout(timer);
      timer = null;
    });
  })();

  // ===========================================================================
  // 1. The rule: paint by hand; morph the map into its graph.
  // ===========================================================================
  (function rules() {
    const hostMap = $('f1-map');
    let view;
    let b;
    let colors;
    let brush;
    const readout = $('f1-readout');
    const morph = $('f1-morph');

    function mount(id) {
      b = get(id);
      hostMap.replaceChildren();
      colors = new Uint8Array(b.graph.n);
      view = new MapView(hostMap, b, {
        stripes: false,
        labels: b.graph.n <= 14 ? 'all' : 'auto',
        onRegion: (i) => {
          colors[i] = colors[i] === brush.get() ? 0 : brush.get();
          render();
        },
        onHover: (i) => render(i),
      });
      view.setMorph(morph.value / 1000);
      render();
    }

    function render(hov = -1) {
      view.paint(colors);
      const clashes = view.showClashes(true);
      const g = b.graph;
      const done = colors.every((c) => c) && !clashes.length;
      let html = `<div class="stat-row"><div class="stat"><b>${colors.filter((c) => c).length}</b><span>of ${g.n} colored</span></div>
        <div class="stat ${clashes.length ? 'bad' : ''}"><b>${clashes.length}</b><span>${clashes.length === 1 ? 'clash' : 'clashes'}</span></div></div>`;
      if (hov >= 0) {
        const pc = g.pointContacts[hov];
        html += `<p class="hov-info">Neighbors of ${nm(g, hov)}: ${nms(g, g.neighbors[hov])}.`;
        if (pc.length) html += ` Only a point: ${nms(g, pc)}.`;
        html += '</p>';
      } else if (done) html += `<p class="ok">Done.</p>`;
      else if (clashes.length) html += `<p>Clash: ${list(clashes.map(([i, j]) => `${nm(g, i)}–${nm(g, j)}`))}.</p>`;
      else html += `<p class="muted">Hover a region to see its neighbors.</p>`;
      readout.innerHTML = html;
    }

    brush = brushes($('f1-brushes'), 4);
    morph.addEventListener('input', () => view.setMorph(morph.value / 1000));
    tabs($('f1-maps'), [
      { key: 'corners', label: 'Four corners', sub: '7' },
      { key: 'isthmus', label: 'Isthmus', sub: '40' },
      { key: 'continent', label: 'Continent', sub: '32' },
    ], mount, 'corners');
    mount('corners');
  })();

  // ===========================================================================
  // 2. Three colors are not enough: the odd ring.
  // ===========================================================================
  (function three() {
    const b = get('ring');
    const g = b.graph;
    const colors = new Uint8Array(g.n);
    const readout = $('f2-readout');
    let brush;
    let why = false;
    const view = new MapView($('f2-map'), b, {
      stripes: 'dead',
      labels: 'all',
      onRegion: (i) => {
        colors[i] = colors[i] === brush.get() ? 0 : brush.get();
        render();
      },
    });

    // The center touches everything; the others form a ring.
    const center = g.neighbors.findIndex((l) => l.length === g.n - 1);
    const ring = [];
    {
      let v = g.neighbors[center].find((u) => u !== center);
      while (v !== undefined && !ring.includes(v)) {
        ring.push(v);
        v = g.neighbors[v].find((u) => u !== center && !ring.includes(u));
      }
    }

    function render() {
      const masks = Core.optionMasks(g, colors).map((m) => m & 7);
      view.paint(colors, { masks });
      const clashes = view.showClashes(true);
      const dead = [...masks.keys()].filter((v) => !colors[v] && !masks[v]);
      view.setArrows(dead.length ? blame(g, colors, dead[0]) : []);
      view.setMarks(Object.fromEntries(dead.map((v) => [v, 'dead-mark'])));
      let html = '';
      if (why) {
        html = `<h4>The ring is odd</h4>
          <p>${nm(g, center)} touches all five, so the ring gets two colors, and they must alternate:
          ${ring.map((v, k) => `${nm(g, v)}&nbsp;${sw(k % 2 ? 2 : 1)}`).join(' → ')} → ${nm(g, ring[0])}.</p>
          <p>Five is odd, so the ends clash.</p>`;
      } else if (dead.length) {
        html = `<p class="bad-text">${nm(g, dead[0])} has no color left.</p>
          <p class="muted">Erase, or press “Show why”.</p>`;
      } else if (colors.every((c) => c) && !clashes.length) {
        html = `<p class="ok">You did it?</p>`;
      } else if (clashes.length) {
        html = `<p class="bad-text">Clash on ${list(clashes.map(([i, j]) => `${nm(g, i)}–${nm(g, j)}`))}.</p>`;
      } else html = `<p class="muted">${colors.filter((c) => c).length} of ${g.n} colored, with three colors.</p>`;
      readout.innerHTML = html;
    }

    brush = brushes($('f2-brushes'), 3);
    $('f2-why').addEventListener('click', () => {
      why = !why;
      $('f2-why').textContent = why ? 'Back to the map' : 'Show why';
      if (why) {
        // Center gets 3; the ring alternates 1, 2, 1, 2, 1, and the last pair clashes.
        colors.fill(0);
        colors[center] = 3;
        ring.forEach((v, k) => (colors[v] = k % 2 ? 2 : 1));
        view.morphTo(0.34);
        const pairs = ring.map((v, k) => [v, ring[(k + 1) % ring.length]]);
        setTimeout(() => view.highlightEdges(pairs, 'ring-edge'), 500);
      } else {
        colors.fill(0);
        view.highlightEdges([]);
        view.morphTo(0);
      }
      render();
    });
    render();
  })();

  // ===========================================================================
  // 3. Every choice takes options away: paint with stripes and pulses.
  // ===========================================================================
  (function options() {
    const b = get('trap');
    const g = b.graph;
    let colors = new Uint8Array(g.n);
    const readout = $('f3-readout');
    let brush;
    const view = new MapView($('f3-map'), b, {
      labels: 'all',
      onRegion: (i) => {
        const was = colors[i];
        colors[i] = was === brush.get() ? 0 : brush.get();
        render(colors[i] ? i : -1);
      },
    });

    function render(from = -1) {
      view.paint(colors, { pulseFrom: from });
      const clashes = view.showClashes(true);
      const masks = Core.optionMasks(g, colors);
      const dead = Core.deadRegions(g, colors);
      const forced = [...masks.keys()].filter((v) => !colors[v] && popcount(masks[v]) === 1);
      const delay = from >= 0 && !FX.reduced ? 450 : 0;
      clearTimeout(render.t);
      render.t = setTimeout(() => {
        view.setArrows(dead.length ? blame(g, colors, dead[0]) : []);
        view.setMarks(Object.fromEntries(dead.map((v) => [v, 'dead-mark'])));
      }, delay);
      const legend = `<div class="legend">
        <div><i class="lg lg-4"></i><span>all 4 open</span></div>
        <div><i class="lg lg-2"></i><span>2 left</span></div>
        <div><i class="lg lg-1"></i><span>1 left: forced</span></div>
        <div><i class="lg lg-0"></i><span>dead</span></div></div>`;
      let html = legend;
      if (dead.length) {
        const v = dead[0];
        html += `<div class="callout bad"><h4>${nm(g, v)} is dead</h4>${slots(g, colors, v)}
          <p>One of the arrows has to change.</p></div>`;
      } else if (clashes.length) {
        html += `<p class="bad-text">Clash on ${list(clashes.map(([i, j]) => `${nm(g, i)}–${nm(g, j)}`))}.</p>`;
      } else if (colors.every((c) => c)) {
        html += `<p class="ok">All ${g.n} regions colored, no clashes.</p>`;
      } else if (forced.length) {
        html += `<p>Forced: ${list(forced.map((v) => `${nm(g, v)} ${sw(bitsOf(masks[v])[0])}`))}.</p>`;
      } else {
        html += `<p class="muted">Try to color it without killing a region.</p>`;
      }
      readout.innerHTML = html;
    }
    brush = brushes($('f3-brushes'), 4);
    $('f3-reset').addEventListener('click', () => {
      colors = new Uint8Array(g.n);
      render();
    });
    render();
  })();

  // ===========================================================================
  // Shared: describing one step of any run, for the side panels.
  // ===========================================================================
  function describe(algo, trace, k, g, dead) {
    const s = trace.steps[k];
    const prev = trace.steps[k - 1];
    const before = prev ? prev.colors : s.colors;
    switch (s.kind) {
      case 'start':
        return `<p class="muted">Press play.</p>`;
      case 'init':
        return `<p>Random start: <b>${plural(s.conflicts, 'clash', 'clashes')}</b>.</p>`;
      case 'assign': {
        let why = '';
        if (algo === 'dsatur' && s.score)
          why = `<p class="why">Fewest stripes: ${plural(4 - s.score.saturation, 'color')} left.</p>`;
        if (algo === 'forward' && s.why && s.why.left !== undefined)
          why = `<p class="why">Most cornered: ${plural(s.why.left, 'color')} left.</p>`;
        if (algo === 'peeling') why = `<p class="why">At most 5 colored neighbors.</p>`;
        const pr = s.pruned && s.pruned.length ? `<p>Crosses ${swn(s.color)} off ${nms(g, s.pruned)}.</p>` : '';
        return `<h4>${nm(g, s.v)} takes ${swn(s.color)}</h4>${slots(g, before, s.v, { tried: s.tried ? prev.tried[s.v] : 0, chosen: s.color })}${why}${pr}`;
      }
      case 'stuck': {
        const since = dead ? deadSince(dead, s.v, k) : k;
        const late = k - since;
        const ends = algo === 'greedy' || algo === 'dsatur' ? ' No going back.' : '';
        return `<div class="callout bad"><h4>Stuck at ${nm(g, s.v)}</h4>${slots(g, s.colors, s.v)}
          <p>${late > 0 ? `Dead since step ${since}.` : 'No color left.'}${ends}</p></div>`;
      }
      case 'deadend':
        return `<div class="callout bad"><h4>Dead end at ${nm(g, s.v)}</h4>${slots(g, s.colors, s.v, { tried: prev ? prev.tried[s.v] : 0 })}<p>Go back one region.</p></div>`;
      case 'undo':
        return s.wipeout
          ? `<h4>Undo ${nm(g, s.v)} ${sw(s.color)}</h4><p>It emptied ${nm(g, s.from)}.</p>`
          : `<h4>Back to ${nm(g, s.v)}</h4><p>Try its next color.</p>`;
      case 'wipeout':
        return `<div class="callout bad"><h4>${nm(g, s.u)} ran out</h4><p>Caught now, not later.</p></div>`;
      case 'peel':
        return `<h4>Remove ${nm(g, s.v)}</h4><p>${plural(s.degree, 'neighbor')} left, the fewest.</p>`;
      case 'move':
        return `<h4>${nm(g, s.v)}: ${sw(s.from)} → ${sw(s.to)}</h4><p>${s.random ? 'Random move.' : 'Fewest clashes.'} Clashes: <b>${s.conflicts}</b>.</p>`;
      case 'done':
        return `<div class="callout good"><h4>Done</h4><p>${plural(s.used, 'color')} used.</p></div>`;
      case 'limit':
        return `<div class="callout bad"><h4>Gave up</h4><p>Stopped after ${plural(trace.steps.length - 1, 'step')}.</p></div>`;
      case 'fail':
        return `<div class="callout bad"><h4>No coloring</h4></div>`;
    }
    return '';
  }

  const DOOM_KEY = '<span><i class="tk"></i>one column per step</span><span><i></i>some region already dead</span>';

  const tickOf = (s) =>
    ({ assign: s.color, stuck: 'bad', deadend: 'bad', wipeout: 'bad', undo: 'undo', done: 'done', limit: 'bad', fail: 'bad', move: s.to, chain: 'other', swap: 'other', blocked: 'bad', peel: 'undo' })[s.kind] || null;

  // Draw step k of a run on a MapView: colors (with a pulse if this is the
  // next step after `prev`), the active region, arrows at dead ends.
  function showStep(view, trace, k, prev, g, opts = {}) {
    const s = trace.steps[k];
    const animate = prev === k - 1 && s.kind === 'assign';
    view.paint(s.colors, { pulseFrom: animate ? s.v : -1, peeled: s.peeled });
    const marks = {};
    const badges = [];
    let arrows = [];
    if (opts.dead) for (const v of opts.dead[k]) marks[v] = 'dead-mark';
    if (s.v !== undefined && s.kind !== 'move') marks[s.v] = s.kind === 'undo' ? 'undo' : 'active';
    if (s.kind === 'stuck' || s.kind === 'deadend') {
      arrows = blame(g, s.colors, s.v);
      marks[s.v] = 'dead-mark';
    }
    if (s.kind === 'wipeout') {
      arrows = blame(g, s.colors, s.u);
      marks[s.u] = 'dead-mark';
    }
    if (s.kind === 'move') marks[s.v] = 'active';
    if (opts.next !== undefined && opts.next >= 0 && !marks[opts.next]) marks[opts.next] = 'next';
    if (opts.extra) for (const [v, cls] of Object.entries(opts.extra)) if (!marks[v]) marks[v] = cls;
    view.setMarks(marks);
    view.setArrows(arrows);
    if (s.kind === 'chain' || s.kind === 'swap' || s.kind === 'blocked') view.showChain(s.chain);
    view.showClashes(opts.clashes !== false);
    view.setBadges(badges);
  }

  // ===========================================================================
  // 4. Greedy on the trap.
  // ===========================================================================
  (function greedy() {
    const b = get('trap');
    const g = b.graph;
    const view = new MapView($('f4-map'), b, { labels: 'all' });
    const readout = $('f4-readout');
    const orderHost = $('f4-order');
    let trace;
    let dead;
    let seed = 1;

    const sel = $('f4-order-sel');
    for (const [key, o] of Object.entries(Core.ORDERS)) sel.append(h('option', { value: key }, o.label));
    sel.addEventListener('change', () => load());

    const player = new Player({
      host: $('f4-player'),
      length: 1,
      onStep: (k, prev) => step(k, prev),
      tick: (k) => trace && trace.steps[k] && tickOf(trace.steps[k]),
      doomed: (k) => dead && dead[k].length > 0 && trace.steps[k].kind !== 'stuck',
      legend: DOOM_KEY,
    });

    function load() {
      if (sel.value === 'random') seed++;
      const order = Core.ORDERS[sel.value].make(b.map, g, seed);
      trace = Core.greedyTrace(g, order);
      dead = deadPerStep(g, trace);
      orderHost.replaceChildren(
        h('span', { class: 'order-label' }, 'Order'),
        ...order.map((v) => h('span', { class: 'chip', 'data-v': v }, g.ids[v]))
      );
      player.setLength(trace.steps.length, 0);
    }

    function step(k, prev) {
      if (!trace) return;
      const s = trace.steps[k];
      const pos = s.pos !== undefined ? s.pos : s.kind === 'start' ? -1 : trace.order.length;
      const next = s.kind === 'assign' || s.kind === 'start' ? trace.order[pos + 1] : -1;
      showStep(view, trace, k, prev, g, { dead, next });
      if (s.kind === 'stuck') {
        // Badges: when each blocking neighbor got its color.
        view.setBadges(g.neighbors[s.v].filter((u) => s.colors[u]).map((u) => ({ i: u, text: `step ${coloredAt(trace, u, k)}` })));
      }
      orderHost.querySelectorAll('.chip').forEach((c) => {
        const v = +c.dataset.v;
        c.className = 'chip' + (s.colors[v] ? ` c${s.colors[v]} filled` : '') + (v === s.v ? ' cur' : '') + (s.kind === 'stuck' && v === s.v ? ' bad' : '');
      });
      readout.innerHTML = describe('greedy', trace, k, g, dead);
    }
    load();
  })();

  // ===========================================================================
  // 5. Greedy vs DSATUR, side by side.
  // ===========================================================================
  (function race() {
    const b = get('continent');
    const g = b.graph;
    const lanes = [
      { trace: Core.greedyTrace(g, Core.ORDERS.alphabetical.make(b.map, g)), host: $('f5-map-a'), status: $('f5-status-a'), algo: 'greedy' },
      { trace: Core.dsaturTrace(g), host: $('f5-map-b'), status: $('f5-status-b'), algo: 'dsatur' },
    ];
    for (const L of lanes) {
      L.view = new MapView(L.host, b, { labels: 'auto' });
      L.dead = deadPerStep(g, L.trace);
    }
    const len = Math.max(...lanes.map((L) => L.trace.steps.length));
    new Player({
      host: $('f5-player'),
      length: len,
      onStep: (k, prev) => {
        for (const L of lanes) {
          const n = L.trace.steps.length;
          const kk = Math.min(k, n - 1);
          const pk = prev >= 0 && prev < n - 1 ? prev : -2;
          const s = L.trace.steps[kk];
          const nx = L.trace.steps[kk + 1];
          showStep(L.view, L.trace, kk, pk, g, { dead: L.dead, next: nx && nx.v !== undefined ? nx.v : -1 });
          let txt = '';
          if (s.kind === 'start') txt = `${g.n} regions.`;
          else if (s.kind === 'assign') txt = `${nm(g, s.v)} takes ${sw(s.color)} (${plural(s.available.length, 'option')}).`;
          else if (s.kind === 'stuck') txt = `<span class="bad-text">Stuck at ${nm(g, s.v)}.</span>`;
          else if (s.kind === 'done') txt = `<span class="ok">Done.</span>`;
          const deadNow = L.dead[kk].filter((v) => v !== s.v);
          if (deadNow.length && s.kind !== 'stuck') txt += ` <span class="bad-text">${nms(g, deadNow)} already dead.</span>`;
          L.status.innerHTML = txt;
        }
      },
      // The strip follows DSATUR, with greedy's dead end in red.
      tick: (k) => {
        const a = lanes[0].trace.steps[k];
        const b2 = lanes[1].trace.steps[Math.min(k, lanes[1].trace.steps.length - 1)];
        return a && a.kind === 'stuck' ? 'bad' : tickOf(b2);
      },
      label: (k) => `Step ${k}`,
    });
  })();

  // ===========================================================================
  // 6. Where DSATUR goes wrong: doomed long before it notices.
  // ===========================================================================
  (function blind() {
    const b = get('blindspot');
    const g = b.graph;
    const view = new MapView($('f6b-map'), b, { labels: 'auto' });
    const readout = $('f6b-readout');
    const first = Core.dsaturTrace(g);
    // The first step from which the coloring can no longer be finished.
    const fatal = first.steps.findIndex((s) => Core.canFinish(g, s.colors) === false);
    const fs = first.steps[fatal];
    const other = fs.available.find((c) => c !== fs.color);
    const runs = {
      first: first,
      other: Core.dsaturTrace(g, { force: { pos: fs.pos, color: other } }),
    };
    const group = Core.trappedGroup(g, fs.colors);
    const pairs = [];
    for (const v of group) for (const u of g.neighbors[v]) if (u > v && group.includes(u)) pairs.push([v, u]);
    const clique = pairs.length === (group.length * (group.length - 1)) / 2;
    let trace;
    let dead;
    let doomed;
    let mode = 'first';

    const player = new Player({
      host: $('f6b-player'),
      length: 1,
      onStep: (k, prev) => step(k, prev),
      tick: (k) => trace && trace.steps[k] && tickOf(trace.steps[k]),
      doomed: (k) => !!(doomed && doomed[k]),
      legend: '<span><i class="tk"></i>one column per step</span><span><i></i>no way to finish from here</span>',
    });

    function load(m) {
      mode = m;
      trace = runs[m];
      dead = deadPerStep(g, trace);
      doomed = trace.steps.map((s) => Core.canFinish(g, s.colors) === false);
      player.setLength(trace.steps.length, m === 'first' ? 0 : fatal);
    }

    function step(k, prev) {
      if (!trace) return;
      const s = trace.steps[k];
      const nx = trace.steps[k + 1];
      const trapped = mode === 'first' && doomed[k] && s.kind !== 'stuck';
      showStep(view, trace, k, prev, g, {
        dead,
        next: nx && nx.v !== undefined ? nx.v : -1,
        extra: trapped ? Object.fromEntries(group.map((v) => [v, 'trap'])) : null,
      });
      view.highlightEdges(trapped ? pairs : []);
      let html = '';
      if (k === fatal && s.kind === 'assign') {
        const before = trace.steps[k - 1].colors;
        if (mode === 'first') {
          html = `<div class="callout bad"><h4>Step ${k}: ${nm(g, s.v)} takes ${swn(s.color)}</h4>${slots(g, before, s.v, { chosen: s.color })}
            <p>The first free color. ${sw(other)} would have kept a way out. From here, nothing can finish this map.</p></div>`;
        } else {
          html = `<div class="callout good"><h4>Step ${k}: ${nm(g, s.v)} takes ${swn(s.color)}</h4>${slots(g, before, s.v, { chosen: s.color })}
            <p>The same run, but with ${sw(s.color)} here.</p></div>`;
        }
      } else html = describe('dsatur', trace, k, g, dead);
      if (trapped && k > fatal) {
        const masks = Core.optionMasks(g, s.colors);
        const left = group.reduce((m, v) => m | masks[v], 0);
        html += `<div class="callout bad soft"><p>Doomed since step ${fatal}. ${nms(g, group)} ${clique ? 'all touch each other' : 'are linked'}
          and have only ${list(bitsOf(left).map(sw))} left: ${popcount(left)} colors for ${group.length} regions.
          Each still has stripes, so nothing looks wrong yet.</p></div>`;
      }
      if (s.kind === 'stuck' && mode === 'first') html += `<p class="muted">It was lost at step ${fatal}, ${plural(k - fatal, 'step')} earlier.</p>`;
      readout.innerHTML = html;
    }

    tabs($('f6b-mode'), [
      { key: 'first', label: 'First free color' },
      { key: 'other', label: `${NAMES[other][0].toUpperCase() + NAMES[other].slice(1)} at ${g.ids[fs.v]}` },
    ], load, 'first');
    load('first');
  })();

  // ===========================================================================
  // 7. Backtracking with its search tree.
  // ===========================================================================
  (function backtrack() {
    const b = get('continent');
    const g = b.graph;
    const order = Core.ORDERS.leftToRight.make(b.map, g);
    const trace = Core.backtrackTrace(g, order);
    const dead = deadPerStep(g, trace);
    const view = new MapView($('f6-map'), b, { labels: 'auto' });
    const readout = $('f6-readout');
    let player;
    const tree = new TreeView($('f6-tree'), {
      trace,
      graph: g,
      onPick: (step) => {
        player.pause();
        player.go(step);
      },
    });
    player = new Player({
      host: $('f6-player'),
      length: trace.steps.length,
      speed: 'fast',
      onStep: (k, prev) => {
        const s = trace.steps[k];
        showStep(view, trace, k, prev, g, { dead });
        tree.show(k);
        const st = tree.stats(k);
        const deadNow = dead[k].filter((v) => v !== s.v);
        let html = `<div class="stat-row">
          <div class="stat"><b>${st.all}</b><span>tries</span></div>
          <div class="stat"><b>${s.backtracks}</b><span>backtracks</span></div>
          <div class="stat bad"><b>${st.wasted}</b><span>wasted</span></div></div>`;
        html += describe('backtrack', trace, k, g, dead);
        if (deadNow.length && s.kind !== 'deadend') {
          const v = deadNow[0];
          const since = deadSince(dead, v, k);
          html += `<div class="callout bad soft"><p>${nm(g, v)} dead since step ${since}. Wasted until the search reaches it.</p></div>`;
        }
        readout.innerHTML = html;
      },
      tick: (k) => tickOf(trace.steps[k]),
      doomed: (k) => dead[k].length > 0 && trace.steps[k].kind !== 'deadend',
      legend: DOOM_KEY,
    });
  })();

  // ===========================================================================
  // 8. Three searches, same map: plain, forward checking, most cornered first.
  // ===========================================================================
  (function trio() {
    const b = get('ragged');
    const g = b.graph;
    const order = Core.ORDERS.random.make(b.map, g, 1);
    const runs = [
      { title: 'Backtracking', sub: 'fixed order', trace: Core.backtrackTrace(g, order) },
      { title: 'Forward checking', sub: 'same order', trace: Core.forwardCheckTrace(g, order) },
      { title: 'Forward checking', sub: 'most cornered first', trace: Core.forwardCheckTrace(g, null) },
    ];
    const host = $('f7-trio');
    const maxLeaves = Math.max(...runs.map((r) => r.trace.nodes.filter((n, i, a) => !a.some((m) => m.parent === i)).length));
    for (const r of runs) {
      const col = h('div', { class: 'trio-col' });
      col.append(h('h3', null, r.title, h('small', null, r.sub)));
      const treeHost = h('div', { class: 'tree-host trio-tree' });
      const mapHost = h('div', { class: 'trio-map' });
      r.stat = h('p', { class: 'trio-stat' });
      col.append(treeHost, h('div', { class: 'trio-under' }, mapHost, r.stat));
      host.append(col);
      r.view = new MapView(mapHost, b, { labels: 'none', hover: false });
      r.tree = new TreeView(treeHost, { trace: r.trace, graph: g, sx: (W) => (W - 20) / Math.max(1, maxLeaves - 1) });
    }
    const clock = $('f7-clock');
    function at(t) {
      // t = number of tries so far (same for all three).
      for (const r of runs) {
        const nodes = r.trace.nodes;
        const finished = t >= nodes.length;
        const step = finished ? r.trace.steps.length - 1 : nodes[Math.max(0, Math.floor(t))].step;
        r.tree.show(step);
        const s = r.trace.steps[step];
        r.view.paint(s.colors);
        const marks = {};
        for (const v of Core.deadRegions(g, s.colors)) marks[v] = 'dead-mark';
        r.view.setMarks(marks);
        const st = r.tree.stats(step);
        r.stat.innerHTML = finished
          ? `<b class="ok">Found it</b> after <b>${st.all.toLocaleString('en-US')}</b> tries${st.wasted ? `, <span class="bad-text">${st.wasted.toLocaleString('en-US')} wasted</span>` : ''}.`
          : `<b>${st.all.toLocaleString('en-US')}</b> tries${st.wasted ? `, <span class="bad-text">${st.wasted.toLocaleString('en-US')} wasted</span>` : ''}…`;
      }
      clock.textContent = t >= runs[0].trace.nodes.length ? '' : `${Math.floor(t).toLocaleString('en-US')} tries each`;
    }
    const total = Math.max(...runs.map((r) => r.trace.nodes.length));
    at(total);
    let anim = null;
    $('f7-run').addEventListener('click', () => {
      const id = (anim = {});
      const T = 14000;
      const t0 = performance.now();
      // Exponential clock: the first tries go slowly enough to see the short runs finish.
      const frame = (now) => {
        if (anim !== id) return;
        const u = Math.min(1, (now - t0) / T);
        const t = Math.exp(u * Math.log(total + 1)) - 1;
        at(u >= 1 ? total : t);
        if (u < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  })();

  // ===========================================================================
  // Charts (section 9): small SVG line charts with direct labels, a hover
  // crosshair and tooltip. Series colors are CSS variables (style.css).
  // ===========================================================================
  const SVGNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // Drawn at the box's own width, so text keeps its size on a phone; redrawn
  // when the width changes.
  function lineChart(host, o) {
    let drawn = 0;
    const draw = () => {
      const w = Math.round(Math.max(300, Math.min(560, host.clientWidth || 560)));
      if (Math.abs(w - drawn) < 8) return;
      drawn = w;
      drawChart(host, o, w);
    };
    draw();
    if (typeof ResizeObserver === 'function') new ResizeObserver(draw).observe(host);
  }

  function drawChart(host, o, W) {
    const H = W < 460 ? 250 : 300;
    const m = { l: 46, r: W < 460 ? 120 : 132, t: 16, b: 34 };
    const pw = W - m.l - m.r;
    const ph = H - m.t - m.b;
    const scale = (ax, size, flip) => {
      const f = ax.log ? Math.log10 : (v) => v;
      const a = f(ax.min);
      const b = f(ax.max);
      return (v) => (flip ? size - ((f(v) - a) / (b - a)) * size : ((f(v) - a) / (b - a)) * size);
    };
    const X = scale(o.x, pw, false);
    const Y = scale(o.y, ph, true);
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'linechart', role: 'img', 'aria-label': o.label });
    const plot = svg('g', { transform: `translate(${m.l},${m.t})` }, root);
    const grid = svg('g', { class: 'grid' }, plot);
    for (const t of o.y.ticks) {
      svg('line', { x1: 0, x2: pw, y1: Y(t), y2: Y(t) }, grid);
      svg('text', { x: -8, y: Y(t), class: 'tick y' }, grid).textContent = o.y.fmt(t);
    }
    for (const t of o.x.ticks) svg('text', { x: X(t), y: ph + 20, class: 'tick x' }, grid).textContent = o.x.fmt(t);
    svg('line', { x1: 0, x2: pw, y1: ph, y2: ph, class: 'axis' }, grid);
    svg('text', { x: pw, y: ph + 32, class: 'axis-name' }, grid).textContent = o.x.name;
    if (o.ceiling) {
      svg('line', { x1: 0, x2: pw, y1: Y(o.ceiling.y), y2: Y(o.ceiling.y), class: 'ceiling' }, plot);
      svg('text', { x: 4, y: Y(o.ceiling.y) - 6, class: 'ceiling-label' }, plot).textContent = o.ceiling.label;
    }
    const ends = [];
    const all = (o.ref ? [o.ref] : []).concat(o.series);
    for (const sr of all) {
      const pts = sr.points.filter((p) => p.y !== null && p.y !== undefined);
      if (!pts.length) continue;
      const g = svg('g', { class: `series ${sr.cls}` }, plot);
      if (pts[0].lo !== undefined) {
        const top = pts.map((p) => `${X(p.x)},${Y(p.hi)}`);
        const bot = pts.slice().reverse().map((p) => `${X(p.x)},${Y(p.lo)}`);
        svg('path', { d: `M${top.join('L')}L${bot.join('L')}Z`, class: 'band' }, g);
      }
      svg('path', { d: 'M' + pts.map((p) => `${X(p.x)},${Y(p.y)}`).join('L'), class: 'line' + (sr.dash ? ' dash' : '') }, g);
      if (!sr.ref) for (const p of pts) svg('circle', { cx: X(p.x), cy: Y(p.y), r: 4, class: 'dot' + (p.capped ? ' open' : '') }, g);
      const last = pts[pts.length - 1];
      ends.push({ sr, x: X(last.x), y: Y(last.y), want: Y(last.y) });
    }
    // Direct labels at the line ends, nudged apart.
    ends.sort((a, b) => a.want - b.want);
    for (let i = 1; i < ends.length; i++) if (ends[i].want - ends[i - 1].want < 15) ends[i].want = ends[i - 1].want + 15;
    for (const e of ends) {
      const g = svg('g', { class: `series ${e.sr.cls}` }, plot);
      const lx = Math.min(e.x, pw) + 10;
      svg('line', { x1: lx, x2: lx + 12, y1: e.want, y2: e.want, class: 'key' + (e.sr.dash ? ' dash' : '') }, g);
      svg('text', { x: lx + 17, y: e.want, class: 'end-label' }, g).textContent = W < 460 && e.sr.short ? e.sr.short : e.sr.name;
    }
    // Hover: snap to the nearest measured size.
    const xs = [...new Set(all.flatMap((sr) => sr.points.map((p) => p.x)))].sort((a, b) => a - b);
    const cross = svg('line', { y1: 0, y2: ph, class: 'crosshair', visibility: 'hidden' }, plot);
    const hit = svg('rect', { x: 0, y: 0, width: pw, height: ph, class: 'hit' }, plot);
    const tip = h('div', { class: 'chart-tip', hidden: '' });
    host.replaceChildren(root, tip);
    const hide = () => {
      cross.setAttribute('visibility', 'hidden');
      tip.hidden = true;
    };
    hit.addEventListener('pointermove', (ev) => {
      const r = root.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W - m.l;
      let best = xs[0];
      for (const x of xs) if (Math.abs(X(x) - px) < Math.abs(X(best) - px)) best = x;
      cross.setAttribute('x1', X(best));
      cross.setAttribute('x2', X(best));
      cross.setAttribute('visibility', 'visible');
      tip.innerHTML = o.tip(best);
      tip.hidden = false;
      const left = ((X(best) + m.l) / W) * r.width;
      tip.style.left = `${Math.min(left + 12, r.width - tip.offsetWidth - 4)}px`;
      tip.style.top = `${(m.t / H) * r.height}px`;
    });
    hit.addEventListener('pointerleave', hide);
  }

  // ===========================================================================
  // 9. How the cost grows: measured on random maps (src/growth-data.js).
  // ===========================================================================
  (function growth() {
    const G = window.GrowthData;
    const rows = G.rows;
    const fmtN = (v) => (v >= 1e6 ? `${v / 1e6}M` : v >= 1e3 ? `${v / 1e3}k` : String(v));
    const full = (v) => v.toLocaleString('en-US');
    const S = { plain: 'Backtracking', fixed: 'Forward checking', cornered: 'Most cornered first' };
    const SHORT = { plain: 'Backtracking', fixed: 'Fwd checking', cornered: 'Most cornered' };
    const median = (r, key) => (r.searches[key] ? r.searches[key].q[1] : null);
    const xAxis = { min: 10, max: 400, log: true, ticks: [10, 20, 50, 100, 200, 400], fmt: String, name: 'regions' };
    const triesSeries = Object.keys(S).map((key) => ({
      key,
      name: S[key],
      short: SHORT[key],
      cls: 's-' + key,
      points: rows.filter((r) => r.searches[key]).map((r) => {
        const q = r.searches[key].q;
        return { x: r.n, y: q[1], lo: q[0], hi: q[2], capped: q[1] >= G.cap };
      }),
    }));
    const triesAt = (n) => {
      const r = rows.find((x) => x.n === n);
      return Object.keys(S).map((key) => {
        const v = median(r, key);
        const txt = v === null ? 'not run' : v >= G.cap ? `stopped at ${full(G.cap)}` : full(v);
        return `<div><i class="tip-key s-${key}"></i>${S[key]}<b>${txt}</b></div>`;
      }).join('');
    };
    lineChart($('f9-tries'), {
      label: 'Median tries to finish against the number of regions, log scales',
      x: xAxis,
      y: { min: 10, max: 1e6, log: true, ticks: [10, 100, 1e3, 1e4, 1e5, 1e6], fmt: fmtN },
      series: triesSeries,
      ref: { ref: true, name: 'One per region', short: 'One per region', cls: 's-ref', dash: true, points: rows.map((r) => ({ x: r.n, y: r.n })) },
      ceiling: { y: G.cap, label: `stopped at ${full(G.cap)} tries` },
      tip: (n) => `<h5>${n} regions</h5>${triesAt(n)}<div class="muted">Greedy, DSATUR: ${n} choices</div>`,
    });
    const pct = (v) => `${Math.round(v * 100)}%`;
    lineChart($('f9-stuck'), {
      label: 'Share of random maps where greedy and DSATUR got stuck, against the number of regions',
      x: xAxis,
      y: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], fmt: pct },
      series: [
        { key: 'greedy', name: 'Greedy', cls: 's-greedy', dash: true, points: rows.map((r) => ({ x: r.n, y: r.greedyStuck })) },
        { key: 'dsatur', name: 'DSATUR', cls: 's-dsatur', points: rows.map((r) => ({ x: r.n, y: r.dsaturStuck })) },
      ],
      tip: (n) => {
        const r = rows.find((x) => x.n === n);
        return `<h5>${n} regions</h5><div><i class="tip-key s-greedy"></i>Greedy<b>${pct(r.greedyStuck)}</b></div>
          <div><i class="tip-key s-dsatur"></i>DSATUR<b>${pct(r.dsaturStuck)}</b></div>`;
      },
    });
    const r0 = rows[0];
    $('f9-caption').textContent =
      `Random maps: each region is the cell around a random point. Inland cells have about six neighbors, more than in the maps above. ` +
      `${r0.maps.rules} maps per size for greedy (random order) and DSATUR, ${r0.maps.search} for the searches. ` +
      `Shaded: the middle half of the maps. A search stops at ${full(G.cap)} tries; hollow dots reached it.`;
    let t = `<table><thead><tr><th>Regions</th><th>Greedy stuck</th><th>DSATUR stuck</th>${Object.values(S).map((x) => `<th>${x}<br><small>median tries</small></th>`).join('')}</tr></thead><tbody>`;
    for (const r of rows) {
      t += `<tr><td>${r.n}</td><td>${pct(r.greedyStuck)}</td><td>${pct(r.dsaturStuck)}</td>`;
      for (const key of Object.keys(S)) {
        const v = median(r, key);
        t += `<td>${v === null ? '—' : v >= G.cap ? `≥ ${full(G.cap)}` : full(v)}</td>`;
      }
      t += '</tr>';
    }
    $('f9-table').innerHTML = `<div class="table-scroll">${t}</tbody></table></div>`;
  })();

  // ===========================================================================
  // 10. The proof's idea: peel, put back, Kempe chains.
  // ===========================================================================
  (function proof() {
    const b = get('trap');
    const g = b.graph;
    const trace = Core.proofTrace(g);
    const view = new MapView($('f10-map'), b, { labels: 'all' });
    const readout = $('f10-readout');
    const peels = trace.steps.filter((s) => s.kind === 'peel').length;
    const E = g.neighbors.reduce((n, l) => n + l.length, 0) / 2;
    $('f10-euler').innerHTML = `<div class="stat-row">
      <div class="stat"><b>${g.n}</b><span>regions</span></div>
      <div class="stat"><b>${E}</b><span>borders (at most ${3 * g.n - 6})</span></div>
      <div class="stat"><b>${((2 * E) / g.n).toFixed(1)}</b><span>neighbors on average</span></div></div>`;
    view.setMorph(0.3);
    new Player({
      host: $('f10-player'),
      length: trace.steps.length,
      speed: 'normal',
      onStep: (k, prev) => {
        const s = trace.steps[k];
        showStep(view, trace, k, prev, g, {});
        if (s.kind !== 'chain' && s.kind !== 'swap' && s.kind !== 'blocked') view.showChain([]);
        const peeled = s.peeled || new Uint8Array(g.n);
        view.edges.forEach((e) => e.el.classList.toggle('gone', !!(peeled[e.i] || peeled[e.j])));
        if (s.kind === 'peel') view.setBadges([{ i: s.v, text: `${s.degree} left` }]);
        const before = k > 0 ? trace.steps[k - 1].colors : s.colors;
        let html = '';
        if (s.kind === 'start') html = `<p class="muted">Press play: first take the map apart, then put it back.</p>`;
        else if (s.kind === 'peel') {
          html = `<h4>Remove ${nm(g, s.v)}</h4><p>${plural(s.degree, 'neighbor')} left. We take the most connected region that has at most five.</p>`;
          if (k === peels) html += `<p><b>Now put them back</b>, last removed first.</p>`;
        } else if (s.kind === 'assign') {
          const around = g.neighbors[s.v].filter((u) => before[u]).length;
          html = `<h4>${nm(g, s.v)} comes back</h4>${slots(g, before, s.v, { chosen: s.color })}<p>${plural(around, 'colored neighbor')}.</p>`;
        } else if (s.kind === 'blocked') {
          html = `<div class="callout bad"><h4>${nm(g, s.v)} comes back next to all four colors</h4>${slots(g, s.colors, s.v)}
            <p>Try the ${sw(s.a)}–${sw(s.b)} chain from ${nms(g, s.starts)}: every region linked to them through ${sw(s.a)} and ${sw(s.b)}.
            It reaches ${nms(g, s.hits)}, so swapping would just trade ${sw(s.a)} for ${sw(s.b)}. Blocked.</p></div>`;
        } else if (s.kind === 'chain') {
          html = `<div class="callout chain"><h4>Another chain: ${sw(s.a)}–${sw(s.b)} from ${nms(g, s.starts)}</h4>
            <p>${plural(s.chain.length, 'region')}, and none is a ${sw(s.b)} neighbor of ${nm(g, s.v)}. Swap ${sw(s.a)} and ${sw(s.b)} inside it.
            The map stays valid: any region next to the chain but outside it has neither color.</p></div>`;
        } else if (s.kind === 'swap') {
          html = `<div class="callout chain"><h4>Swapped</h4><p>The map is still valid, and ${sw(s.a)} is now free for ${nm(g, s.v)}.</p></div>`;
        } else if (s.kind === 'done') {
          html = `<div class="callout good"><h4>Four colors</h4><p>${plural(trace.swaps, 'Kempe swap')} needed. One open chain was enough here. With five neighbors every chain can be blocked: that is the gap.</p></div>`;
        } else html = describe('proof', trace, k, g);
        readout.innerHTML = html;
      },
      tick: (k) => tickOf(trace.steps[k]),
    });
  })();

  // ===========================================================================
  // 11. Playground.
  // ===========================================================================
  (function lab() {
    const ALGOS = [
      { key: 'greedy', label: 'Greedy', order: true },
      { key: 'dsatur', label: 'DSATUR' },
      { key: 'backtrack', label: 'Backtracking', order: true, tree: true },
      { key: 'forward', label: 'Forward checking', order: true, tree: true, mrv: true },
      { key: 'peeling', label: 'Peeling' },
      { key: 'local', label: 'Local search' },
    ];
    const st = { map: 'patchwork', algo: 'forward', order: 'leftToRight', seed: 1, mrv: false };
    let b;
    let view;
    let tree;
    let trace;
    let dead;
    const readout = $('lab-readout');
    const opts = $('lab-opts');
    const treeBox = $('lab-tree-box');

    const player = new Player({
      host: $('lab-player'),
      length: 1,
      speed: 'fast',
      onStep: (k, prev) => step(k, prev),
      tick: (k) => trace && trace.steps[k] && tickOf(trace.steps[k]),
      doomed: (k) => dead && trace.algorithm !== 'local' && dead[k].length > 0 && !['stuck', 'deadend', 'wipeout'].includes(trace.steps[k].kind),
      legend: DOOM_KEY,
    });

    function mountMap() {
      b = get(st.map);
      const host = $('lab-map');
      host.replaceChildren();
      view = new MapView(host, b, { labels: 'auto' });
      load();
    }

    function load() {
      const g = b.graph;
      const A = ALGOS.find((a) => a.key === st.algo);
      const order = Core.ORDERS[st.order].make(b.map, g, st.seed);
      trace = {
        greedy: () => Core.greedyTrace(g, order),
        dsatur: () => Core.dsaturTrace(g),
        backtrack: () => Core.backtrackTrace(g, order),
        forward: () => Core.forwardCheckTrace(g, st.mrv ? null : order),
        peeling: () => Core.smallestLastTrace(g),
        local: () => Core.minConflictsTrace(g, st.seed),
      }[st.algo]();
      dead = deadPerStep(g, trace);
      view.opts.stripes = st.algo !== 'local';
      view.setMorph(st.algo === 'peeling' ? 0.3 : 0);
      treeBox.hidden = !A.tree;
      if (A.tree) {
        if (!tree)
          tree = new TreeView($('lab-tree'), {
            trace,
            graph: g,
            onPick: (s) => {
              player.pause();
              player.go(s);
            },
          });
        else {
          tree.o.graph = g;
          tree.setTrace(trace);
        }
      }
      // Options for this algorithm.
      opts.replaceChildren();
      if (A.order && !(A.mrv && st.mrv)) {
        const sel = h('select', { 'aria-label': 'Order' });
        for (const [key, o] of Object.entries(Core.ORDERS)) sel.append(h('option', { value: key }, o.label));
        sel.value = st.order;
        sel.addEventListener('change', () => {
          st.order = sel.value;
          if (st.order === 'random') st.seed++;
          load();
        });
        opts.append(h('label', { class: 'field' }, 'Order ', sel));
        if (st.order === 'random') opts.append(h('button', { type: 'button', class: 'btn', onclick: () => { st.seed++; load(); } }, 'Shuffle'));
      }
      if (A.mrv) {
        const cb = h('input', { type: 'checkbox' });
        cb.checked = st.mrv;
        cb.addEventListener('change', () => {
          st.mrv = cb.checked;
          load();
        });
        opts.append(h('label', { class: 'check' }, cb, ' Most cornered first'));
      }
      if (st.algo === 'local') opts.append(h('button', { type: 'button', class: 'btn', onclick: () => { st.seed++; load(); } }, 'New random start'));
      player.setLength(trace.steps.length, 0);
    }

    function step(k, prev) {
      if (!trace) return;
      const g = b.graph;
      const s = trace.steps[k];
      const local = trace.algorithm === 'local';
      let next = -1;
      const nx = trace.steps[k + 1];
      if (nx && nx.kind === 'assign' && ['greedy', 'dsatur'].includes(trace.algorithm)) next = nx.v;
      showStep(view, trace, k, prev, g, { dead: local ? null : dead, next });
      if (st.algo === 'peeling') {
        const peeled = s.peeled || new Uint8Array(g.n);
        view.edges.forEach((e) => e.el.classList.toggle('gone', !!(peeled[e.i] || peeled[e.j])));
        if (s.kind === 'peel') view.setBadges([{ i: s.v, text: `${s.degree} left` }]);
      } else view.edges.forEach((e) => e.el.classList.remove('gone'));
      if (tree && !treeBox.hidden) tree.show(k);
      const colored = s.colors.filter((c) => c).length;
      let stats = `<div class="stat-row"><div class="stat"><b>${colored}</b><span>of ${g.n} colored</span></div>`;
      if (s.backtracks !== undefined) stats += `<div class="stat"><b>${s.backtracks}</b><span>backtracks</span></div>`;
      if (tree && !treeBox.hidden) stats += `<div class="stat bad"><b>${tree.stats(k).wasted}</b><span>wasted tries</span></div>`;
      if (local) stats += `<div class="stat ${s.conflicts ? 'bad' : ''}"><b>${s.conflicts}</b><span>clashes</span></div>`;
      stats += '</div>';
      readout.innerHTML = stats + describe(trace.algorithm, trace, k, g, dead);
    }

    tabs($('lab-maps'), DATA.map((d) => ({ key: d.id, label: d.title, sub: String(d.regions.length) })), (key) => {
      st.map = key;
      mountMap();
    }, st.map);
    tabs($('lab-algos'), ALGOS.map((a) => ({ key: a.key, label: a.label })), (key) => {
      st.algo = key;
      load();
    }, st.algo);
    mountMap();
  })();
})();
