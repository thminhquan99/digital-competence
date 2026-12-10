/* Charts: hand-written SVG/HTML, no chart library. Animation via Motion when present. */
{
const D = window.DATA, Y = D.years, VN = D.vn;
const M = window.Motion || null;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';
const EASE = [0.2, 0.8, 0.2, 1];

const SRC = [
  { k: 'coal', n: 'Than', c: 'var(--coal)' },
  { k: 'gas', n: 'Khí', c: 'var(--gas)' },
  { k: 'hydro', n: 'Thủy điện', c: 'var(--hydro)' },
  { k: 'solar', n: 'Mặt trời', c: 'var(--solar)' },
  { k: 'wind', n: 'Gió', c: 'var(--wind)' },
  { k: 'other', n: 'Khác', c: 'var(--other)' },
];

/* ---------- helpers ---------- */
const nf = (v, d = 1) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const sgn = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v), d);
const lin = (d0, d1, r0, r1) => { const f = v => r0 + (v - d0) / ((d1 - d0) || 1) * (r1 - r0); f.inv = p => d0 + (p - r0) / ((r1 - r0) || 1) * (d1 - d0); return f; };
const logS = (d0, d1, r0, r1) => { const a = Math.log10(d0), b = Math.log10(d1); return v => r0 + (Math.log10(v) - a) / (b - a) * (r1 - r0); };
const lerp = (a, b, t) => a + (b - a) * t;
function niceStep(range, n) { const raw = range / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
function ticks(max, n = 5) { const s = niceStep(max || 1, n); const out = []; for (let v = 0; v <= max + 1e-9; v += s) out.push(+v.toFixed(6)); return { t: out, max: Math.max(out[out.length - 1], max), step: s }; }
function niceMax(max, n = 5) { const s = niceStep(max || 1, n); return Math.ceil(max / s - 1e-9) * s; }

function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) { const v = attrs[k]; if (v == null) continue; if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
  if (parent) parent.appendChild(e);
  return e;
}
function clear(svg) { while (svg.firstChild) svg.removeChild(svg.firstChild); }

function tween(from, to, opts, onUpdate) {
  if (!M || REDUCE) { onUpdate(to); return { stop() {} }; }
  return M.animate(from, to, { duration: 0.7, ease: EASE, ...opts, onUpdate });
}
/* first time the element scrolls into view, run fn once */
function onceInView(node, fn) {
  if (!M || REDUCE || !('IntersectionObserver' in window)) { fn(true); return; }
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.disconnect(); fn(false); } }, { threshold: 0.25 });
  io.observe(node);
}
/* Mount an SVG chart: draw(svg, W, H) on resize; intro progress 0..1 played on first view */
function mount(fig, draw) {
  const svg = fig.querySelector('svg');
  const st = { t: 0, W: 0, H: 0 };
  const redraw = () => { st.W = fig.clientWidth; st.H = fig.clientHeight; if (st.W > 0) draw(svg, st.W, st.H, st.t); };
  const ro = new ResizeObserver(redraw); ro.observe(fig);
  onceInView(fig, instant => {
    if (instant) { st.t = 1; redraw(); return; }
    tween(0, 1, { duration: 1.4 }, v => { st.t = v; redraw(); });
  });
  return redraw;
}

/* ---------- tooltip ---------- */
const tip = document.getElementById('tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.classList.add('on');
  const r = tip.getBoundingClientRect(), pad = 14;
  let left = x + pad, top = y + pad;
  if (left + r.width > innerWidth - 8) left = x - r.width - pad;
  if (top + r.height > innerHeight - 8) top = y - r.height - pad;
  tip.style.left = Math.max(8, left) + 'px'; tip.style.top = Math.max(8, top) + 'px';
}
function hideTip() { tip.classList.remove('on'); }
const row = (c, n, v) => `<div class="r"><span><i style="--c:${c}"></i>${n}</span><b>${v}</b></div>`;

/* axis helpers */
function yAxis(g, ticksArr, y, x0, x1, fmt) {
  const ax = el('g', { class: 'ax' }, g);
  ticksArr.forEach((v, i) => {
    el('line', { class: i === 0 ? 'base' : 'grid', x1: x0, x2: x1, y1: y(v), y2: y(v) }, ax);
    el('text', { x: x0 - 8, y: y(v) + 4, 'text-anchor': 'end', text: fmt(v) }, ax);
  });
}
function xYears(g, years, x, yPos, every) {
  const ax = el('g', { class: 'ax' }, g);
  years.forEach(yr => { if ((yr % every === 0) || yr === years[years.length - 1]) el('text', { x: x(yr), y: yPos, 'text-anchor': 'middle', text: yr }, ax); });
}
/* push labels apart vertically */
function spread(items, gap = 16) {
  items.sort((a, b) => a.y - b.y);
  for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < gap) items[i].y = items[i - 1].y + gap;
  return items;
}

const C = {};

/* ---------- HERO area ---------- */
C.hero = fig => {
  mount(fig, (svg, W, H, t) => {
    clear(svg);
    const m = { l: W < 520 ? 16 : 48, r: W < 520 ? 16 : 48, t: 40, b: 34 };
    const x = lin(2000, 2025, m.l, W - m.r), max = 340, y = lin(0, max, H - m.b, m.t);
    const defs = el('defs', {}, svg);
    const gr = el('linearGradient', { id: 'hg', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0%', style: 'stop-color:var(--accent);stop-opacity:.28' }, gr);
    el('stop', { offset: '100%', style: 'stop-color:var(--accent);stop-opacity:0' }, gr);
    const cp = el('clipPath', { id: 'hclip' }, defs);
    el('rect', { x: 0, y: 0, width: m.l + (W - m.l - m.r) * t + 2, height: H }, cp);
    const pts = VN.map(r => [x(r.year), y(r.total)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
    const g = el('g', { 'clip-path': 'url(#hclip)' }, svg);
    el('path', { d: line + `L${x(2025)},${y(0)}L${x(2000)},${y(0)}Z`, style: 'fill:url(#hg)' }, g);
    el('path', { d: line, style: 'fill:none;stroke:var(--accent);stroke-width:3;stroke-linejoin:round;stroke-linecap:round' }, g);
    el('line', { class: 'base', x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), style: 'stroke:var(--hair)' }, svg);
    xYears(svg, Y, x, H - 10, W < 520 ? 10 : 5);
    if (t > 0.98) {
      const a = pts[0], b = pts[pts.length - 1];
      el('circle', { cx: a[0], cy: a[1], r: 5, style: 'fill:var(--accent);stroke:var(--bg);stroke-width:2' }, svg);
      el('circle', { cx: b[0], cy: b[1], r: 6, style: 'fill:var(--accent);stroke:var(--bg);stroke-width:2' }, svg);
      el('text', { class: 'lbl', x: a[0], y: a[1] - 14, 'text-anchor': 'start', text: '26,6 TWh' }, svg);
      el('text', { class: 'lbl', x: b[0], y: b[1] - 16, 'text-anchor': 'end', text: '310,0 TWh' }, svg);
    }
    const hit = el('rect', { class: 'hit', x: m.l, y: 0, width: W - m.l - m.r, height: H }, svg);
    const xh = el('g', { class: 'xh', style: 'display:none' }, svg);
    const xl = el('line', { y1: m.t - 10, y2: H - m.b }, xh), dot = el('circle', { r: 5, style: 'fill:var(--accent);stroke:var(--bg);stroke-width:2' }, xh);
    hit.addEventListener('pointermove', e => {
      const r = svg.getBoundingClientRect(), yr = Math.round(x.inv(e.clientX - r.left)); const d = VN[Math.max(0, Math.min(25, yr - 2000))];
      xh.style.display = ''; xl.setAttribute('x1', x(d.year)); xl.setAttribute('x2', x(d.year)); dot.setAttribute('cx', x(d.year)); dot.setAttribute('cy', y(d.total));
      showTip(`<div class="t">${d.year}</div>${row('var(--accent)', 'Sản lượng', nf(d.total) + ' TWh')}`, e.clientX, e.clientY);
    });
    hit.addEventListener('pointerleave', () => { xh.style.display = 'none'; hideTip(); });
  });
};

/* ---------- 1. LINE ---------- */
C.line = (fig, ui) => {
  const st = { start: 2000, demand: 0 };
  const redraw = mount(fig, (svg, W, H, t) => {
    clear(svg);
    const small = W < 520;
    const m = { l: small ? 40 : 56, r: small ? 64 : 96, t: 30, b: 40 };
    const s0 = st.start, yrs = Y.filter(v => v >= Math.floor(s0));
    const vis = VN.filter(r => r.year >= s0 - 1);
    const maxV = Math.max(...VN.filter(r => r.year >= Math.ceil(s0)).map(r => r.demand));
    const tk = ticks(maxV * 1.04, 5), x = lin(s0, 2025, m.l, W - m.r), y = lin(0, tk.max, H - m.b, m.t);
    const defs = el('defs', {}, svg);
    const cp = el('clipPath', { id: 'lclip' }, defs);
    el('rect', { x: m.l - 6, y: 0, width: (W - m.l - m.r) * t + 12, height: H }, cp);
    yAxis(svg, tk.t, y, m.l, W - m.r, v => nf(v, 0));
    xYears(svg, yrs, x, H - m.b + 22, small ? 5 : (2025 - s0 > 12 ? 5 : 1));
    el('text', { class: 'axt', x: W - m.r, y: H - 2, 'text-anchor': 'end', text: 'Năm' }, svg);
    el('text', { class: 'axt', x: 4, y: 12, text: 'TWh' }, svg);
    const g = el('g', { 'clip-path': 'url(#lclip)' }, svg);
    const path = k => vis.map((r, i) => (i ? 'L' : 'M') + x(r.year).toFixed(1) + ',' + y(r[k]).toFixed(1)).join('');
    if (st.demand > 0.01) el('path', { d: path('demand'), style: `fill:none;stroke:var(--s2);stroke-width:2;opacity:${st.demand}` }, g);
    el('path', { d: path('total'), style: 'fill:none;stroke:var(--s1);stroke-width:2.5;stroke-linejoin:round' }, g);
    // end labels + start label
    if (t > 0.98) {
      const last = VN[25], first = VN.find(r => r.year >= Math.ceil(s0));
      const labs = [{ y: y(last.total), txt: nf(last.total) + ' TWh', sub: 'Sản lượng', c: 'var(--s1)' }];
      if (st.demand > 0.5) labs.push({ y: y(last.demand), txt: nf(last.demand) + ' TWh', sub: 'Nhu cầu', c: 'var(--s2)' });
      spread(labs, 30).forEach(l => {
        el('text', { class: 'lbl', x: x(2025) + 10, y: l.y + 4, text: l.txt }, svg);
        el('text', { class: 'lbl2', x: x(2025) + 10, y: l.y + 19, text: l.sub }, svg);
      });
      el('circle', { cx: x(2025), cy: y(last.total), r: 4.5, style: 'fill:var(--s1);stroke:var(--card);stroke-width:2' }, svg);
      el('circle', { cx: x(first.year), cy: y(first.total), r: 4.5, style: 'fill:var(--s1);stroke:var(--card);stroke-width:2' }, svg);
      el('text', { class: 'lbl halo', x: x(first.year) + 8, y: y(first.total) - 10, text: nf(first.total) + ' TWh' }, svg);
    }
    // crosshair
    const xh = el('g', { class: 'xh', style: 'display:none' }, svg);
    const xl = el('line', { y1: m.t, y2: H - m.b }, xh);
    const d1 = el('circle', { r: 5, style: 'fill:var(--s1);stroke:var(--card);stroke-width:2' }, xh);
    const d2 = el('circle', { r: 5, style: `fill:var(--s2);stroke:var(--card);stroke-width:2;display:${st.demand > 0.5 ? '' : 'none'}` }, xh);
    const hit = el('rect', { class: 'hit', x: m.l, y: 0, width: W - m.l - m.r, height: H - m.b }, svg);
    hit.addEventListener('pointermove', e => {
      const r = svg.getBoundingClientRect(); let yr = Math.round(x.inv(e.clientX - r.left)); yr = Math.max(Math.ceil(s0), Math.min(2025, yr));
      const d = VN[yr - 2000], p = VN[yr - 2001];
      xh.style.display = ''; [xl].forEach(l => { l.setAttribute('x1', x(yr)); l.setAttribute('x2', x(yr)); });
      d1.setAttribute('cx', x(yr)); d1.setAttribute('cy', y(d.total)); d2.setAttribute('cx', x(yr)); d2.setAttribute('cy', y(d.demand));
      let h = `<div class="t">${yr}</div>${row('var(--s1)', 'Sản lượng', nf(d.total, 2) + ' TWh')}`;
      if (st.demand > 0.5) h += row('var(--s2)', 'Nhu cầu', nf(d.demand, 2) + ' TWh') + row('transparent', 'Nhập khẩu ròng', nf(d.imports, 2) + ' TWh');
      if (p) h += row('transparent', 'So với năm trước', sgn((d.total / p.total - 1) * 100) + '%');
      showTip(h, e.clientX, e.clientY);
    });
    hit.addEventListener('pointerleave', () => { xh.style.display = 'none'; hideTip(); });
  });
  let tw;
  ui.range(v => { tw && tw.stop(); tw = tween(st.start, v, {}, val => { st.start = val; redraw(); }); });
  ui.demand(on => { tween(st.demand, on ? 1 : 0, { duration: 0.4 }, val => { st.demand = val; redraw(); }); });
};

/* ---------- 2. STACKED AREA ---------- */
C.area = (fig, ui) => {
  const st = { w: SRC.map(() => 1), m: 0 };
  const redraw = mount(fig, (svg, W, H, t) => {
    clear(svg);
    const small = W < 520;
    const m = { l: small ? 36 : 52, r: small ? 12 : 92, t: 30, b: 40 };
    const x = lin(2000, 2025, m.l, W - m.r);
    // values per year per series, blended abs<->pct
    const rows = VN.map(r => {
      const raw = SRC.map((s, i) => (r[s.k] || 0) * st.w[i]);
      const sum = raw.reduce((a, b) => a + b, 0) || 1;
      return raw.map(v => lerp(v, v / sum * 100, st.m));
    });
    const absMax = Math.max(...VN.map(r => SRC.reduce((a, s, i) => a + (r[s.k] || 0) * st.w[i], 0)));
    const top = lerp(niceMax(absMax * 1.02, 7), 100, st.m) || 1;
    const tk = ticks(top, 5), y = lin(0, top, H - m.b, m.t);
    yAxis(svg, tk.t.filter(v => v <= top + 1e-6), y, m.l, W - m.r, v => nf(v, 0) + (st.m > 0.5 ? '%' : ''));
    xYears(svg, Y, x, H - m.b + 22, small ? 10 : 5);
    el('text', { class: 'axt', x: 4, y: 12, text: st.m > 0.5 ? '%' : 'TWh' }, svg);
    const defs = el('defs', {}, svg), cp = el('clipPath', { id: 'aclip' }, defs);
    el('rect', { x: m.l, y: 0, width: (W - m.l - m.r) * t, height: H }, cp);
    const g = el('g', { 'clip-path': 'url(#aclip)' }, svg);
    const base = Y.map(() => 0);
    const bands = [];
    SRC.forEach((s, i) => {
      const lo = base.slice(), hi = base.map((b, j) => b + rows[j][i]);
      hi.forEach((v, j) => base[j] = v);
      bands.push({ s, lo, hi });
      if (st.w[i] < 0.001) return;
      const up = Y.map((yr, j) => `${x(yr).toFixed(1)},${y(hi[j]).toFixed(1)}`).join('L');
      const dn = Y.map((yr, j) => `${x(yr).toFixed(1)},${y(lo[j]).toFixed(1)}`).reverse().join('L');
      el('path', { d: `M${up}L${dn}Z`, style: `fill:${s.c};stroke:var(--card);stroke-width:1.5;stroke-linejoin:round` }, g);
    });
    // direct labels on the right for thick bands
    if (!small && t > 0.98) {
      const labs = [];
      bands.forEach(b => { const h = y(b.lo[25]) - y(b.hi[25]); if (h > 14) labs.push({ y: (y(b.lo[25]) + y(b.hi[25])) / 2, n: b.s.n }); });
      spread(labs, 16).forEach(l => el('text', { class: 'lbl2', x: W - m.r + 8, y: l.y + 4, text: l.n }, svg));
    }
    const xh = el('g', { class: 'xh', style: 'display:none' }, svg); const xl = el('line', { y1: m.t, y2: H - m.b }, xh);
    const hit = el('rect', { class: 'hit', x: m.l, y: 0, width: W - m.l - m.r, height: H - m.b }, svg);
    hit.addEventListener('pointermove', e => {
      const r = svg.getBoundingClientRect(); const yr = Math.max(2000, Math.min(2025, Math.round(x.inv(e.clientX - r.left)))); const d = VN[yr - 2000];
      xl.setAttribute('x1', x(yr)); xl.setAttribute('x2', x(yr)); xh.style.display = '';
      let tot = 0; SRC.forEach((s, i) => { if (st.w[i] > 0.5) tot += d[s.k] || 0; });
      let h = `<div class="t">${yr}</div>`;
      SRC.slice().reverse().forEach(s => { const i = SRC.indexOf(s); if (st.w[i] > 0.5) h += row(s.c, s.n, `${nf(d[s.k], 2)} TWh · ${nf((d[s.k] || 0) / tot * 100)}%`); });
      h += row('transparent', 'Tổng hiển thị', nf(tot, 2) + ' TWh');
      showTip(h, e.clientX, e.clientY);
    });
    hit.addEventListener('pointerleave', () => { xh.style.display = 'none'; hideTip(); });
  });
  ui.unit(v => tween(st.m, v === 'pct' ? 1 : 0, {}, val => { st.m = val; redraw(); }));
  ui.toggle((i, on) => tween(st.w[i], on ? 1 : 0, { duration: 0.5 }, val => { st.w[i] = val; redraw(); }));
};

/* ---------- 3. DONUT ---------- */
C.donut = (fig, ui) => {
  const shares = yr => { const r = VN[yr - 2000]; return SRC.map(s => (r[s.k] || 0) / r.total * 100); };
  const st = { yr: 2025, sh: shares(2025), hover: -1 };
  const redraw = mount(fig, (svg, W, H, t) => {
    clear(svg);
    const R = Math.min(H / 2 - 30, W / 2 - (W < 520 ? 40 : 110)), r0 = R * 0.62, cx = W / 2, cy = H / 2;
    const arc = (a0, a1, ro, ri) => {
      const p = (a, rr) => [cx + rr * Math.sin(a), cy - rr * Math.cos(a)];
      const big = a1 - a0 > Math.PI ? 1 : 0, [x0, y0] = p(a0, ro), [x1, y1] = p(a1, ro), [x2, y2] = p(a1, ri), [x3, y3] = p(a0, ri);
      return `M${x0},${y0}A${ro},${ro} 0 ${big} 1 ${x1},${y1}L${x2},${y2}A${ri},${ri} 0 ${big} 0 ${x3},${y3}Z`;
    };
    let a = 0; const total = 2 * Math.PI * t, pad = 0.012;
    const labs = [];
    st.sh.forEach((v, i) => {
      const span = v / 100 * total; if (span <= 0.0005) { a += span; return; }
      const a0 = a + Math.min(pad, span / 3), a1 = a + span - Math.min(pad, span / 3);
      const ro = R + (st.hover === i ? 8 : 0);
      const p = el('path', { d: arc(a0, a1, ro, r0), style: `fill:${SRC[i].c};cursor:pointer;transition:opacity .2s;opacity:${st.hover >= 0 && st.hover !== i ? .45 : 1}` }, svg);
      p.addEventListener('pointerenter', () => { st.hover = i; redraw(); });
      p.addEventListener('pointermove', e => { const r = VN[Math.round(st.yr) - 2000]; showTip(`<div class="t">${SRC[i].n} · ${Math.round(st.yr)}</div>${row(SRC[i].c, 'Tỷ trọng', nf(v) + '%')}${row('transparent', 'Sản lượng', nf(r[SRC[i].k], 2) + ' TWh')}`, e.clientX, e.clientY); });
      p.addEventListener('pointerleave', () => { st.hover = -1; hideTip(); redraw(); });
      if (v >= 3 && t > 0.98) { const mid = (a0 + a1) / 2; labs.push({ mid, v, i }); }
      a += span;
    });
    labs.forEach(l => {
      const rr = R + 22, lx = cx + rr * Math.sin(l.mid), ly = cy - rr * Math.cos(l.mid);
      el('text', { class: 'lbl', x: lx, y: ly + 4, 'text-anchor': Math.sin(l.mid) > 0.15 ? 'start' : Math.sin(l.mid) < -0.15 ? 'end' : 'middle', text: nf(l.v) + '%' }, svg);
    });
    const yr = Math.round(st.yr), tot = VN[yr - 2000].total;
    el('text', { x: cx, y: cy - 8, 'text-anchor': 'middle', style: `font-size:${Math.max(26, R * 0.26)}px;font-weight:700;fill:var(--ink);letter-spacing:-.03em`, text: yr }, svg);
    el('text', { x: cx, y: cy + 18, 'text-anchor': 'middle', class: 'lbl2', text: nf(tot) + ' TWh' }, svg);
  });
  let tw;
  const go = yr => { const from = st.sh.slice(), to = shares(yr); st.yr = yr; tw && tw.stop(); tw = tween(0, 1, { duration: 0.5 }, p => { st.sh = from.map((v, i) => lerp(v, to[i], p)); redraw(); }); ui.update(yr, to); };
  ui.bind(go); ui.update(2025, st.sh);
};

/* ---------- 4. GROUPED COLUMNS (HTML) ---------- */
C.cols = (fig, ui) => {
  fig.innerHTML = '';
  const grid = document.createElement('div'); grid.className = 'cols';
  const gl = document.createElement('div'); gl.style.cssText = 'position:absolute;inset:0 0 60px 0;pointer-events:none';
  fig.appendChild(gl); fig.appendChild(grid);
  const base = document.createElement('div'); base.className = 'cols-base'; grid.appendChild(base);
  const groups = SRC.map(s => {
    const g = document.createElement('div'); g.className = 'colgrp';
    g.innerHTML = `<div class="pair"><div class="c a"><span class="cv"></span></div><div class="c b" style="--c:${s.c}"><span class="cv"></span></div></div><div class="cap">${s.n}<span></span></div>`;
    grid.appendChild(g); return g;
  });
  const update = (A, B) => {
    const ra = VN[A - 2000], rb = VN[B - 2000];
    const max = niceMax(Math.max(...SRC.map(s => Math.max(ra[s.k], rb[s.k]))) * 1.08, 4);
    const tk = ticks(max, 4);
    gl.innerHTML = tk.t.slice(1).map(v => `<div style="position:absolute;left:var(--gut);right:0;bottom:${v / tk.max * 100}%;border-top:1px solid var(--hair)"><span style="position:absolute;left:0;top:-9px;font-size:12px;line-height:18px;color:var(--ink-2);font-variant-numeric:tabular-nums">${nf(v, 0)}</span></div>`).join('');
    groups.forEach((g, i) => {
      const s = SRC[i], va = ra[s.k], vb = rb[s.k];
      const [ca, cb] = g.querySelectorAll('.c');
      ca.style.height = (va / tk.max * 100) + '%'; cb.style.height = (vb / tk.max * 100) + '%';
      ca.firstChild.textContent = nf(va); cb.firstChild.textContent = nf(vb);
      const d = vb - va; g.querySelector('.cap span').textContent = (d >= 0 ? '▲ ' : '▼ ') + sgn(d);
      const tipH = `<div class="t">${s.n}</div>${row('var(--muted-mark)', A, nf(va, 2) + ' TWh')}${row(s.c, B, nf(vb, 2) + ' TWh')}${row('transparent', 'Chênh lệch', sgn(d, 2) + ' TWh')}`;
      g.onpointermove = e => showTip(tipH, e.clientX, e.clientY); g.onpointerleave = hideTip;
    });
  };
  let shown = false; const pending = { a: 2015, b: 2025 };
  onceInView(fig, () => { shown = true; update(pending.a, pending.b); });
  ui.bind((a, b) => { pending.a = a; pending.b = b; if (shown) update(a, b); });
};

/* ---------- 5. ASEAN RANK (HTML rows, FLIP) ---------- */
const MET = {
  gen: { n: 'Sản lượng điện', u: 'TWh', d: 1, sub: 'Đơn vị: TWh · Sắp xếp giảm dần' },
  pc: { n: 'Điện bình quân đầu người', u: 'kWh/người', d: 0, sub: 'Đơn vị: kWh/người · Sắp xếp giảm dần' },
  ren: { n: 'Tỷ trọng điện tái tạo', u: '%', d: 1, sub: 'Đơn vị: % sản lượng · Sắp xếp giảm dần' },
  ci: { n: 'Cường độ carbon của điện', u: 'gCO₂/kWh', d: 0, sub: 'Đơn vị: gCO₂/kWh · Sắp xếp giảm dần (cao = phát thải nhiều)' },
};
C.rank = (box, ui) => {
  const names = Object.keys(D.asean);
  const rows = {};
  names.forEach(n => {
    const r = document.createElement('div'); r.className = 'rrow' + (n === 'Việt Nam' ? ' vn' : '');
    r.innerHTML = `<div class="n">${n}</div><div class="track"><div class="bar"></div><span class="val"></span></div>`;
    box.appendChild(r); rows[n] = r;
  });
  const st = { metric: 'gen', yr: 2024 };
  const update = (animate = true) => {
    const i = st.yr - 2000, mt = MET[st.metric];
    const vals = names.map(n => ({ n, v: D.asean[n][i] ? D.asean[n][i][st.metric] : null }));
    vals.sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
    const max = Math.max(...vals.map(v => v.v || 0)) || 1;
    const before = {}; names.forEach(n => before[n] = rows[n].getBoundingClientRect().top);
    vals.forEach(({ n, v }) => {
      const r = rows[n]; box.appendChild(r);
      r.querySelector('.bar').style.width = v == null ? '0' : (v / max * 82) + '%';
      r.querySelector('.val').textContent = v == null ? 'không có số liệu' : nf(v, mt.d) + (st.metric === 'ren' ? '%' : '');
      const d = D.asean[n][i];
      r.onpointermove = e => showTip(`<div class="t">${n} · ${st.yr}</div>` + (d ? row('transparent', 'Sản lượng', nf(d.gen) + ' TWh') + row('transparent', 'Bình quân', nf(d.pc, 0) + ' kWh/người') + row('transparent', 'Tái tạo', nf(d.ren) + '%') + row('transparent', 'Cường độ carbon', nf(d.ci, 0) + ' g/kWh') : 'Không có số liệu'), e.clientX, e.clientY);
      r.onpointerleave = hideTip;
    });
    if (animate && M && !REDUCE) names.forEach(n => { const dy = before[n] - rows[n].getBoundingClientRect().top; if (Math.abs(dy) > 1) M.animate(rows[n], { transform: [`translateY(${dy}px)`, 'translateY(0px)'] }, { duration: 0.6, ease: EASE }); });
    ui.titles(`${mt.n} các nước ASEAN, ${st.yr}`, mt.sub);
  };
  // start with zero widths, fill on view
  onceInView(box, () => update(false));
  ui.bind(p => { Object.assign(st, p); update(true); });
};

/* ---------- 6. BUBBLE SCATTER ---------- */
C.scatter = (fig, ui) => {
  const names = Object.keys(D.asean);
  const st = { yr: 2024 };
  const at = (n, yr) => { const a = D.asean[n], i0 = Math.floor(yr) - 2000, i1 = Math.min(24, i0 + 1), f = yr - Math.floor(yr); const p = a[i0], q = a[i1]; if (!p || !q || p.pc == null || p.ci == null) return null; return { pc: lerp(p.pc, q.pc, f), ci: lerp(p.ci, q.ci, f), pop: lerp(p.pop, q.pop, f) }; };
  const redraw = mount(fig, (svg, W, H, t) => {
    clear(svg);
    const small = W < 520, m = { l: small ? 40 : 56, r: 24, t: 30, b: 44 };
    const x = logS(30, 20000, m.l, W - m.r), y = lin(0, 1000, H - m.b, m.t);
    yAxis(svg, [0, 200, 400, 600, 800, 1000], y, m.l, W - m.r, v => nf(v, 0));
    const ax = el('g', { class: 'ax' }, svg);
    (small ? [100, 1000, 10000] : [30, 100, 300, 1000, 3000, 10000]).forEach(v => { el('line', { class: 'grid', x1: x(v), x2: x(v), y1: m.t, y2: H - m.b }, ax); el('text', { x: x(v), y: H - m.b + 20, 'text-anchor': 'middle', text: nf(v, 0) }, ax); });
    el('text', { class: 'axt', x: W - m.r, y: H - 4, 'text-anchor': 'end', text: 'kWh/người (thang log)' }, svg);
    el('text', { class: 'axt', x: 4, y: 12, text: 'gCO₂/kWh' }, svg);
    const rS = v => Math.sqrt(v) / Math.sqrt(290e6) * (small ? 24 : 36) * t;
    // VN trail
    const yr = st.yr, trail = [];
    for (let k = 2000; k <= Math.floor(yr); k++) { const p = at('Việt Nam', k); if (p) trail.push([x(p.pc), y(p.ci)]); }
    const now = at('Việt Nam', yr); if (now) trail.push([x(now.pc), y(now.ci)]);
    if (trail.length > 1 && t > 0.5) {
      el('path', { d: 'M' + trail.map(p => p.map(v => v.toFixed(1)).join(',')).join('L'), style: 'fill:none;stroke:var(--s1);stroke-width:1.5;opacity:.45' }, svg);
      trail.slice(0, -1).forEach(p => el('circle', { cx: p[0], cy: p[1], r: 2.5, style: 'fill:var(--s1);opacity:.45' }, svg));
      const p0 = trail[0]; el('text', { class: 'lbl2 halo', x: p0[0] - 6, y: p0[1] + 16, 'text-anchor': 'end', text: '2000' }, svg);
    }
    const order = names.map(n => ({ n, p: at(n, yr) })).filter(o => o.p).sort((a, b) => b.p.pop - a.p.pop);
    order.sort((a, b) => (a.n === 'Việt Nam') - (b.n === 'Việt Nam'));
    const labs = [];
    order.forEach(({ n, p }) => {
      const cx = x(p.pc), cy = y(p.ci), r = Math.max(4, rS(p.pop)), vn = n === 'Việt Nam';
      const c = el('circle', { cx, cy, r, style: `fill:${vn ? 'var(--s1)' : 'var(--muted-mark)'};fill-opacity:${vn ? .9 : .7};stroke:var(--card);stroke-width:2;cursor:pointer` }, svg);
      c.addEventListener('pointermove', e => showTip(`<div class="t">${n} · ${Math.round(yr)}</div>${row('transparent', 'Bình quân', nf(p.pc, 0) + ' kWh/người')}${row('transparent', 'Cường độ carbon', nf(p.ci, 0) + ' g/kWh')}${row('transparent', 'Dân số', nf(p.pop / 1e6) + ' triệu')}`, e.clientX, e.clientY));
      c.addEventListener('pointerleave', hideTip);
      labs.push({ x: cx + r + 6, y: cy + 4, n, vn });
    });
    if (t > 0.98) labs.filter(l => !small || l.vn).forEach(l => el('text', { class: (l.vn ? 'lbl' : 'lbl2') + ' halo', x: l.x, y: l.y, text: l.n }, svg));
  });
  let tw;
  ui.bind((yr, smooth) => { tw && tw.stop(); if (smooth) tw = tween(st.yr, yr, { duration: 0.6, ease: 'linear' }, v => { st.yr = v; redraw(); }); else { st.yr = yr; redraw(); } });
};

/* ---------- 7. HEATMAP ---------- */
const SEQ = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];
const BINS = [0, 1, 5, 10, 20, 35, 50];
const binOf = v => { let b = 0; BINS.forEach((t, i) => { if (v >= t) b = i; }); return b; };
C.heat = (fig, scaleBox) => {
  scaleBox.innerHTML = '<div style="display:flex;gap:2px;align-items:center;font-size:12px;color:var(--ink-2)">' +
    SEQ.map((c, i) => `<span style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:3px"><i style="display:block;width:38px;height:10px;border-radius:2px;background:${c}"></i>${BINS[i]}${i === SEQ.length - 1 ? '%+' : ''}</span>`).join('') + '</div>';
  let animated = false;
  mount(fig, (svg, W, H, t) => {
    clear(svg);
    const small = W < 520, m = { l: small ? 64 : 84, r: 4, t: 4, b: 26 };
    const cw = (W - m.l - m.r) / Y.length, ch = (H - m.t - m.b) / SRC.length;
    const g = el('g', {}, svg), cells = [];
    SRC.forEach((s, i) => {
      el('text', { class: 'lbl2', x: m.l - 10, y: m.t + i * ch + ch / 2 + 4, 'text-anchor': 'end', text: s.n }, svg);
      VN.forEach((r, j) => {
        const v = (r[s.k] || 0) / r.total * 100, b = binOf(v);
        const c = el('rect', { x: m.l + j * cw + 1, y: m.t + i * ch + 1, width: Math.max(1, cw - 2), height: Math.max(1, ch - 2), rx: 3, style: `fill:${SEQ[b]};cursor:pointer` }, g);
        c.addEventListener('pointermove', e => showTip(`<div class="t">${s.n} · ${r.year}</div>${row(SEQ[b], 'Tỷ trọng', nf(v) + '%')}${row('transparent', 'Sản lượng', nf(r[s.k], 2) + ' TWh')}`, e.clientX, e.clientY));
        c.addEventListener('pointerleave', hideTip);
        cells.push(c);
        if (!small && v >= 30 && cw > 26) el('text', { x: m.l + j * cw + cw / 2, y: m.t + i * ch + ch / 2 + 4, 'text-anchor': 'middle', style: 'font-size:10px;font-weight:600;fill:#fff;pointer-events:none', text: Math.round(v) }, g);
      });
    });
    const ax = el('g', { class: 'ax' }, svg);
    Y.forEach((yr, j) => { if (yr % (small ? 10 : 5) === 0 || yr === 2025) el('text', { x: m.l + j * cw + cw / 2, y: H - 6, 'text-anchor': 'middle', text: yr }, ax); });
    if (!animated && t < 1 && M && !REDUCE) { animated = true; M.animate(cells, { opacity: [0, 1] }, { delay: M.stagger(0.006), duration: 0.4 }); }
  });
};

/* ---------- 8. MULTI-LINE ---------- */
C.ci = (fig, ui) => {
  const series = [{ n: 'Việt Nam', c: 'var(--s1)' }, { n: 'ASEAN', c: 'var(--s2)' }, { n: 'Thế giới', c: 'var(--s3)' }];
  const st = { w: [1, 1, 1] };
  const redraw = mount(fig, (svg, W, H, t) => {
    clear(svg);
    const small = W < 520, m = { l: small ? 36 : 52, r: small ? 70 : 110, t: 30, b: 40 };
    const x = lin(2000, 2025, m.l, W - m.r), y = lin(0, 700, H - m.b, m.t);
    yAxis(svg, [0, 100, 200, 300, 400, 500, 600, 700], y, m.l, W - m.r, v => nf(v, 0));
    xYears(svg, Y, x, H - m.b + 22, small ? 10 : 5);
    el('text', { class: 'axt', x: 4, y: 12, text: 'gCO₂/kWh' }, svg);
    const defs = el('defs', {}, svg), cp = el('clipPath', { id: 'cclip' }, defs);
    el('rect', { x: m.l - 6, y: 0, width: (W - m.l - m.r) * t + 12, height: H }, cp);
    const g = el('g', { 'clip-path': 'url(#cclip)' }, svg);
    const labs = [];
    series.forEach((s, i) => {
      if (st.w[i] < 0.01) return;
      const v = D.ci[s.n];
      el('path', { d: Y.map((yr, j) => (j ? 'L' : 'M') + x(yr).toFixed(1) + ',' + y(v[j]).toFixed(1)).join(''), style: `fill:none;stroke:${s.c};stroke-width:${i === 0 ? 2.5 : 2};opacity:${st.w[i]};stroke-linejoin:round` }, g);
      if (st.w[i] > 0.5) labs.push({ y: y(v[25]), n: s.n, v: v[25], c: s.c, cy: y(v[25]) });
    });
    if (t > 0.98) {
      labs.forEach(l => el('circle', { cx: x(2025), cy: l.cy, r: 4, style: `fill:${l.c};stroke:var(--card);stroke-width:2` }, svg));
      spread(labs, 30).forEach(l => { el('text', { class: 'lbl', x: x(2025) + 10, y: l.y + 2, text: nf(l.v, 0) + ' g' }, svg); el('text', { class: 'lbl2', x: x(2025) + 10, y: l.y + 16, text: l.n }, svg); });
    }
    const xh = el('g', { class: 'xh', style: 'display:none' }, svg); const xl = el('line', { y1: m.t, y2: H - m.b }, xh);
    const hit = el('rect', { class: 'hit', x: m.l, y: 0, width: W - m.l - m.r, height: H - m.b }, svg);
    hit.addEventListener('pointermove', e => {
      const r = svg.getBoundingClientRect(); const yr = Math.max(2000, Math.min(2025, Math.round(x.inv(e.clientX - r.left))));
      xl.setAttribute('x1', x(yr)); xl.setAttribute('x2', x(yr)); xh.style.display = '';
      let h = `<div class="t">${yr}</div>`; series.forEach((s, i) => { if (st.w[i] > 0.5) h += row(s.c, s.n, nf(D.ci[s.n][yr - 2000], 0) + ' g/kWh'); });
      showTip(h, e.clientX, e.clientY);
    });
    hit.addEventListener('pointerleave', () => { xh.style.display = 'none'; hideTip(); });
  });
  ui.legend(series, (i, on) => tween(st.w[i], on ? 1 : 0, { duration: 0.4 }, v => { st.w[i] = v; redraw(); }));
};

window.Charts = { C, SRC, nf, sgn, tween, onceInView, M, REDUCE, EASE };
}
