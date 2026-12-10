/* Page wiring: smooth scroll, reveals, tables, notes, controls. */
{
const { C, SRC, nf, sgn, tween, onceInView, M, REDUCE, EASE } = window.Charts;
const D = window.DATA, VN = D.vn;
const $ = s => document.querySelector(s);

/* ---------- Lenis smooth scroll ---------- */
let lenis = null;
if (window.Lenis && !REDUCE) {
  lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
  const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'), t = id.length > 1 && document.querySelector(id);
  if (!t) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(t, { offset: -56, duration: 1.2 }); else t.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' });
  history.replaceState(null, '', id);
}));

/* ---------- scroll progress + hero parallax + reveals (Motion) ---------- */
if (M && !REDUCE) {
  M.scroll(M.animate('#progress', { transform: ['scaleX(0)', 'scaleX(1)'] }, { ease: 'linear' }));
  M.scroll(M.animate('#hero-fig', { transform: ['scale(1)', 'scale(.92)'], opacity: [1, 0.35] }, { ease: 'linear' }), { target: $('#tong-quan'), offset: ['start start', 'end start'] });
  M.inView('.reveal', ({ target }) => { M.animate(target, { opacity: [0, 1], transform: ['translateY(28px)', 'translateY(0px)'] }, { duration: 0.8, ease: EASE }); }, { amount: 0.15 });
}

/* nav highlight */
const links = [...document.querySelectorAll('.nav .links a')];
const navIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(l => l.classList.toggle('on', l.getAttribute('href') === '#' + e.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main section[id]').forEach(s => navIO.observe(s));

/* ---------- segmented control helper ---------- */
function seg(id, cb) {
  const g = document.getElementById(id);
  g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    cb(b.dataset.v);
  });
}
function notes(id, items) {
  document.getElementById(id).innerHTML = items.map(([big, txt]) => `<div class="note"><b>${big}</b>${txt}</div>`).join('');
}
async function copyText(btn, text) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Đã sao chép'; }
  catch (_) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); btn.textContent = 'Đã sao chép'; } catch (__) { btn.textContent = 'Không sao chép được'; }
    ta.remove();
  }
  setTimeout(() => btn.textContent = old, 1600);
}
/* play button helper over a range input */
function player(btn, input, onStep) {
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; btn.textContent = '▶ Phát'; btn.setAttribute('aria-label', 'Phát'); };
  btn.addEventListener('click', () => {
    if (timer) return stop();
    if (+input.value >= +input.max) { input.value = input.min; onStep(+input.value, false); }
    btn.textContent = '❚❚ Dừng'; btn.setAttribute('aria-label', 'Dừng');
    timer = setInterval(() => { const v = +input.value + 1; if (v > +input.max) return stop(); input.value = v; onStep(v, true); }, 700);
  });
  input.addEventListener('input', () => { if (timer) stop(); onStep(+input.value, false); });
}

/* custom year picker: button + popover grid (listbox), keyboard friendly */
const ypAll = [];
function yearPicker(root, onChange) {
  const label = root.dataset.label, years = D.years, id = root.id + '-pop';
  let value = +root.dataset.value, other = null, act = value;
  const sw = root.querySelector('.sw');
  root.innerHTML = `<button type="button" class="yp-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}"></button>
    <div class="yp-pop" id="${id}" role="listbox" aria-label="${label}" tabindex="-1"><div class="hd">${label}</div>${years.map(y => `<button type="button" role="option" data-y="${y}">${y}</button>`).join('')}</div>`;
  const btn = root.querySelector('.yp-btn'), pop = root.querySelector('.yp-pop'), opts = [...pop.querySelectorAll('[data-y]')];
  btn.append(sw);
  btn.insertAdjacentHTML('beforeend', `<span class="k">${label}</span><span class="v"></span><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  const paint = () => {
    btn.querySelector('.v').textContent = value;
    opts.forEach(o => { const y = +o.dataset.y; o.setAttribute('aria-selected', y === value); o.classList.toggle('act', y === act); o.classList.toggle('other', y === other); o.title = y === other ? 'Năm đang so sánh' : ''; });
  };
  const open = () => { ypAll.forEach(p => p !== api && p.close()); act = value; paint(); pop.classList.add('on'); btn.setAttribute('aria-expanded', 'true'); pop.querySelector(`[data-y="${act}"]`).focus(); };
  const close = (focus) => { if (!pop.classList.contains('on')) return; pop.classList.remove('on'); btn.setAttribute('aria-expanded', 'false'); if (focus) btn.focus(); };
  const pick = y => { value = y; paint(); close(true); onChange(); };
  btn.addEventListener('click', () => pop.classList.contains('on') ? close() : open());
  btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
  pop.addEventListener('click', e => { const o = e.target.closest('[data-y]'); if (o) pick(+o.dataset.y); });
  pop.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 5, ArrowUp: -5 }[e.key];
    if (step) { e.preventDefault(); act = Math.max(years[0], Math.min(years[years.length - 1], act + step)); paint(); pop.querySelector(`[data-y="${act}"]`).focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') close();
  });
  document.addEventListener('pointerdown', e => { if (!root.contains(e.target)) close(); });
  const api = { get value() { return value; }, other(y) { other = y; paint(); }, close };
  ypAll.push(api); paint();
  return api;
}

/* ---------- KPIs ---------- */
const k25 = VN[25], k24 = VN[24];
const KP = [
  { v: k25.total, d: 1, u: 'TWh', l: 'Tổng sản lượng điện 2025', delta: `${sgn((k25.total / k24.total - 1) * 100)}% so với 2024` },
  { v: k25.pc, d: 0, u: 'kWh', l: 'Điện bình quân mỗi người', delta: `${sgn((k25.pc / k24.pc - 1) * 100)}% so với 2024` },
  { v: 45.42, d: 1, u: '%', l: 'Tỷ trọng điện tái tạo', delta: `${sgn(45.42 - 42.28)} điểm % so với 2024` },
  { v: k25.ci, d: 0, u: 'g/kWh', l: 'Cường độ carbon', delta: `${sgn((k25.ci / k24.ci - 1) * 100)}% so với 2024` },
];
$('#kpis').innerHTML = KP.map(k => `<div class="kpi"><div class="v"><span data-v="${k.v}" data-d="${k.d}">${nf(k.v, k.d)}</span><small>${k.u}</small></div><div class="l">${k.l}</div><div class="d">${k.delta}</div></div>`).join('');
onceInView($('#kpis'), instant => {
  if (instant) return;
  document.querySelectorAll('#kpis [data-v]').forEach(s => { const v = +s.dataset.v, d = +s.dataset.d; tween(0, v, { duration: 1.6 }, x => s.textContent = nf(x, d)); });
});

/* ---------- raw table ---------- */
const COLS = [
  ['year', 'Năm', 0], ['coal', 'Than', 2], ['gas', 'Khí', 2], ['hydro', 'Thủy điện', 2], ['solar', 'Mặt trời', 2], ['wind', 'Gió', 2], ['other', 'Khác', 2],
  ['total', 'Tổng', 2], ['demand', 'Nhu cầu', 2], ['imports', 'Nhập khẩu ròng', 2], ['ci', 'gCO₂/kWh', 0], ['pc', 'kWh/người', 0], ['pop', 'Dân số (triệu)', 2],
];
const COLOR = Object.fromEntries(SRC.map(s => [s.k, s.c]));
const tableState = { k: 'year', dir: 1 };
function renderRaw() {
  const rows = VN.slice().sort((a, b) => (a[tableState.k] - b[tableState.k]) * tableState.dir);
  const th = COLS.map(([k, n]) => `<th><button type="button" data-k="${k}" ${tableState.k === k ? `data-dir="${tableState.dir > 0 ? '▲' : '▼'}"` : ''}>${COLOR[k] ? `<span class="dot" style="background:${COLOR[k]}"></span>` : ''}${n}</button></th>`).join('');
  const body = rows.map(r => `<tr${r.year === 2025 ? ' class="hl"' : ''}>${COLS.map(([k, , d]) => `<td>${k === 'year' ? r.year + (r.year === 2025 ? '*' : '') : k === 'pop' ? nf(r.pop / 1e6, d) : nf(r[k], d)}</td>`).join('')}</tr>`).join('');
  $('#raw-table').innerHTML = `<thead><tr>${th}</tr></thead><tbody>${body}</tbody>`;
}
$('#raw-table').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  if (tableState.k === b.dataset.k) tableState.dir *= -1; else { tableState.k = b.dataset.k; tableState.dir = b.dataset.k === 'year' ? 1 : -1; }
  renderRaw();
});
renderRaw();
const csv = ['Năm,Than (TWh),Khí (TWh),Thủy điện (TWh),Mặt trời (TWh),Gió (TWh),Khác (TWh),Tổng (TWh),Nhu cầu (TWh),Nhập khẩu ròng (TWh),gCO2/kWh,kWh/người,Dân số']
  .concat(VN.map(r => [r.year, r.coal, r.gas, r.hydro, r.solar, r.wind, r.other, r.total, r.demand, r.imports, r.ci, r.pc, r.pop].join(','))).join('\n');
$('#copy-csv').addEventListener('click', e => copyText(e.currentTarget, csv));
$('#copy-prompt').addEventListener('click', e => copyText(e.currentTarget, $('#prompt').textContent));
$('#expand-prompt').addEventListener('click', e => {
  const b = e.currentTarget, full = $('#prompt').classList.toggle('full');
  b.textContent = full ? 'Thu gọn' : 'Xem toàn bộ'; b.setAttribute('aria-expanded', full);
  if (lenis) requestAnimationFrame(() => lenis.resize());
});

/* ---------- hero ---------- */
C.hero($('#hero-fig'));

/* ---------- 1. line ---------- */
{
  let rangeCb, demandCb;
  C.line($('#line-fig'), { range: cb => rangeCb = cb, demand: cb => demandCb = cb });
  seg('line-range', v => rangeCb(+v));
  const db = $('#line-demand');
  db.addEventListener('click', () => { const on = db.getAttribute('aria-pressed') !== 'true'; db.setAttribute('aria-pressed', on); demandCb(on); });
  $('#line-tbl').innerHTML = `<table><thead><tr><th>Năm</th><th>Sản lượng (TWh)</th><th>Nhu cầu (TWh)</th><th>Tăng so với năm trước</th></tr></thead><tbody>${VN.map((r, i) => `<tr><td>${r.year}</td><td>${nf(r.total, 2)}</td><td>${nf(r.demand, 2)}</td><td>${i ? sgn((r.total / VN[i - 1].total - 1) * 100) + '%' : '–'}</td></tr>`).join('')}</tbody></table>`;
  notes('line-notes', [
    ['×11,7', 'Sản lượng tăng từ 26,56 TWh (2000) lên 309,99 TWh (2025), bình quân khoảng 10,3% mỗi năm.'],
    ['+2,1%', 'Mức tăng năm 2025 là thấp nhất cả giai đoạn, sau đó là 2020 (+3,0%) và 2021 (+3,9%). Cao nhất là 2002 (+17,0%).'],
    ['4,64 TWh', 'Nhập khẩu ròng cao nhất năm 2010. Từ 2005, nhu cầu điện luôn cao hơn sản lượng trong nước; năm 2025 chênh 3,60 TWh.'],
  ]);
}

/* ---------- 2. area ---------- */
{
  let unitCb, togCb;
  C.area($('#area-fig'), { unit: cb => unitCb = cb, toggle: cb => togCb = cb });
  seg('area-unit', v => { unitCb(v); $('#area-sub').textContent = v === 'pct' ? 'Trục tung: % tổng sản lượng · Trục hoành: năm' : 'Trục tung: TWh · Trục hoành: năm'; });
  const lg = $('#area-legend');
  lg.innerHTML = SRC.map((s, i) => `<button class="chip" type="button" data-i="${i}" aria-pressed="true" style="--c:${s.c}"><i></i>${s.n}</button>`).join('');
  lg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    if (!on && lg.querySelectorAll('[aria-pressed=true]').length === 1) return; // keep at least one
    b.setAttribute('aria-pressed', on); togCb(+b.dataset.i, on);
  });
  notes('area-notes', [
    ['×47,7', 'Điện than tăng từ 3,13 TWh lên 149,24 TWh; tỷ trọng từ 11,8% (2000) lên 48,1% (2025).'],
    ['48,15 TWh', 'Điện khí đạt đỉnh năm 2015 rồi giảm còn 19,34 TWh năm 2025, tỷ trọng từ 29,7% xuống 6,2%.'],
    ['12,1%', 'Mặt trời và gió từ gần 0 lên 37,41 TWh năm 2025 (23,04 + 14,37 TWh), phần lớn tăng sau 2019.'],
  ]);
}

/* ---------- 3. donut ---------- */
{
  const lg = $('#donut-legend');
  let go;
  C.donut($('#donut-fig'), {
    bind: f => go = f,
    update: (yr, sh) => {
      $('#donut-title').textContent = `Tỷ trọng sản lượng điện theo nguồn, năm ${yr}`;
      $('#donut-out').textContent = yr;
      lg.innerHTML = SRC.map((s, i) => `<span class="chip static" style="--c:${s.c}"><i></i>${s.n} <b>${nf(sh[i])}%</b></span>`).join('');
    },
  });
  player($('#donut-play'), $('#donut-year'), v => go(v));
  notes('donut-notes', [
    ['54,8%', 'Năm 2000, thủy điện chiếm hơn một nửa sản lượng; than chỉ 11,8%.'],
    ['48,1%', 'Năm 2025, than là nguồn lớn nhất, thủy điện đứng thứ hai với 33,0%.'],
    ['6 nhóm', 'Đủ điều kiện vẽ donut: 6 nhóm, cộng lại 100%. Nhóm "Khác" (dầu, sinh khối) còn 0,5% năm 2025.'],
  ]);
}

/* ---------- 4. grouped columns ---------- */
{
  let upd;
  C.cols($('#cols-fig'), { bind: f => upd = f });
  const pickers = {};
  const ch = () => { const A = pickers.a.value, B = pickers.b.value; $('#cols-title').textContent = `Sản lượng theo nguồn: ${A} so với ${B}`; pickers.a.other(B); pickers.b.other(A); upd(A, B); };
  pickers.a = yearPicker($('#cols-a'), ch);
  pickers.b = yearPicker($('#cols-b'), ch);
  pickers.a.other(pickers.b.value); pickers.b.other(pickers.a.value);
  notes('cols-notes', [
    ['+92,77 TWh', 'Than tăng nhiều nhất giữa 2015 và 2025 (56,47 → 149,24 TWh).'],
    ['+46,23 TWh', 'Thủy điện tăng từ 56,12 lên 102,35 TWh, mức cao nhất của cả giai đoạn.'],
    ['−28,81 TWh', 'Khí là nguồn duy nhất giảm (48,15 → 19,34 TWh). Mặt trời tăng từ 0,01 lên 23,04 TWh.'],
  ]);
}

/* ---------- 5. ASEAN rank ---------- */
{
  let upd;
  C.rank($('#rank'), { bind: f => upd = f, titles: (t, s) => { $('#rank-title').textContent = t; $('#rank-sub').textContent = s; } });
  seg('rank-metric', v => upd({ metric: v }));
  player($('#rank-play'), $('#rank-year'), v => { $('#rank-out').textContent = v; upd({ yr: v }); });
  notes('rank-notes', [
    ['Hạng 2', 'Năm 2024, Việt Nam có sản lượng lớn thứ hai ASEAN (303,58 TWh), sau Indonesia (371,54 TWh).'],
    ['Hạng 5', 'Điện bình quân 3.006 kWh/người, sau Brunei, Singapore, Lào và Malaysia.'],
    ['42,3%', 'Tỷ trọng tái tạo đứng thứ ba, sau Lào (76,7%) và Myanmar (47,9%). Cường độ carbon 484 g/kWh, thấp thứ hai sau Lào (232).'],
  ]);
}

/* ---------- 6. scatter ---------- */
{
  let upd;
  C.scatter($('#sc-fig'), { bind: f => upd = f });
  player($('#sc-play'), $('#sc-year'), (v, smooth) => { $('#sc-out').textContent = v; $('#sc-title').textContent = `Điện bình quân và cường độ carbon, ASEAN ${v}`; upd(v, smooth); });
  notes('sc-notes', [
    ['×8,7', 'Điện bình quân của Việt Nam tăng từ 344 kWh/người (2000) lên 3.006 kWh/người (2024).'],
    ['+50%', 'Cùng giai đoạn, cường độ carbon tăng từ 322 lên 484 gCO₂/kWh, nên điểm của Việt Nam đi lên và sang phải.'],
    ['232 g', 'Lào có cường độ carbon thấp nhất ASEAN năm 2024, cùng tỷ trọng tái tạo 76,7%. Brunei cao nhất với 892 g.'],
  ]);
}

/* ---------- 7. heatmap ---------- */
C.heat($('#heat-fig'), $('#heat-scale'));
notes('heat-notes', [
  ['54,8%', 'Ô đậm nhất là thủy điện năm 2000. Thủy điện xuống thấp nhất 27,9% năm 2019 và đạt 33,0% năm 2025.'],
  ['3 năm', 'Than vượt 50% sản lượng vào các năm 2019 (50,7%), 2020 (50,2%) và 2024 (50,3%).'],
  ['10,3%', 'Mặt trời đạt tỷ trọng cao nhất năm 2021, sau đó giảm dần còn 7,4% năm 2025 do sản lượng đi ngang quanh 25–26 TWh rồi giảm còn 23,04 TWh.'],
]);

/* ---------- 8. carbon multi-line ---------- */
{
  const lg = $('#ci-legend');
  C.ci($('#ci-fig'), {
    legend: (series, cb) => {
      lg.innerHTML = series.map((s, i) => `<button class="chip" type="button" data-i="${i}" aria-pressed="true" style="--c:${s.c}"><i></i>${s.n}</button>`).join('');
      lg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); cb(+b.dataset.i, on); });
    },
  });
  notes('ci-notes', [
    ['461 g', 'Năm 2025, cường độ carbon của Việt Nam là 460,7 g/kWh, gần mức thế giới (458,3) và thấp hơn ASEAN (565,0).'],
    ['26/26', 'Việt Nam thấp hơn mức ASEAN ở mọi năm từ 2000 đến 2025.'],
    ['−13%', 'Thế giới giảm đều từ 527,3 (2000) xuống 458,3 g/kWh (2025); Việt Nam dao động, đỉnh 553,9 g năm 2019.'],
  ]);
}
}
