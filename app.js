(() => {
'use strict';

/* ================= Data ================= */
const KEY = 'magnol.calls.v1';
const LEADS = window.SEED_LEADS || [];
const byId = Object.fromEntries(LEADS.map(l => [l.id, l]));
const PHONE_ICON = '<path d="M20 15.5c-1.2 0-2.4-.2-3.6-.6a1 1 0 0 0-1 .2l-2.2 2.2a15 15 0 0 1-6.6-6.6l2.2-2.2a1 1 0 0 0 .3-1A11 11 0 0 1 8.5 4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-3.5a1 1 0 0 0-1-1z"/>';

const OUTCOMES = [
  { id: 'booked',    label: 'Booked meeting', color: 'var(--green)',  picked: true,  final: true,
    icon: '<path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>' },
  { id: 'callback',  label: 'Call back',      color: 'var(--blue)',   picked: true,  final: false,
    icon: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4 3.5 2.1-.8 1.3L11 13V7h2z"/>' },
  { id: 'declined',  label: 'Declined',       color: 'var(--red)',    picked: true,  final: true,
    icon: '<path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/>' },
  { id: 'no_answer', label: 'No answer',      color: 'var(--gray)',   picked: false, final: false, icon: PHONE_ICON },
  { id: 'voicemail', label: 'Voicemail',      color: 'var(--yellow)', picked: false, final: false,
    icon: '<path d="M18.5 6a5.5 5.5 0 0 0-4.4 8.8H9.9A5.5 5.5 0 1 0 5.5 17h13a5.5 5.5 0 0 0 0-11zM5.5 15a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zm13 0a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>' },
  { id: 'wrong',     label: 'Wrong number',   color: 'var(--purple)', picked: false, final: true,
    icon: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4 12a8 8 0 0 1 12.9-6.3L5.7 16.9A8 8 0 0 1 4 12zm8 8a8 8 0 0 1-4.9-1.7L18.3 7.1A8 8 0 0 1 12 20z"/>' },
];
const OC = Object.fromEntries(OUTCOMES.map(o => [o.id, o]));
const PALETTE = ['#ff4f1f', '#ffcc33', '#f4f4f5', '#3ddc84', '#7aa2ff', '#b79cff', '#ff8a3d', '#5ee0d0'];

let state = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.calls)) return { info: {}, cursorLead: null, ...s };
  } catch {}
  return { calls: [], info: {}, cursorLead: null };
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

const info = id => (state.info[id] ||= {});
const realCalls = () => state.calls.filter(c => !c.sample);
const callsFor = id => realCalls().filter(c => c.leadId === id).sort((a, b) => b.at - a.at);
const isFinished = id => !!state.info[id]?.dnc || callsFor(id).some(c => OC[c.outcome]?.final);
const isPicked = c => OC[c.outcome]?.picked;

/* ================= Helpers ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const fmtDur = s => { s = Math.round(s || 0); if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m`; const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; };
const fmtDay = t => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(t);
const fmtTime = t => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(t);
const hourLbl = h => h === 12 ? '12p' : h > 12 ? (h - 12) + 'p' : h + 'a';
const trade = t => (t || '').replace(/-/g, ' ');
const title = t => trade(t).replace(/\b\w/g, c => c.toUpperCase());
const telHref = p => 'tel:+1' + String(p || '').replace(/\D/g, '');
const mapsHref = l => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${l.name} ${l.area} TX`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const EASE = 'cubic-bezier(.22,1,.36,1)';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// resolve when an animation ends, or after a timeout if the tab is in the background and animations are paused
const settle = (anim, ms) => Promise.race([anim.finished.catch(() => {}), new Promise(r => setTimeout(r, ms + 80))]);

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function selectSeg(container, btn) {
  container.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b === btn ? 'true' : 'false'));
}
function countUp(el, to, fmt = v => Math.round(v), dur = 900) {
  if (!el) return;
  if (reduced) { el.textContent = fmt(to); return; }
  const from = +(el.dataset.v || 0); el.dataset.v = to;
  const t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function ticks(el, value, n = 26) {
  const on = Math.round(value / 100 * n);
  el.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}" style="animation-delay:${i * 18}ms"></i>`).join('');
}

/* ================= Tabs & menu ================= */
function moveInk() {
  const b = $('#tabs [aria-selected="true"]'), ink = $('.tab-ink');
  if (!b) return;
  ink.style.width = b.offsetWidth + 'px';
  ink.style.transform = `translateX(${b.offsetLeft}px)`;
}
function showView(v) {
  $$('.view').forEach(el => el.classList.toggle('active', el.id === 'view-' + v));
  selectSeg($('#tabs'), $(`#tabs [data-view="${v}"]`));
  moveInk();
  if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
  window.scrollTo(0, 0);
  if (v === 'dashboard') renderDashboard(); else { buildQueue(true); renderStage(); animateIn(); }
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showView(b.dataset.view); });
document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) showView(g.dataset.goto); });
window.addEventListener('resize', moveInk);
document.fonts?.ready.then(moveInk);

const menu = $('#menu');
$('#menuBtn').addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; });
document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.hidden = true; });
menu.addEventListener('click', e => {
  const act = e.target.dataset.act; if (!act) return; menu.hidden = true;
  if (act === 'export-calls') exportCalls();
  if (act === 'export-leads') exportLeads();
  if (act === 'backup') download(`magnol-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 1), 'application/json');
  if (act === 'restore') $('#restoreFile').click();
  if (act === 'reset' && confirm('Erase every logged call, owner name and note? This cannot be undone. Download a backup first if you might need it.')) {
    state = { calls: [], info: {}, cursorLead: null }; save(); refresh(); toast('All call data erased');
  }
});
$('#restoreFile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const s = JSON.parse(await f.text());
    if (!Array.isArray(s.calls)) throw 0;
    state = { info: {}, cursorLead: null, ...s }; save(); refresh(); toast(`Restored ${s.calls.length} calls`);
  } catch { toast('That file is not a valid backup'); }
  e.target.value = '';
});

function download(name, text, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csv = rows => rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(',')).join('\n');
function exportCalls() {
  const rows = [['Date', 'Time', 'Business', 'Phone', 'Service', 'Area', 'Priority', 'Owner', 'Outcome', 'Picked up', 'Duration (s)', 'Notes']];
  realCalls().sort((a, b) => a.at - b.at).forEach(c => {
    const l = byId[c.leadId] || {}; const d = new Date(c.at);
    rows.push([d.toLocaleDateString(), d.toLocaleTimeString(), l.name, l.phone, l.trade, l.area, l.priority, info(c.leadId).owner, OC[c.outcome]?.label, isPicked(c) ? 'Yes' : 'No', c.dur, c.notes]);
  });
  download('magnol-call-log.csv', csv(rows));
}
function exportLeads() {
  const rows = [['Priority', 'Business', 'Service', 'Area', 'Rating', 'Reviews', 'Phone', 'Owner', 'Times called', 'Last outcome', 'Last call', 'OK to text', 'Notes']];
  LEADS.forEach(l => {
    const cs = callsFor(l.id); const i = info(l.id);
    rows.push([l.priority, l.name, l.trade, l.area, l.rating, l.reviews, l.phone, i.owner, cs.length, cs[0] ? OC[cs[0].outcome].label : 'Not called', cs[0] ? new Date(cs[0].at).toLocaleString() : '', i.okText ? 'Yes' : '', cs.map(c => c.notes).filter(Boolean).join(' | ')]);
  });
  download('magnol-leads-status.csv', csv(rows));
}

/* ================= Dashboard ================= */
let range = 'all';
$('#range').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  range = b.dataset.range; selectSeg($('#range'), b); renderDashboard();
});
$('#logSearch').addEventListener('input', renderLog);
$('#loadSample').addEventListener('click', () => { makeSample(); renderDashboard(); });
$('#clearSample').addEventListener('click', () => { state.calls = state.calls.filter(c => !c.sample); save(); renderDashboard(); toast('Sample data removed'); });
$('#stripNext').addEventListener('click', () => { const s = $('#strip'); s.scrollLeft = s.scrollLeft + s.clientWidth * .7 >= s.scrollWidth - s.clientWidth ? (s.scrollLeft >= s.scrollWidth - s.clientWidth - 4 ? 0 : s.scrollWidth) : s.scrollLeft + s.clientWidth * .7; });

function rangeStart() {
  if (range === 'all') {
    const min = Math.min(...state.calls.map(c => c.at), Date.now());
    const d = new Date(min); d.setHours(0, 0, 0, 0); return d.getTime();
  }
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (+range - 1)); return d.getTime();
}
const callsInRange = () => { const s = rangeStart(); return state.calls.filter(c => c.at >= s); };

function renderDashboard() {
  const hasAny = state.calls.length > 0;
  $('#dashEmpty').hidden = hasAny;
  $('#dashBody').hidden = !hasAny;
  $('#sampleBanner').hidden = !state.calls.some(c => c.sample);
  // restart entrance animations
  $$('#dashBody > .panel').forEach(p => { p.style.animation = 'none'; p.offsetWidth; p.style.animation = ''; });
  if (!hasAny) { $('#dashSub').textContent = `${LEADS.length} leads ready to call.`; return; }

  const calls = callsInRange();
  const picked = calls.filter(isPicked);
  const booked = calls.filter(c => c.outcome === 'booked');
  const talk = picked.reduce((s, c) => s + (c.dur || 0), 0);
  const finishedN = LEADS.filter(l => state.calls.some(c => c.leadId === l.id && OC[c.outcome]?.final)).length;
  const pickRate = pct(picked.length, calls.length), closeRate = pct(booked.length, picked.length);

  $('#dashSub').textContent = calls.length
    ? `${booked.length} meeting${booked.length === 1 ? '' : 's'} booked from ${calls.length} dials${range === 'all' ? '' : ' in this period'}.`
    : 'No calls in this period.';

  countUp($('#kBooked'), booked.length);
  $('#kBookedRate').textContent = `↗ ${pct(booked.length, calls.length)}% of dials`;
  countUp($('#kDials'), calls.length);
  countUp($('#kDials2'), calls.length);
  countUp($('#kPickup'), pickRate, v => Math.round(v) + '%');
  countUp($('#kClose'), closeRate, v => Math.round(v) + '%');
  countUp($('#kTalk'), picked.length ? talk / picked.length : 0, fmtDur);
  $('#kLeft').textContent = `${LEADS.length - finishedN} leads left`;
  ticks($('#healthTicks'), pickRate); countUp($('#healthVal'), pickRate);

  renderTrend(calls);
  renderStrip(calls);
  renderAlloc(calls);
  renderGauge(closeRate, picked.length);
  renderInsights(calls);
  renderDonut(calls);
  renderHours(calls);
  renderAreas(calls);
  renderLog();
}

/* --- trend (orange hero) --- */
function buckets(calls) {
  const start = rangeStart();
  const days = Math.max(1, Math.round((new Date().setHours(0, 0, 0, 0) - start) / 864e5) + 1);
  if (days === 1) {
    const hs = []; for (let h = 7; h <= 20; h++) hs.push(h);
    return { labels: hs.map(hourLbl), key: c => hs.indexOf(new Date(c.at).getHours()), n: hs.length, full: hs.map(h => `${hourLbl(h)}`) };
  }
  const step = days > 45 ? 7 : 1;
  const n = Math.ceil(days / step);
  const labels = Array.from({ length: n }, (_, i) => fmtDay(start + i * step * 864e5));
  return { labels, n, full: labels.map(l => step > 1 ? `Week of ${l}` : l), key: c => Math.min(n - 1, Math.floor((c.at - start) / 864e5 / step)) };
}
function smooth(pts) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  // keep control points between their segment's endpoints so the curve never overshoots (no dips below zero)
  const cl = (v, a, b) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), v));
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, cl(p1[1] + (p2[1] - p0[1]) / 6, p1[1], p2[1])];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, cl(p2[1] - (p3[1] - p1[1]) / 6, p1[1], p2[1])];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}
function renderTrend(calls) {
  const box = $('#trend');
  const B = buckets(calls);
  const dials = Array(B.n).fill(0), pick = Array(B.n).fill(0), book = Array(B.n).fill(0);
  calls.forEach(c => { const k = B.key(c); if (k < 0 || k >= B.n) return; dials[k]++; if (isPicked(c)) pick[k]++; if (c.outcome === 'booked') book[k]++; });
  const W = box.clientWidth || 600, H = box.clientHeight || 230, pl = 30, pr = 8, pt = 12, pb = 26;
  const max = Math.max(4, ...dials); const niceMax = Math.ceil(max / 4) * 4;
  const x = i => pl + (B.n === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (B.n - 1));
  const y = v => pt + (1 - v / niceMax) * (H - pt - pb);
  const P = dials.map((v, i) => [x(i), y(v)]), Q = pick.map((v, i) => [x(i), y(v)]);
  const line = smooth(P), line2 = smooth(Q);
  const area = `${line} L${x(B.n - 1)},${H - pb} L${x(0)},${H - pb} Z`;
  const every = Math.ceil(B.n / 8);
  box.innerHTML = `
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs>
      <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <pattern id="hp" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/></pattern>
      <clipPath id="reveal"><rect x="0" y="0" width="0" height="${H}"><animate attributeName="width" from="0" to="${W}" dur="${reduced ? .01 : 1.2}s" fill="freeze" calcMode="spline" keySplines=".22 1 .36 1" keyTimes="0;1"/></rect></clipPath>
    </defs>
    ${[0, .5, 1].map(f => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(niceMax * f)}" y2="${y(niceMax * f)}"/><text class="axis" x="0" y="${y(niceMax * f) + 4}">${Math.round(niceMax * f)}</text>`).join('')}
    ${B.labels.map((l, i) => i % every === 0 || i === B.n - 1 ? `<text class="axis" x="${x(i)}" y="${H - 6}" text-anchor="middle">${l}</text>` : '').join('')}
    <g clip-path="url(#reveal)">
      <path d="${area}" fill="url(#ag)"/>
      <path d="${area}" fill="url(#hp)" opacity=".6"/>
      <path d="${line2}" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.6" stroke-dasharray="4 4"/>
      <path d="${line}" fill="none" stroke="#fff3c4" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    </g>
    <g class="hover" opacity="0">
      <rect class="band" y="${pt}" height="${H - pt - pb}" width="22" fill="rgba(255,255,255,.14)" rx="6"/>
      <circle class="dot" r="5" fill="#fff" stroke="#ff4f1f" stroke-width="2.5"/>
    </g>
  </svg>
  <div class="tip"></div>`;
  const svg = box.querySelector('svg'), g = svg.querySelector('.hover'), tip = box.querySelector('.tip');
  svg.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(); const mx = (e.clientX - r.left) / r.width * W;
    const i = Math.max(0, Math.min(B.n - 1, Math.round((mx - pl) / ((W - pl - pr) / Math.max(1, B.n - 1)))));
    g.setAttribute('opacity', 1);
    g.querySelector('.band').setAttribute('x', x(i) - 11);
    const dot = g.querySelector('.dot'); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(dials[i]));
    tip.innerHTML = `<div class="r"><span>${B.full[i]}</span><b>${dials[i]} dials</b></div><div class="pillv">${pct(pick[i], dials[i])}% picked up</div><div class="r"><span>Booked</span><b>${book[i]}</b></div>`;
    const px = x(i) / W * r.width;
    tip.style.left = Math.min(r.width - 160, Math.max(0, px + 14)) + 'px'; tip.style.top = '10px';
    tip.classList.add('show');
  });
  svg.addEventListener('pointerleave', () => { g.setAttribute('opacity', 0); tip.classList.remove('show'); });
}

/* --- services strip --- */
function groupBy(calls, fn) {
  const g = {}; calls.forEach(c => { const k = fn(c) || 'Unknown'; (g[k] ||= []).push(c); });
  return Object.entries(g).map(([k, cs]) => ({ k, cs, n: cs.length, p: cs.filter(isPicked).length, b: cs.filter(c => c.outcome === 'booked').length }));
}
function renderStrip(calls) {
  const avg = calls.length ? calls.filter(isPicked).length / calls.length : 0;
  const B = buckets(calls);
  const rows = groupBy(calls, c => byId[c.leadId]?.trade).sort((a, b) => b.b - a.b || b.p / b.n - a.p / a.n);
  $('#strip').innerHTML = rows.map((r, i) => {
    const rate = r.p / r.n, diff = Math.round((rate - avg) * 100), pos = diff >= 0;
    const series = Array(B.n).fill(0); r.cs.forEach(c => { const k = B.key(c); if (k >= 0 && k < B.n) series[k]++; });
    const mx = Math.max(1, ...series);
    const pts = series.map((v, j) => [B.n === 1 ? 32 : j * 64 / (B.n - 1), 24 - v / mx * 20]);
    const col = pos ? 'var(--green)' : 'var(--red)';
    const last = pts[pts.length - 1];
    return `<div class="svc" style="animation-delay:${i * 50}ms">
      <span class="avatar" style="background:${PALETTE[i % PALETTE.length]}">${esc(trade(r.k).split(' ').map(w => w[0]).join('').slice(0, 2))}</span>
      <div><div class="nm">${esc(trade(r.k))}</div><div class="vv">${Math.round(rate * 100)}% <span class="ch ${pos ? 'pos' : 'neg'}">${pos ? '+' : ''}${diff}</span> <span class="muted small">· ${r.b} booked</span></div></div>
      <svg class="spk" viewBox="0 0 64 28"><path d="${smooth(pts)}" fill="none" stroke="${col}" stroke-width="1.6"/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="${col}"/><circle cx="${last[0]}" cy="${last[1]}" r="6" fill="${col}" opacity=".25"/></svg>
    </div>`;
  }).join('') || '<span class="muted">No calls in this period.</span>';
}

/* --- allocation bars --- */
function renderAlloc(calls) {
  const rows = groupBy(calls, c => byId[c.leadId]?.trade).sort((a, b) => b.n - a.n).slice(0, 5);
  const el = $('#alloc');
  el.innerHTML = rows.map((r, i) => {
    const col = PALETTE[i % PALETTE.length];
    return `<div class="col"><div class="trk"><div class="fill ${i === 0 ? 'light-text' : 'dark-text'}" data-h="${pct(r.p, r.n)}" style="background:${col}"><span>${pct(r.p, r.n)}%</span></div></div><div class="nm" title="${esc(trade(r.k))}">${esc(trade(r.k))}</div></div>`;
  }).join('') || '<span class="muted">No calls in this period.</span>';
  requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.fill').forEach((f, i) => {
    f.style.transitionDelay = i * 80 + 'ms'; f.style.height = Math.max(14, +f.dataset.h) + '%';
  })));
}

/* --- gauge --- */
function renderGauge(rate, convs) {
  const cx = 120, cy = 128, r = 96;
  const pt = a => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [sx, sy] = pt(Math.PI), [ex, ey] = pt(2 * Math.PI);
  const arcLen = Math.PI * r;
  $('#gauge').innerHTML = `
    <defs><pattern id="gh" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(255,255,255,.12)" stroke-width="1.5"/></pattern></defs>
    <path d="M${sx},${sy} A${r},${r} 0 0 1 ${ex},${ey}" fill="none" stroke="#202023" stroke-width="30" stroke-linecap="round"/>
    <path d="M${sx},${sy} A${r},${r} 0 0 1 ${ex},${ey}" fill="none" stroke="url(#gh)" stroke-width="30" stroke-linecap="round"/>
    <path class="gfill" d="M${sx},${sy} A${r},${r} 0 0 1 ${ex},${ey}" fill="none" stroke="var(--green)" stroke-width="30" stroke-linecap="round" stroke-dasharray="${arcLen}" stroke-dashoffset="${arcLen}"/>
    <g class="gknob"><circle r="13" fill="#0b0b0c" stroke="var(--green)" stroke-width="3"/><circle r="6" fill="#fff"/></g>`;
  const fill = $('#gauge .gfill'), knob = $('#gauge .gknob');
  const t0 = performance.now(), dur = reduced ? 1 : 1300;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4), v = rate / 100 * e;
    fill.setAttribute('stroke-dashoffset', arcLen * (1 - v));
    const a = Math.PI + Math.PI * v, [kx, ky] = pt(a);
    knob.setAttribute('transform', `translate(${kx},${ky})`);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  countUp($('#gaugeVal'), rate);
  $('#gaugeFoot').textContent = convs ? `Booked from ${convs} conversation${convs === 1 ? '' : 's'}` : 'No conversations yet';
}

/* --- insights --- */
function renderInsights(calls) {
  const out = [];
  const svc = groupBy(calls, c => byId[c.leadId]?.trade).filter(r => r.n >= 5).sort((a, b) => b.p / b.n - a.p / a.n);
  if (svc.length >= 2) {
    const top = svc[0], low = svc[svc.length - 1];
    out.push(`<b>${esc(title(top.k))}</b> picks up most often: <b>${pct(top.p, top.n)}%</b> of ${top.n} dials.`);
    out.push(`<b>${esc(title(low.k))}</b> is weakest at <b>${pct(low.p, low.n)}%</b>. Call it last or skip it.`);
  }
  const hrs = []; for (let h = 7; h <= 20; h++) { const cs = calls.filter(c => new Date(c.at).getHours() === h); if (cs.length >= 3) hrs.push({ h, r: cs.filter(isPicked).length / cs.length }); }
  if (hrs.length >= 2) {
    hrs.sort((a, b) => b.r - a.r);
    out.push(`Calls around <b>${hourLbl(hrs[0].h)}</b> connect best (<b>${Math.round(hrs[0].r * 100)}%</b>); <b>${hourLbl(hrs[hrs.length - 1].h)}</b> is the worst slot.`);
  }
  const vm = calls.filter(c => c.outcome === 'voicemail').length;
  if (calls.length >= 10 && vm / calls.length > .25) out.push(`<b>${pct(vm, calls.length)}%</b> of dials go to voicemail. Keep messages under 20 seconds and leave two at most.`);
  const objs = {}; calls.forEach(c => (c.objections || []).forEach(k => (objs[k] = (objs[k] || 0) + 1)));
  const topObj = Object.entries(objs).sort((a, b) => b[1] - a[1])[0];
  if (topObj && OBJ[topObj[0]]) out.unshift(`Most common pushback: <b>“${esc(OBJ[topObj[0]].say.replace(/\.$/, ''))}”</b> (${topObj[1]}×). Have the answer ready.`);
  const staged = calls.filter(c => c.step);
  if (staged.length >= 3) out.push(`<b>${pct(staged.filter(c => c.step >= 6).length, staged.length)}%</b> of logged conversations reached the demo offer (step 6).`);
  if (!out.length) out.push('Log a few more calls and patterns will show up here.');
  $('#insights').innerHTML = out.slice(0, 4).map(t => `<li>${t}</li>`).join('');
}

/* --- donut --- */
function renderDonut(calls) {
  const total = calls.length;
  const counts = OUTCOMES.map(o => ({ o, n: calls.filter(c => c.outcome === o.id).length }));
  const R = 78, C = 2 * Math.PI * R, GAP = total > 1 ? 7 : 0;
  let off = 0, arcs = '', i = 0;
  counts.forEach(({ o, n }) => {
    if (!n) return;
    const len = Math.max(0.1, n / total * C - GAP);
    arcs += `<circle class="arc" data-o="${o.id}" r="${R}" cx="100" cy="100" fill="none" stroke="${o.color}" stroke-width="18" stroke-linecap="round"
      stroke-dasharray="0 ${C}" data-len="${len}" stroke-dashoffset="${-off - GAP / 2}" transform="rotate(-90 100 100)" style="transition: stroke-dasharray .9s ${EASE} ${i * 90}ms, opacity .25s, stroke-width .3s"><title>${o.label}: ${n}</title></circle>`;
    off += n / total * C; i++;
  });
  const picked = calls.filter(isPicked).length;
  const svg = $('#donut');
  svg.innerHTML = `<circle r="${R}" cx="100" cy="100" fill="none" stroke="#1f1f22" stroke-width="18"/>${arcs}
    <text x="100" y="102" text-anchor="middle" class="cv" id="donutV">0%</text>
    <text x="100" y="124" text-anchor="middle" class="cl">picked up</text>`;
  requestAnimationFrame(() => requestAnimationFrame(() => svg.querySelectorAll('.arc').forEach(a => a.setAttribute('stroke-dasharray', `${a.dataset.len} ${C}`))));
  countUp($('#donutV'), pct(picked, total), v => Math.round(v) + '%');
  $('#legend').innerHTML = counts.map(({ o, n }) =>
    `<li data-o="${o.id}"><span class="dot" style="background:${o.color}"></span><span>${o.label}</span><span class="n">${n}</span></li>`).join('');
  $$('#legend li').forEach(li => {
    li.onmouseenter = () => { svg.classList.add('focus'); svg.querySelectorAll(`.arc[data-o="${li.dataset.o}"]`).forEach(a => a.classList.add('hl')); };
    li.onmouseleave = () => { svg.classList.remove('focus'); svg.querySelectorAll('.arc').forEach(a => a.classList.remove('hl')); };
  });
}

/* --- hours --- */
function renderHours(calls) {
  const stats = []; for (let h = 7; h <= 20; h++) {
    const cs = calls.filter(c => new Date(c.at).getHours() === h);
    stats.push({ h, n: cs.length, p: cs.filter(isPicked).length });
  }
  const eligible = stats.filter(s => s.n >= 3);
  const best = eligible.length ? eligible.reduce((a, b) => (b.p / b.n > a.p / a.n ? b : a)) : null;
  const el = $('#hours');
  el.innerHTML = stats.map(s => {
    const r = s.n ? s.p / s.n : 0;
    return `<div class="hour" title="${hourLbl(s.h)}: ${s.p} of ${s.n} picked up">
      <div class="bt"><div class="bf ${best && s.h === best.h ? 'best' : ''}" data-h="${s.n ? Math.max(8, r * 100) : 0}">${s.n ? `<span class="tag">${Math.round(r * 100)}%</span>` : ''}</div></div>
      <span class="lbl">${hourLbl(s.h)}</span></div>`;
  }).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.bf').forEach((b, i) => {
    b.style.transitionDelay = i * 35 + 'ms'; b.style.height = b.dataset.h + '%';
  })));
}

/* --- areas --- */
function renderAreas(calls) {
  const rows = groupBy(calls, c => byId[c.leadId]?.area).sort((a, b) => b.b - a.b || b.p / b.n - a.p / a.n);
  $('#byArea').innerHTML = rows.map((r, i) => {
    const rate = pct(r.p, r.n);
    const c = rate >= 45 ? 'var(--green)' : rate >= 30 ? 'var(--yellow)' : 'var(--red)';
    return `<li style="animation-delay:${i * 40}ms"><span>${esc(r.k)}<span class="sub2">${r.n} dials</span></span><span class="pill" style="--c:${c}"><i></i>${rate}%</span><span class="bk" title="Booked">${r.b}</span></li>`;
  }).join('') || '<li class="muted">No calls in this period.</li>';
}

/* --- log --- */
function renderLog() {
  const q = $('#logSearch').value.trim().toLowerCase();
  const rows = callsInRange().slice().sort((a, b) => b.at - a.at).filter(c => {
    if (!q) return true; const l = byId[c.leadId] || {};
    return [l.name, l.trade, l.area, OC[c.outcome]?.label, c.notes, info(c.leadId).owner].join(' ').toLowerCase().includes(q);
  });
  $('#log').innerHTML = `<thead><tr><th>When</th><th>Business</th><th>Service</th><th>Area</th><th>Outcome</th><th class="r">Duration</th><th>Notes</th><th></th></tr></thead><tbody>` +
    (rows.length ? rows.slice(0, 300).map(c => {
      const l = byId[c.leadId] || {}; const o = OC[c.outcome];
      return `<tr><td class="when">${fmtDay(c.at)}<small>${fmtTime(c.at)}</small></td><td class="biz" title="${esc(l.name)}">${esc(l.name)}</td><td class="cap">${esc(trade(l.trade))}</td><td class="cap">${esc(l.area)}</td>
        <td><span class="pill" style="--c:${o?.color}"><i></i>${o?.label || c.outcome}</span></td><td class="r">${isPicked(c) ? fmtDur(c.dur) : '<span class="muted">–</span>'}</td>
        <td class="muted">${esc(c.notes || '')}</td><td class="r"><button class="del" data-del="${c.id}">Delete</button></td></tr>`;
    }).join('') : `<tr><td colspan="8" class="muted">No matching calls.</td></tr>`) + '</tbody>';
}
$('#log').addEventListener('click', e => {
  const id = e.target.dataset.del; if (!id) return;
  state.calls = state.calls.filter(c => c.id !== id); save(); renderDashboard(); toast('Call deleted');
});

function makeSample() {
  // Fake calls with realistic variation so the charts have shape. Flagged sample:true and never shown on lead cards.
  const tradeBias = { 'tree-service': .55, landscaping: .5, fencing: .5, handyman: .45, cleaning: .4, lawn: .35, 'pressure-washing': .3, detailing: .2 };
  const hourBias = h => (h <= 8 || h === 12 || h >= 17) ? .15 : -.12;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const now = Date.now();
  for (let i = 0; i < 160; i++) {
    const l = LEADS[Math.floor(rnd() * LEADS.length)];
    const d = new Date(now - Math.floor(rnd() * 21) * 864e5);
    const h = 7 + Math.floor(rnd() * 13); d.setHours(h, Math.floor(rnd() * 60));
    if (d.getTime() > now) d.setDate(d.getDate() - 1);
    const pPick = Math.min(.9, Math.max(.05, (tradeBias[l.trade] ?? .35) + hourBias(h)));
    let outcome, dur = 0;
    if (rnd() < pPick) {
      const r = rnd();
      outcome = r < .22 ? 'booked' : r < .5 ? 'callback' : 'declined';
      dur = outcome === 'booked' ? 240 + rnd() * 360 : outcome === 'callback' ? 60 + rnd() * 150 : 20 + rnd() * 70;
    } else {
      const r = rnd(); outcome = r < .5 ? 'no_answer' : r < .93 ? 'voicemail' : 'wrong';
      dur = outcome === 'voicemail' ? 25 + rnd() * 20 : 15 + rnd() * 15;
    }
    const picked = OC[outcome].picked, objKeys = ['wom', 'facebook', 'price', 'price', 'diy', 'info', 'busy', 'notint'];
    const step = picked ? (outcome === 'booked' ? 6 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 5)) : null;
    const objections = picked && rnd() < .7 ? [objKeys[Math.floor(rnd() * objKeys.length)]] : [];
    state.calls.push({ id: uid(), leadId: l.id, at: d.getTime(), dur: Math.round(dur), outcome, notes: '', step, objections, interest: picked ? 1 + Math.floor(rnd() * 5) : null, sample: true });
  }
  save(); toast('Loaded 160 sample calls');
}

/* ================= Call flow ================= */
const tradeSel = $('#tradeFilter');
tradeSel.innerHTML = '<option value="all">All services</option>' +
  [...new Set(LEADS.map(l => l.trade))].sort().map(t => `<option value="${t}">${trade(t)}</option>`).join('');

const prefs = JSON.parse(localStorage.getItem(KEY + '.prefs') || '{}');
let prio = prefs.prio || 'A';
tradeSel.value = prefs.trade || 'all';
$('#hideDone').checked = prefs.hideDone ?? true;
selectSeg($('#prioFilter'), $(`#prioFilter [data-p="${prio}"]`));
const savePrefs = () => localStorage.setItem(KEY + '.prefs', JSON.stringify({ ...prefs, prio, trade: tradeSel.value, hideDone: $('#hideDone').checked }));
const refilter = () => { savePrefs(); buildQueue(); renderStage(); animateIn(); if (fsOpen) { renderFS(); animateFS(1); } };

$('#prioFilter').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || session.phase !== 'idle') return;
  prio = b.dataset.p; selectSeg($('#prioFilter'), b); refilter();
});
tradeSel.addEventListener('change', refilter);
$('#hideDone').addEventListener('change', refilter);
$('#upBtn').addEventListener('click', () => advance(-1));
$('#downBtn').addEventListener('click', () => advance(1));

let queue = [], cursor = 0, busy = false, fsOpen = false;
const session = { phase: 'idle', start: 0, dur: 0, timer: null, notes: '', step: 0, maxStep: -1, objections: new Set(), d: null };

function buildQueue(keepPosition) {
  if (session.phase !== 'idle') return;
  const hide = $('#hideDone').checked;
  queue = LEADS.filter(l => (prio === 'all' || l.priority === prio) && (tradeSel.value === 'all' || l.trade === tradeSel.value) && (!hide || !isFinished(l.id)))
    .map(l => l.id);
  const i = keepPosition && state.cursorLead ? queue.indexOf(state.cursorLead) : -1;
  cursor = i >= 0 ? i : 0;
  resetSession();
}
function resetSession() {
  clearInterval(session.timer);
  Object.assign(session, { phase: 'idle', start: 0, dur: 0, timer: null, notes: '', step: 0, maxStep: -1, objections: new Set(), d: null });
}

/* ---------- Playbook content (from Magnol Call Script & Sales Playbook) ---------- */
const me = () => prefs.me || 'your name';
const myPhone = () => prefs.myPhone || '(832) 880-5893';
function webLine(l) {
  return l.web === 'No website' ? `but I couldn't find a website for you`
    : `but the only thing I found was ${({ 'Facebook page only': 'a Facebook page', 'Instagram only': 'an Instagram page' })[l.web] || 'a ' + l.web.replace(/^Free /, 'free ')}`;
}
const fill = (v, ph) => v ? `<mark>${esc(v)}</mark>` : `<mark class="ph">${ph}</mark>`;
function ctx(l) {
  const i = info(l.id);
  return { biz: `<mark>${esc(l.name)}</mark>`, owner: fill(i.owner, '[their name]'), me: fill(prefs.me, '[your name]'),
    reviews: `<mark>${l.reviews}</mark>`, web: esc(webLine(l)), amount: fill(i.amount, 'a couple grand'), demo: l.demo, detail: i.detail };
}
const STEPS = [
  { t: 'Opener', lines: c => [['you', `Hi, is this the owner of ${c.biz}?`], ['them', 'Yeah, this is …'],
      ['you', `Hey ${c.owner}, it's ${c.me} with Magnol Consulting here in Houston. Quick question: I was looking up ${c.biz} on Google, saw you've got ${c.reviews} reviews, ${c.web}. Is that on purpose, or something you just haven't gotten to?`]],
    tip: c => `Then stop and let them answer.${c.detail ? ` Work in your detail: <b>${esc(c.detail)}</b>.` : ''}`, capture: 'owner' },
  { t: 'Where work comes from', lines: () => [['you', 'Got it. So where\'s most of your work coming from right now: referrals, Google, Facebook?']],
    tip: () => 'Most say "word of mouth" or "Google."', capture: 'source' },
  { t: 'When people look them up', lines: () => [['you', 'So when somebody gets your name from a friend, what do they do with it? Just call?'], ['you', 'Do you ever get people who say they looked you up first?']],
    tip: () => 'Now they\'re picturing a customer searching for them and finding only a Maps listing.' },
  { t: 'What one job is worth', lines: () => [['you', 'What does a typical job run, ballpark?']],
    tip: () => 'Let them say the number themselves (for example, "two to five grand").', capture: 'amount' },
  { t: 'Let them do the math', lines: c => [['you', `So if a website brought in even one extra job a year, that'd be, what, ${c.amount}?`]],
    tip: () => 'When they say "yeah, I guess," they\'ve sold themselves. Stop talking.' },
  { t: 'Say it back, offer the demo', lines: c => [['you', `So it sounds like the work's good, but people looking you up don't have much to go on. I actually put together a quick sample of what a site for ${c.biz} could look like. Can I text it to you?`]],
    tip: c => c.demo ? `Demo is ready: <a href="${esc(c.demo)}" target="_blank" rel="noopener">${esc(c.demo.replace(/^https?:\/\//, ''))}</a>. Only text it after they say OK.` : 'No demo site built for this lead yet. Offer to make one and text it.', capture: 'okText' },
  { t: 'Price and next step', lines: () => [['you', 'It\'s <mark>$299.99</mark> to build the real one with your photos, services and logo, and <mark>$29.99 a month</mark> after that for hosting, security and small changes whenever you need them. No contract, cancel any time, and the domain stays in your name.'],
      ['you', 'If you want it, I\'ll send a one-page agreement and a <mark>$150 deposit</mark> link. The rest is only due once you\'ve seen the finished site and approve it. Want me to send that over?']],
    tip: () => 'Only after they\'ve seen the demo. Always end with a clear next step, even if it\'s "I\'ll call you Thursday at 5."' },
];
const OBJECTIONS = [
  { k: 'wom', say: 'I get all my work from word of mouth.', reply: 'That\'s the best kind. A website just gives those referrals somewhere to check you out and grab your number when they forget it.' },
  { k: 'facebook', say: 'I have a Facebook page.', reply: 'Keep it. A site works alongside it: it shows up in Google, it\'s yours, and people who don\'t use Facebook can still find you.' },
  { k: 'price', say: 'It\'s too expensive.', reply: 'Totally fair. Is it the budget, or not sure it\'s worth it? It\'s $29.99 a month once it\'s built, and there\'s no contract, so if it isn\'t worth it, you cancel.' },
  { k: 'diy', say: 'My nephew / a friend can do it.', reply: 'That works for a lot of people. The difference is we look after it every month, so when a price or number changes, you text us and it\'s done.' },
  { k: 'info', say: 'Send me some information.', reply: 'Sure. The best thing is the sample I made for you. It takes a minute to look at. Can I text it to this number?' },
  { k: 'legit', say: 'How do I know you\'re legit?', reply: 'Fair question. Our site is magnol-consulting.pages.dev, with our terms and refund policy. Payments go through Stripe, and you only pay the second half after you\'ve approved the finished site.' },
  { k: 'busy', say: 'I\'m busy enough.', reply: 'That\'s great. Are you getting the kind of jobs you want, or taking whatever comes in?' },
  { k: 'short', say: 'Short, one-word answers', reply: 'Slow down. Ask "How so?" or "What do you mean?" and wait. Silence makes people keep talking.', stall: true },
  { k: 'notint', say: 'Not interested.', reply: 'No problem, thanks for your time. Mark them Do not contact.' },
];
const OBJ = Object.fromEntries(OBJECTIONS.map(o => [o.k, o]));
const voicemail = l => `Hi, this is ${fill(prefs.me, '[your name]')} with Magnol Consulting in Houston. I noticed <mark>${esc(l.name)}</mark> has great reviews on Google but no real website, and I made a free sample of what one could look like with your name on it. Call or text me back at <mark>${esc(myPhone())}</mark> if you want to see it. Thanks!`;

/* ---------- Why the rating matters ---------- */
function ratingStory(l) {
  const byReviews = [...LEADS].sort((a, b) => b.reviews - a.reviews);
  const rank = byReviews.findIndex(x => x.id === l.id) + 1;
  const peers = LEADS.filter(x => x.trade === l.trade);
  const peerRank = [...peers].sort((a, b) => b.reviews - a.reviews).findIndex(x => x.id === l.id) + 1;
  const peerAvg = peers.reduce((s, x) => s + (x.rating || 0), 0) / peers.length;
  const r = l.rating || 0, n = l.reviews || 0;
  let verdict;
  if (r >= 4.8 && n >= 40) verdict = `A near-perfect ${r.toFixed(1)} across ${n} reviews is hard to fake. Customers are consistently happy and this is an established business with steady work.`;
  else if (r >= 4.5 && n >= 15) verdict = `${r.toFixed(1)} from ${n} reviews means real, repeat customers who like the work. They have a reputation worth showing off.`;
  else if (r >= 4.5) verdict = `A ${r.toFixed(1)} rating, but only ${n} review${n === 1 ? '' : 's'}. Likely newer or small: a site helps them look as good as the rating says.`;
  else if (r >= 4) verdict = `${r.toFixed(1)} from ${n} reviews: solid, with a few mixed experiences. A site lets them put their best work up front.`;
  else verdict = `${r.toFixed(1)} from ${n} reviews: below their peers. Lead with how a site lets them control the first impression.`;
  return { rank, peerRank, peers: peers.length, peerAvg, verdict };
}

const starStr = r => { const f = Math.round(r || 0); return '★'.repeat(f) + '☆'.repeat(5 - f); };

/* ---------- Normal card ---------- */
function cardHTML(id, isTop) {
  const l = byId[id]; const i = info(id); const hist = callsFor(id);
  const last = hist[0];
  const calledV = hist.length ? `${hist.length}× · ${OC[last.outcome].label}, ${fmtDay(last.at)}` : 'Not yet';
  const ti = isTop ? '' : 'tabindex="-1"';
  return `
  <div class="lc-top">
    <div class="badges"><span class="badge ${l.priority}">Priority ${l.priority}</span><span class="badge">${esc(trade(l.trade))}</span><span class="badge">${esc(l.web)}</span></div>
    <span class="peek-tag">Up next <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span>
    <div class="links">
      <a class="btn" href="${mapsHref(l)}" target="_blank" rel="noopener" ${ti}><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>Google</a>
      ${l.demo ? `<a class="btn" href="${esc(l.demo)}" target="_blank" rel="noopener" ${ti}><svg viewBox="0 0 24 24"><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm2 3v11h14V8z"/></svg>Demo</a>` : ''}
      <button class="btn light" data-act="fs" title="Focus mode (F)" ${ti}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>Focus</button>
    </div>
  </div>
  <h2 class="lc-name">${esc(l.name)}</h2>
  <div class="lc-meta"><span>${esc(l.area)}, TX</span><span>·</span><span>${l.reviews} Google reviews</span></div>

  <div class="lc-grid">
    <div class="tile phone-tile">
      <div class="tlabel">Phone</div>
      <div class="phone-row"><a href="${telHref(l.phone)}" data-call ${ti}>${esc(l.phone)}</a>
        <button class="round" data-copy="${esc(l.phone)}" aria-label="Copy number" ${ti}><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div>
    </div>
    <div class="tile">
      <div class="tlabel"><i style="background:var(--yellow)"></i>Rating</div>
      <div class="rate-big"><b>${(l.rating ?? 0).toFixed(1)}</b><span class="stars">${starStr(l.rating)}</span></div>
    </div>
    <label class="tile edit"><div class="tlabel"><i style="background:var(--blue)"></i>Owner name</div><input data-owner placeholder="Ask on the call" value="${esc(i.owner || '')}" ${ti}></label>
    <div class="tile ${hist.length ? 'called-yes' : ''}"><div class="tlabel"><i style="background:var(--green)"></i>Called already?</div><div class="tv2">${calledV}</div></div>
  </div>

  <p class="pitch">${esc(l.pitch || '')}</p>
  ${l.flag ? `<p class="flag">Check first: ${esc(l.flag)}</p>` : ''}
  ${followUpLine(i) ? `<p class="note">${followUpLine(i)}</p>` : ''}
  ${last?.notes ? `<p class="note">Last note: ${esc(last.notes)}</p>` : ''}

  <div class="opener"><b><svg viewBox="0 0 24 24"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg>Opener</b>“Hi, is this the owner of ${esc(l.name)}? … I was looking you up on Google, saw you've got ${l.reviews} reviews, ${esc(webLine(l))}. Is that on purpose, or something you just haven't gotten to?”</div>

  ${isTop ? `<div class="phase">${phaseHTML()}</div>` : ''}`;
}
function followUpLine(i) {
  const fmtFull = t => new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(t));
  if (i.dnc) return '<b>Do not contact.</b> They asked not to be called again.';
  if (i.meetingAt) return `<b>Meeting:</b> ${fmtFull(i.meetingAt)}`;
  if (i.callbackAt) return `<b>Call back:</b> ${fmtFull(i.callbackAt)}`;
  return '';
}
function quickResultsHTML() {
  return `<div class="outcome-title">Quick result <span>ends the call</span></div>
    <div class="outcomes">${OUTCOMES.map((o, n) =>
    `<button class="oc" style="--c:${o.color}" data-oc="${o.id}"><span class="ic"><svg viewBox="0 0 24 24">${o.icon}</svg></span>${o.label}<kbd>${n + 1}</kbd></button>`).join('')}</div>`;
}
function phaseHTML() {
  if (session.phase === 'live') return `
    <div class="in-call"><span class="live"><i></i>On call</span><span class="timer" data-timer>${fmtDur((Date.now() - session.start) / 1000)}</span>
      <button class="btn red" data-act="hangup"><svg viewBox="0 0 24 24" style="transform:rotate(135deg)">${PHONE_ICON}</svg>Hang up</button></div>
    <textarea class="notes" data-notes placeholder="Notes: areas they serve, main services, best time to reach them…">${esc(session.notes)}</textarea>
    ${quickResultsHTML()}`;
  return `<div class="actions">
      <button class="btn green" data-act="call"><svg viewBox="0 0 24 24">${PHONE_ICON}</svg>Call</button>
      <button class="btn" data-act="skip">Skip</button>
    </div>
    <p class="log-link">Already dialed from your phone? <button class="link" data-act="log">Log a result</button></p>`;
}

function renderStage() {
  const stage = $('#stage');
  stage.innerHTML = '';
  const total = queue.length, pos = Math.min(cursor + 1, total);
  $('#queueCount').textContent = `${pos} / ${total}`;
  ticks($('#queueTicks'), total ? cursor / total * 100 : 0, 30);
  $('#railPos').textContent = total ? pos : 0;
  $('#railTotal').textContent = `/ ${total}`;
  updateNavButtons();

  if (cursor >= total) {
    const el = document.createElement('div');
    el.className = 'lead-card current done-card';
    el.innerHTML = total
      ? `<div class="big">All done.</div><p>You've worked through every lead in this list.</p><div class="row-btns"><button class="btn" data-act="restart">Start over</button><button class="btn light" data-goto="dashboard">See results</button></div>`
      : `<div class="big">Nothing here.</div><p>No leads match these filters. Try another priority or service, or show finished leads.</p>`;
    stage.appendChild(el); return;
  }
  const cur = document.createElement('article');
  cur.className = 'lead-card current'; cur.dataset.id = queue[cursor];
  cur.innerHTML = cardHTML(queue[cursor], true);
  stage.appendChild(cur);
  if (cursor + 1 < total) {
    const pk = document.createElement('article');
    pk.className = 'lead-card peek'; pk.dataset.id = queue[cursor + 1];
    pk.setAttribute('aria-label', 'Next lead: ' + byId[queue[cursor + 1]].name);
    pk.innerHTML = cardHTML(queue[cursor + 1], false);
    pk.addEventListener('click', () => advance(1));
    stage.appendChild(pk);
  }
  state.cursorLead = queue[cursor]; save();
  bindDrag(cur);
}
function updateNavButtons() {
  const lock = session.phase !== 'idle';
  $$('[data-nav="up"], #upBtn').forEach(b => (b.disabled = cursor === 0 || lock));
  $$('[data-nav="down"], #downBtn').forEach(b => (b.disabled = cursor >= queue.length || lock));
}
function animateIn() {
  if (reduced) return;
  $('#stage .current')?.animate([{ opacity: 0, transform: 'translateY(24px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 650, easing: EASE });
  $('#stage .peek')?.animate([{ opacity: 0, transform: 'translateY(40px) scale(.955)' }, { opacity: .5, transform: 'scale(.955)' }], { duration: 750, delay: 90, easing: EASE, fill: 'backwards' });
}
const topCard = () => $('#stage .lead-card.current:not(.done-card)');
function rerenderPhase() {
  const c = topCard(); if (c) c.querySelector('.phase').innerHTML = phaseHTML();
  if (fsOpen) renderFSCall();
  updateNavButtons();
}

/* ---------- Call lifecycle ---------- */
function startCall(dial = true) {
  const id = queue[cursor]; if (!id || session.phase !== 'idle') return;
  if (dial) { const a = document.createElement('a'); a.href = telHref(byId[id].phone); a.click(); }
  Object.assign(session, { phase: 'live', start: Date.now() });
  session.timer = setInterval(() => $$('[data-timer]').forEach(t => (t.textContent = fmtDur((Date.now() - session.start) / 1000))), 500);
  rerenderPhase();
}
function hangUp(pre) {
  if (session.phase === 'live') {
    clearInterval(session.timer);
    session.dur = Math.round((Date.now() - session.start) / 1000);
  } else if (session.phase === 'idle') {
    Object.assign(session, { start: Date.now(), dur: 0 });
  } else return;
  openDebrief(pre);
}

/* ---------- Post-call debrief ---------- */
const debrief = $('#debrief');
const localDT = t => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
function quickTimes() {
  const at = (days, h) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.getTime(); };
  const later = new Date(Date.now() + 2 * 36e5); later.setMinutes(0, 0, 0);
  return [['In 2 hours', later.getTime()], ['Tomorrow 8am', at(1, 8)], ['Tomorrow noon', at(1, 12)], ['Tomorrow 5pm', at(1, 17)], ['In 3 days', at(3, 12)]];
}
function openDebrief(pre) {
  const l = byId[queue[cursor]], i = info(l.id);
  session.phase = 'debrief';
  session.d = { outcome: pre || null, interest: 0, objections: new Set(session.objections), at: null,
    okText: !!i.okText, demoSent: false, dnc: !!i.dnc, step: session.maxStep >= 0 ? session.maxStep + 1 : 0 };
  updateNavButtons();
  renderDebrief(true);
  debrief.hidden = false;
  if (!reduced) {
    debrief.querySelector('.db-backdrop').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' });
    debrief.querySelector('.db-panel').animate([{ opacity: 0, transform: 'translateY(40px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 560, easing: EASE });
  }
}
function closeDebrief() {
  return new Promise(res => {
    if (reduced) { debrief.hidden = true; return res(); }
    debrief.querySelector('.db-backdrop').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    settle(debrief.querySelector('.db-panel').animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-30px) scale(.97)' }], { duration: 320, easing: EASE, fill: 'forwards' }), 320)
      .then(() => { debrief.hidden = true; debrief.getAnimations({ subtree: true }).forEach(a => a.cancel()); res(); });
  });
}
function renderDebrief(first) {
  const l = byId[queue[cursor]], d = session.d, o = OC[d.outcome];
  const hist = callsFor(l.id), vmCount = hist.filter(c => c.outcome === 'voicemail').length;
  const chip = (on, attr, label) => `<button class="chip ${on ? 'on' : ''}" ${attr}>${label}</button>`;
  let follow = '';
  if (d.outcome === 'booked' || d.outcome === 'callback') {
    const lbl = d.outcome === 'booked' ? 'When is the meeting?' : 'When should you call back?';
    follow += `<div class="db-sec"><div class="db-lbl">${lbl}</div><div class="chips">${quickTimes().map(([t, v]) => chip(d.at && Math.abs(d.at - v) < 6e4, `data-time="${v}"`, t)).join('')}</div>
      <input type="datetime-local" class="dt" data-dt value="${d.at ? localDT(d.at) : ''}"></div>`;
  }
  if (o?.picked) {
    follow += `<div class="db-sec"><div class="db-lbl">How interested were they?</div><div class="interest">${[1, 2, 3, 4, 5].map(n =>
      `<button class="int ${d.interest >= n ? 'on' : ''}" data-int="${n}" aria-label="${n} of 5">${n}</button>`).join('')}<span class="muted small">${['', 'Cold', 'Lukewarm', 'Curious', 'Warm', 'Ready to buy'][d.interest] || 'Tap to rate'}</span></div></div>
      <div class="db-sec"><div class="db-lbl">How far did you get in the script?</div><div class="chips">${STEPS.map((s, n) => chip(d.step === n + 1, `data-step="${n + 1}"`, `${n + 1}. ${s.t}`)).join('')}</div></div>
      <div class="db-sec"><div class="db-lbl">Pushback you heard</div><div class="chips">${OBJECTIONS.map(x => chip(d.objections.has(x.k), `data-obj="${x.k}"`, esc(x.say.replace(/\.$/, '')))).join('')}</div></div>`;
  }
  if (d.outcome === 'voicemail') follow += `<div class="db-sec"><p class="note">This is voicemail <b>${vmCount + 1}</b> for this business. The playbook says leave two at most, a few days apart.</p></div>`;
  if (d.outcome === 'wrong') follow += `<div class="db-sec"><p class="note">Before giving up, check Yelp or Facebook for a better number.</p></div>`;
  const toggles = `<div class="db-toggles">
      <label class="toggle"><input type="checkbox" data-dbk="okText" ${d.okText ? 'checked' : ''}><span class="track"><span class="knob"></span></span>OK to text</label>
      ${l.demo ? `<label class="toggle"><input type="checkbox" data-dbk="demoSent" ${d.demoSent ? 'checked' : ''}><span class="track"><span class="knob"></span></span>Demo link sent</label>` : ''}
      <label class="toggle danger"><input type="checkbox" data-dbk="dnc" ${d.dnc ? 'checked' : ''}><span class="track"><span class="knob"></span></span>Do not contact again</label>
    </div>`;
  debrief.innerHTML = `
    <div class="db-backdrop"></div>
    <div class="db-panel" role="dialog" aria-modal="true" aria-label="Call debrief">
      <div class="db-head">
        <div><div class="label">Call ended</div><h2>${esc(l.name)}</h2></div>
        <div class="db-time"><span class="label">${session.dur ? 'Duration' : 'Logged without timer'}</span><b>${session.dur ? fmtDur(session.dur) : '–'}</b></div>
      </div>
      <div class="db-lbl big">What happened?</div>
      <div class="outcomes db-outcomes">${OUTCOMES.map((x, n) =>
        `<button class="oc ${d.outcome === x.id ? 'sel' : ''}" style="--c:${x.color}" data-oc="${x.id}"><span class="ic"><svg viewBox="0 0 24 24">${x.icon}</svg></span>${x.label}<kbd>${n + 1}</kbd></button>`).join('')}</div>
      <div class="db-follow">${follow}</div>
      ${d.outcome ? toggles : ''}
      <textarea class="notes" data-dbnotes placeholder="What did you learn? Areas they serve, main services, anything for next time.">${esc(session.notes)}</textarea>
      <div class="db-foot">
        <button class="btn" data-dbact="discard">Discard call</button>
        <button class="btn light" data-dbact="save" ${d.outcome ? '' : 'disabled'}>Save and next lead <kbd>Enter</kbd></button>
      </div>
    </div>`;
  if (!first && !reduced) debrief.querySelectorAll('.db-follow > *, .db-toggles').forEach((el, n) =>
    el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: n * 50, easing: EASE, fill: 'backwards' }));
}
debrief.addEventListener('click', e => {
  const d = session.d; if (!d) return;
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.oc) { const changed = d.outcome !== t.dataset.oc; d.outcome = t.dataset.oc; if (d.outcome === 'declined' && d.objections.has('notint')) d.dnc = true; keepScroll(() => renderDebrief(!changed)); popSel(t.dataset.oc); }
  else if (t.dataset.time) { d.at = +t.dataset.time; keepScroll(() => renderDebrief(true)); }
  else if (t.dataset.int) { d.interest = +t.dataset.int === d.interest ? 0 : +t.dataset.int; keepScroll(() => renderDebrief(true)); }
  else if (t.dataset.step) { d.step = +t.dataset.step; keepScroll(() => renderDebrief(true)); }
  else if (t.dataset.obj) { d.objections.has(t.dataset.obj) ? d.objections.delete(t.dataset.obj) : d.objections.add(t.dataset.obj); keepScroll(() => renderDebrief(true)); }
  else if (t.dataset.dbact === 'discard') { closeDebrief().then(() => { resetSession(); rerenderPhase(); }); }
  else if (t.dataset.dbact === 'save') saveDebrief();
});
function keepScroll(fn) { const p = debrief.querySelector('.db-panel'); const y = p?.scrollTop || 0; fn(); const n = debrief.querySelector('.db-panel'); if (n) n.scrollTop = y; }
function popSel(id) {
  const b = debrief.querySelector(`.oc[data-oc="${id}"]`);
  if (b && !reduced) b.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 420, easing: EASE });
}
debrief.addEventListener('input', e => {
  const d = session.d; if (!d) return;
  if (e.target.matches('[data-dbnotes]')) session.notes = e.target.value;
  if (e.target.matches('[data-dt]')) d.at = e.target.value ? new Date(e.target.value).getTime() : null;
});
debrief.addEventListener('change', e => {
  const k = e.target.dataset.dbk; if (k && session.d) session.d[k] = e.target.checked;
});
function saveDebrief() {
  const d = session.d; if (!d?.outcome) return;
  const id = queue[cursor], i = info(id);
  state.calls.push({
    id: uid(), leadId: id, at: session.start || Date.now(), dur: OC[d.outcome].picked ? session.dur : Math.min(session.dur, 60),
    outcome: d.outcome, notes: (session.notes || '').trim(), interest: d.interest || null, step: d.step || null,
    objections: [...d.objections], followUpAt: d.at || null, demoSent: d.demoSent || false,
  });
  i.okText = d.okText; i.dnc = d.dnc;
  i.meetingAt = d.outcome === 'booked' ? d.at : (d.outcome === 'declined' ? null : i.meetingAt);
  i.callbackAt = d.outcome === 'callback' ? d.at : (OC[d.outcome].final ? null : i.callbackAt);
  save();
  toast(`${OC[d.outcome].label} · ${byId[id].name}`);
  closeDebrief().then(() => { session.phase = 'idle'; advance(1, 0, true); });
}

/* ---------- Lead navigation (vertical feed) ---------- */
function advance(dir = 1, fromDrag = 0, force = false) {
  if (busy || (!force && session.phase !== 'idle')) return;
  if (dir > 0 && cursor >= queue.length) return;
  if (dir < 0 && cursor === 0) return;

  const stage = $('#stage');
  const cur = stage.querySelector('.current'), peek = stage.querySelector('.peek');
  const curR = cur?.getBoundingClientRect(), peekR = peek?.getBoundingClientRect();
  const animateCards = !reduced && !fsOpen && $('#view-call').classList.contains('active');
  let ghost = null;
  if (cur && animateCards) {
    ghost = cur.cloneNode(true);
    ghost.classList.add('ghost'); ghost.classList.remove('current');
    Object.assign(ghost.style, { left: curR.left + 'px', top: curR.top + 'px', width: curR.width + 'px', transform: fromDrag ? `translateY(${fromDrag}px)` : '' });
    document.body.appendChild(ghost);
  }
  resetSession();
  cursor += dir;
  renderStage();
  if (fsOpen) { renderFS(); animateFS(dir); }
  if (!animateCards) return;
  busy = true; setTimeout(() => (busy = false), 380);

  const ncur = stage.querySelector('.current'), npeek = stage.querySelector('.peek');
  const nR = ncur.getBoundingClientRect();
  if (dir > 0) {
    ghost?.animate([{ transform: `translateY(${fromDrag}px)`, opacity: 1 }, { transform: 'translateY(-90px) scale(.93)', opacity: 0 }], { duration: 460, easing: EASE });
    setTimeout(() => ghost?.remove(), 650);
    if (peekR) ncur.animate([{ transform: `translateY(${peekR.top - nR.top + fromDrag * .4}px) scale(.955)`, opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: EASE });
    else ncur.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: EASE });
    npeek?.animate([{ transform: 'translateY(60px) scale(.955)', opacity: 0 }, { transform: 'scale(.955)', opacity: .5 }], { duration: 680, delay: 120, easing: EASE, fill: 'backwards' });
  } else {
    const pR = npeek?.getBoundingClientRect();
    ghost?.animate([{ transform: `translateY(${fromDrag}px)`, opacity: 1 }, { transform: `translateY(${pR ? pR.top - curR.top : 80}px) scale(.955)`, opacity: 0 }], { duration: 520, easing: EASE });
    setTimeout(() => ghost?.remove(), 650);
    ncur.animate([{ transform: 'translateY(-70px) scale(.97)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: EASE });
    npeek?.animate([{ opacity: 0 }, { opacity: .5 }], { duration: 500, delay: 260, easing: EASE, fill: 'backwards' });
  }
  if (nR.top < 80) window.scrollBy({ top: nR.top - 110, behavior: 'smooth' });
}

/* ---------- Focus (fullscreen) mode ---------- */
const fs = $('#fs');
function openFS() {
  if (fsOpen || cursor >= queue.length) return;
  fsOpen = true; fs.hidden = false; document.body.classList.add('fs-on');
  renderFS();
  if (!reduced) {
    fs.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
    animateFS(1, true);
  }
  document.documentElement.requestFullscreen?.().catch(() => {});
}
function closeFS() {
  if (!fsOpen) return;
  fsOpen = false; document.body.classList.remove('fs-on');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  const done = () => { fs.hidden = true; fs.getAnimations().forEach(a => a.cancel()); renderStage(); };
  if (reduced) return done();
  settle(fs.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.985)' }], { duration: 260, easing: EASE, fill: 'forwards' }), 260).then(done);
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && fsOpen && session.phase === 'idle') closeFS(); });

function renderFS() {
  if (cursor >= queue.length) { closeFS(); return; }
  const l = byId[queue[cursor]], i = info(l.id), rs = ratingStory(l);
  const mapQ = encodeURIComponent(`${l.name} ${l.area} TX`);
  fs.innerHTML = `
  <header class="fs-bar">
    <div class="fs-left">
      <span class="fs-tag"><i></i>Focus mode</span>
      <div class="fs-nav">
        <button class="round" data-nav="up" aria-label="Previous lead"><svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg></button>
        <b>${cursor + 1}</b><span class="muted">/ ${queue.length}</span>
        <button class="round light" data-nav="down" aria-label="Next lead"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
      </div>
    </div>
    <div class="fs-right">
      <label class="me-field"><span>You are</span><input data-me placeholder="Your name" value="${esc(prefs.me || '')}"></label>
      <button class="btn" data-fsact="exit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>Exit <kbd>F</kbd></button>
    </div>
  </header>
  <div class="fs-body">
    <section class="fs-col fs-lead">
      <div class="badges"><span class="badge ${l.priority}">Priority ${l.priority}</span><span class="badge">${esc(trade(l.trade))}</span><span class="badge">${esc(l.web)}</span></div>
      <h1 class="fs-name">${esc(l.name)}</h1>
      <div class="lc-meta"><span>${esc(l.area)}, TX</span></div>
      <div class="tile phone-tile fs-phone">
        <div class="tlabel">Phone</div>
        <div class="phone-row"><a href="${telHref(l.phone)}" data-call>${esc(l.phone)}</a>
          <button class="round" data-copy="${esc(l.phone)}" aria-label="Copy number"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div>
      </div>
      <div class="fs-card rating-card">
        <div class="rc-top">
          <div><div class="rc-num">${(l.rating ?? 0).toFixed(1)}</div><div class="stars lg">${starStr(l.rating)}</div></div>
          <div class="rc-stats">
            <div><b>${l.reviews}</b><span>Google reviews</span></div>
            <div><b>#${rs.rank}</b><span>of ${LEADS.length} leads by reviews</span></div>
            <div><b>#${rs.peerRank}</b><span>of ${rs.peers} ${esc(trade(l.trade))} leads</span></div>
          </div>
        </div>
        <div class="rc-bar"><span style="--w:${(l.rating || 0) / 5 * 100}%"></span></div>
        <p class="rc-why"><b>Why it matters</b>${esc(rs.verdict)} ${esc(trade(l.trade)).replace(/^./, c => c.toUpperCase())} leads in your list average ${rs.peerAvg.toFixed(1)}.</p>
        <label class="detail-field"><span>One real detail from their reviews</span><input data-detail placeholder="A service they push, a name in a review…" value="${esc(i.detail || '')}"></label>
        <a class="btn" href="${mapsHref(l)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>Read their reviews on Google</a>
      </div>
      <div class="fs-card map-card"><iframe title="Map of ${esc(l.name)}" loading="lazy" referrerpolicy="no-referrer" src="https://maps.google.com/maps?q=${mapQ}&z=12&output=embed"></iframe></div>
      <div class="fs-card">
        <div class="db-lbl">Why they might buy</div>
        <p class="pitch">${esc(l.pitch || '')}</p>
        ${l.flag ? `<p class="flag">Check first: ${esc(l.flag)}</p>` : ''}
        ${l.demo ? `<a class="btn" href="${esc(l.demo)}" target="_blank" rel="noopener" style="margin-top:12px"><svg viewBox="0 0 24 24"><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm2 3v11h14V8z"/></svg>Open their demo site</a>` : ''}
      </div>
    </section>

    <section class="fs-col fs-script" id="fsScript"></section>

    <section class="fs-col fs-call" id="fsCall"></section>
  </div>`;
  renderScript(); renderFSCall(); updateNavButtons();
}
function animateFS(dir, opening) {
  if (reduced) return;
  fs.querySelectorAll('.fs-col').forEach((c, n) => c.animate(
    [{ opacity: 0, transform: `translateY(${(opening ? 30 : 46) * (dir || 1)}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 620, delay: n * 70, easing: EASE, fill: 'backwards' }));
}
function renderScript(animate) {
  const box = $('#fsScript'); if (!box) return;
  const l = byId[queue[cursor]], c = ctx(l), s = STEPS[session.step], i = info(l.id);
  const cap = s.capture === 'owner' ? `<label class="cap"><span>Their name</span><input data-owner placeholder="Type it as they say it" value="${esc(i.owner || '')}"></label>`
    : s.capture === 'amount' ? `<label class="cap"><span>What they said a job runs</span><input data-amount placeholder="e.g. two to five grand" value="${esc(i.amount || '')}"></label>`
    : s.capture === 'source' ? `<label class="cap"><span>Where their work comes from</span><input data-source placeholder="Referrals, Google, Facebook…" value="${esc(i.source || '')}"></label>`
    : s.capture === 'okText' ? `<label class="toggle cap-toggle"><input type="checkbox" data-oktext ${i.okText ? 'checked' : ''}><span class="track"><span class="knob"></span></span>They said OK to text</label>` : '';
  box.innerHTML = `
    <div class="steps">${STEPS.map((x, n) => `<button class="stp ${n === session.step ? 'on' : ''} ${n <= session.maxStep ? 'done' : ''}" data-stp="${n}" title="${esc(x.t)}"><span>${n + 1}</span></button>`).join('')}</div>
    <div class="fs-card script-card">
      <div class="sc-head"><span class="label">Step ${session.step + 1} of ${STEPS.length}</span><h2>${s.t}</h2></div>
      <div class="lines">${s.lines(c).map(([who, txt]) => `<div class="ln ${who}"><span class="who">${who === 'you' ? 'You' : 'Them'}</span><p>${txt}</p></div>`).join('')}</div>
      <p class="sc-tip">${s.tip(c)}</p>
      ${cap}
      <div class="sc-nav">
        <button class="btn" data-stpnav="-1" ${session.step === 0 ? 'disabled' : ''}>← Back</button>
        <span class="muted small">Use <kbd>←</kbd> <kbd>→</kbd> to move through the script</span>
        <button class="btn light" data-stpnav="1" ${session.step === STEPS.length - 1 ? 'disabled' : ''}>Next step →</button>
      </div>
    </div>
    <div class="fs-card">
      <div class="sc-tabs seg"><button data-sctab="push" aria-selected="${scTab === 'push'}">Pushback</button><button data-sctab="vm" aria-selected="${scTab === 'vm'}">Voicemail</button><button data-sctab="rules" aria-selected="${scTab === 'rules'}">Rules</button></div>
      <div class="sc-pane">${scTab === 'push' ? OBJECTIONS.map(o => `
        <details class="obj ${session.objections.has(o.k) ? 'heard' : ''}" data-objk="${o.k}"><summary><span>${o.stall ? esc(o.say) : `“${esc(o.say)}”`}</span><em>${session.objections.has(o.k) ? 'Heard' : ''}</em></summary><p>${o.stall ? '' : 'You: '}“${esc(o.reply)}”</p></details>`).join('')
        : scTab === 'vm' ? `<p class="vm">${voicemail(l)}</p><p class="muted small">Under 20 seconds. Leave two voicemails at most per business, a few days apart.</p>`
        : `<ul class="rules"><li>Say your name and Magnol Consulting at the start of every call. Never pretend to be a customer.</li><li>Never invent reviews, years in business, licenses or insurance.</li><li>Only text people who said it's OK.</li><li>If someone says don't call again, mark Do not contact.</li><li>Best times: 7–8:30am, 12–1pm, or after 5pm.</li></ul>`}</div>
    </div>`;
  if (animate && !reduced) box.querySelector('.script-card').animate([{ opacity: 0, transform: `translateX(${animate * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE });
}
let scTab = 'push';
function setStep(n, dir) {
  n = Math.max(0, Math.min(STEPS.length - 1, n));
  if (n === session.step) return;
  session.step = n; session.maxStep = Math.max(session.maxStep, n);
  renderScript(dir || (n > session.step ? 1 : -1));
}
function renderFSCall() {
  const box = $('#fsCall'); if (!box) return;
  const l = byId[queue[cursor]], i = info(l.id), hist = callsFor(l.id);
  const live = session.phase === 'live';
  box.innerHTML = `
    <div class="fs-card call-card ${live ? 'is-live' : ''}">
      <div class="cc-status">${live ? '<span class="live"><i></i>On call</span>' : '<span class="muted">Ready to dial</span>'}</div>
      <div class="cc-timer" data-timer>${live ? fmtDur((Date.now() - session.start) / 1000) : '0:00'}</div>
      ${live
        ? `<button class="btn red hang" data-act="hangup"><svg viewBox="0 0 24 24" style="transform:rotate(135deg)">${PHONE_ICON}</svg>HANG UP <kbd>Esc</kbd></button>`
        : `<button class="btn green hang" data-act="call"><svg viewBox="0 0 24 24">${PHONE_ICON}</svg>Call ${esc(l.phone)} <kbd>Space</kbd></button>
           <div class="cc-row"><button class="btn" data-act="skip">Skip lead</button><button class="btn" data-act="log">Log a result</button></div>`}
    </div>
    <div class="fs-card">
      <div class="db-lbl">Confirm on the call</div>
      <label class="cf"><span>Owner's name</span><input data-owner placeholder="—" value="${esc(i.owner || '')}"></label>
      <label class="cf"><span>Areas they serve</span><input data-areas placeholder="—" value="${esc(i.areas || '')}"></label>
      <label class="cf"><span>Main services</span><input data-services placeholder="—" value="${esc(i.services || '')}"></label>
      <label class="toggle cf-t"><input type="checkbox" data-oktext ${i.okText ? 'checked' : ''}><span class="track"><span class="knob"></span></span>OK to text</label>
    </div>
    <div class="fs-card">
      <div class="db-lbl">Notes</div>
      <textarea class="notes" data-notes placeholder="Anything worth remembering…">${esc(session.notes)}</textarea>
    </div>
    <div class="fs-card">
      <div class="db-lbl">History</div>
      ${followUpLine(i) ? `<p class="note" style="margin:0 0 10px">${followUpLine(i)}</p>` : ''}
      ${hist.length ? `<ul class="hist">${hist.map(c => `<li><span class="pill" style="--c:${OC[c.outcome].color}"><i></i>${OC[c.outcome].label}</span><span class="muted small">${fmtDay(c.at)}, ${fmtTime(c.at)}${isPicked(c) ? ' · ' + fmtDur(c.dur) : ''}</span>${c.notes ? `<p>${esc(c.notes)}</p>` : ''}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">First time calling this business.</p>'}
    </div>`;
}

fs.addEventListener('click', e => {
  const t = e.target.closest('button,[data-call],summary'); if (!t) return;
  if (t.matches('[data-call]')) { e.preventDefault(); startCall(); return; }
  if (t.dataset.copy) { navigator.clipboard?.writeText(t.dataset.copy); toast('Number copied'); return; }
  if (t.dataset.nav) { advance(t.dataset.nav === 'down' ? 1 : -1); return; }
  if (t.dataset.fsact === 'exit') { if (session.phase === 'idle' || session.phase === 'live') closeFS(); return; }
  if (t.dataset.stp) { const n = +t.dataset.stp; setStep(n, n > session.step ? 1 : -1); return; }
  if (t.dataset.stpnav) { setStep(session.step + +t.dataset.stpnav, +t.dataset.stpnav); return; }
  if (t.dataset.sctab) { scTab = t.dataset.sctab; renderScript(); return; }
  if (t.matches('summary')) {
    const k = t.parentElement.dataset.objk;
    if (session.phase === 'live' && !t.parentElement.open) { session.objections.add(k); setTimeout(() => { t.parentElement.classList.add('heard'); t.querySelector('em').textContent = 'Heard'; }); }
    return;
  }
  const a = t.dataset.act;
  if (a === 'call') startCall();
  if (a === 'hangup') hangUp();
  if (a === 'skip') advance(1);
  if (a === 'log') hangUp();
});
fs.addEventListener('input', e => {
  const id = queue[cursor]; if (!id) return; const i = info(id), t = e.target, v = t.value;
  if (t.matches('[data-owner]')) { i.owner = v.trim(); fs.querySelectorAll('[data-owner]').forEach(x => x !== t && (x.value = v)); }
  else if (t.matches('[data-amount]')) i.amount = v.trim();
  else if (t.matches('[data-source]')) i.source = v.trim();
  else if (t.matches('[data-areas]')) i.areas = v.trim();
  else if (t.matches('[data-services]')) i.services = v.trim();
  else if (t.matches('[data-detail]')) i.detail = v.trim();
  else if (t.matches('[data-notes]')) { session.notes = v; return; }
  else if (t.matches('[data-me]')) { prefs.me = v.trim(); savePrefs(); return; }
  else return;
  save();
});
fs.addEventListener('change', e => {
  if (e.target.matches('[data-oktext]')) { info(queue[cursor]).okText = e.target.checked; save(); fs.querySelectorAll('[data-oktext]').forEach(x => (x.checked = e.target.checked)); }
  if (e.target.matches('[data-owner],[data-amount],[data-me]')) renderScript();
});

/* ---------- Stage events ---------- */
$('#stage').addEventListener('click', e => {
  const t = e.target.closest('[data-act],[data-oc],[data-call],[data-copy]'); if (!t || t.closest('.peek')) return;
  if (t.matches('[data-call]')) { e.preventDefault(); startCall(); return; }
  if (t.dataset.copy) { navigator.clipboard?.writeText(t.dataset.copy); toast('Number copied'); return; }
  if (t.dataset.oc) { hangUp(t.dataset.oc); return; }
  const a = t.dataset.act;
  if (a === 'call') startCall();
  if (a === 'hangup') hangUp();
  if (a === 'skip') advance(1);
  if (a === 'log') hangUp();
  if (a === 'fs') openFS();
  if (a === 'restart') { buildQueue(); renderStage(); animateIn(); }
});
$('#stage').addEventListener('input', e => {
  const c = e.target.closest('.lead-card'); if (!c) return;
  if (e.target.matches('[data-owner]')) { info(c.dataset.id).owner = e.target.value.trim(); save(); }
  if (e.target.matches('[data-notes]')) session.notes = e.target.value;
});

/* drag the card up (next) or down (back) with a mouse or pen */
function bindDrag(card) {
  let y0 = 0, x0 = 0, dy = 0, active = false, id = null;
  const peek = () => $('#stage .peek');
  card.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0 || session.phase !== 'idle' || e.target.closest('button,a,input,textarea,label,select')) return;
    active = true; id = e.pointerId; y0 = e.clientY; x0 = e.clientX; dy = 0;
  });
  card.addEventListener('pointermove', e => {
    if (!active || e.pointerId !== id) return;
    dy = e.clientY - y0;
    if (!card.classList.contains('dragging')) {
      if (Math.abs(dy) < 8 || Math.abs(e.clientX - x0) > Math.abs(dy)) return;
      card.classList.add('dragging'); card.setPointerCapture(id); getSelection()?.removeAllRanges();
    }
    const d = dy < 0 ? dy : dy * .5;
    card.style.transform = `translateY(${d}px) scale(${1 - Math.min(.04, Math.abs(d) / 3000)})`;
    const p = peek(); if (p && dy < 0) { p.style.transition = 'none'; p.style.opacity = Math.min(1, .5 + -dy / 300); }
  });
  const end = () => {
    if (!active) return; active = false;
    if (!card.classList.contains('dragging')) return;
    card.classList.remove('dragging');
    const p = peek(); if (p) { p.style.transition = ''; p.style.opacity = ''; }
    if (dy < -110 && cursor < queue.length) { card.style.transform = ''; advance(1, dy); }
    else if (dy > 110 && cursor > 0) { card.style.transform = ''; advance(-1, dy * .5); }
    else card.animate([{ transform: card.style.transform }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.34,1.4,.64,1)' }).finished.then(() => (card.style.transform = ''));
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

/* ---------- Keyboard ---------- */
document.addEventListener('keydown', e => {
  if (!$('#view-call').classList.contains('active') || e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = e.target.matches?.('input,textarea,select');
  if (session.phase === 'debrief') {
    if (typing) return;
    if (/^[1-6]$/.test(e.key)) debrief.querySelector(`.oc[data-oc="${OUTCOMES[+e.key - 1].id}"]`)?.click();
    else if (e.key === 'Enter') { e.preventDefault(); saveDebrief(); }
    return;
  }
  if (e.key === 'Escape') {
    if (typing) { e.target.blur(); if (session.phase !== 'live') return; }
    if (session.phase === 'live') hangUp();
    else if (fsOpen) closeFS();
    return;
  }
  if (typing) return;
  if (e.key === ' ' && session.phase === 'idle' && cursor < queue.length) { e.preventDefault(); startCall(); }
  else if (/^[1-6]$/.test(e.key) && cursor < queue.length) hangUp(OUTCOMES[+e.key - 1].id);
  else if (e.key === 'f' || e.key === 'F') { fsOpen ? (session.phase !== 'debrief' && closeFS()) : openFS(); }
  else if (fsOpen && e.key === 'ArrowRight') { e.preventDefault(); setStep(session.step + 1, 1); }
  else if (fsOpen && e.key === 'ArrowLeft') { e.preventDefault(); setStep(session.step - 1, -1); }
  else if (['ArrowDown', 'ArrowRight', 'Enter'].includes(e.key)) { e.preventDefault(); advance(1); }
  else if (['ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); advance(-1); }
});

window.addEventListener('beforeunload', e => { if (session.phase !== 'idle') e.preventDefault(); });

/* ================= Boot ================= */
function refresh() { if ($('#view-call').classList.contains('active')) { buildQueue(true); renderStage(); } else renderDashboard(); }
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if ($('#view-dashboard').classList.contains('active') && state.calls.length) renderTrend(callsInRange()); }, 150); });
showView(location.hash === '#call' ? 'call' : 'dashboard');
window.addEventListener('hashchange', () => {
  const v = location.hash === '#call' ? 'call' : 'dashboard';
  if (!$('#view-' + v).classList.contains('active')) showView(v);
});
})();
