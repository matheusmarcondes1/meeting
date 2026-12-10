// Utilidades de interface compartilhadas.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
/** Escapa e transforma quebras de linha em <br>. */
export const escBr = (s) => esc(s).replace(/\n/g, '<br>');

/** Cria um elemento a partir de HTML. */
export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter((w) => w.length > 2 || /^[A-ZÀ-Ú]/.test(w));
  const a = parts[0] || '';
  const b = parts.length > 1 ? parts[parts.length - 1] : '';
  return ((a[0] || '') + (b[0] || '')).toUpperCase() || '·';
}

/** Escolhe a forma feminina/masculina do texto. */
export const g = (person, fem, masc) => (person && person.gender === 'm' ? masc : fem);

/** Primeiro nome em caixa de título. */
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';

let toastWrap;
export function toast(msg, { err = false, ms = 3600 } = {}) {
  if (!toastWrap) { toastWrap = h('<div class="toast-wrap" role="status" aria-live="polite"></div>'); document.body.append(toastWrap); }
  const t = h(`<div class="toast${err ? ' err' : ''}">${esc(msg)}</div>`);
  toastWrap.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms);
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = h('<textarea style="position:fixed;opacity:0"></textarea>');
    ta.value = text; document.body.append(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}

export const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch { /* */ } };

/* ---------------- datas do evento (horário de Brasília, -03:00) ---------------- */
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export function eventTimes(ev) {
  const date = ev.date || '2026-12-15';
  const start = new Date(`${date}T${ev.start || '18:00'}:00-03:00`);
  let end = new Date(`${date}T${ev.end || '20:30'}:00-03:00`);
  if (!(end > start)) end = new Date(start.getTime() + 2.5 * 3600e3);
  return { start, end };
}

/** Partes da data no fuso de Brasília. */
export function dateParts(ev) {
  const [y, m, d] = (ev.date || '2026-12-15').split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  const [hh, mm] = (ev.start || '18:00').split(':');
  const [eh, em] = (ev.end || '').split(':');
  return {
    year: y, day: d, month: MONTHS[m - 1], monthShort: MONTHS[m - 1].slice(0, 3), weekday: WEEKDAYS[wd],
    weekdayShort: WEEKDAYS[wd].split('-')[0],
    time: `${hh}h${mm}`, endTime: eh ? `${eh}h${em}` : '',
    long: `${WEEKDAYS[wd]}, ${d} de ${MONTHS[m - 1]} de ${y}`,
  };
}

/** Contagem regressiva. Atualiza o elemento a cada segundo. */
export function countdown(el, ev) {
  const { start, end } = eventTimes(ev);
  const unit = (n, s, p) => `<div class="cd-u"><b>${String(n).padStart(2, '0')}</b><span>${n === 1 ? s : p}</span></div>`;
  const tick = () => {
    const now = Date.now();
    if (now >= end.getTime()) { el.innerHTML = '<div class="cd-msg">Obrigado por celebrar com a gente!</div>'; return; }
    if (now >= start.getTime()) { el.innerHTML = '<div class="cd-msg">Está acontecendo agora ✨</div>'; return; }
    let s = Math.floor((start.getTime() - now) / 1000);
    const d = Math.floor(s / 86400); s -= d * 86400;
    const hr = Math.floor(s / 3600); s -= hr * 3600;
    const mi = Math.floor(s / 60); s -= mi * 60;
    el.innerHTML = unit(d, 'dia', 'dias') + unit(hr, 'hora', 'horas') + unit(mi, 'min', 'min') + unit(s, 'seg', 'seg');
  };
  tick();
  const t = setInterval(tick, 1000);
  return () => clearInterval(t);
}

/**
 * Botão de "segure para..." com anel de progresso.
 * O elemento precisa conter um <svg class="hold-ring"><circle .../></svg>.
 */
export function holdButton(btn, ms, onDone) {
  let raf = 0, t0 = 0, done = false;
  const ring = btn.querySelector('.hold-ring circle');
  const len = ring ? ring.getTotalLength() : 0;
  if (ring) { ring.style.strokeDasharray = len; ring.style.strokeDashoffset = len; }
  const set = (p) => { if (ring) ring.style.strokeDashoffset = len * (1 - p); btn.style.setProperty('--p', p); };
  const step = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    set(p);
    if (p > 0.15 && Math.round(p * 10) % 3 === 0) vibrate(4);
    if (p >= 1) { done = true; btn.classList.remove('holding'); btn.classList.add('held'); vibrate([20, 40, 30]); onDone(); return; }
    raf = requestAnimationFrame(step);
  };
  const start = (e) => {
    if (done || btn.disabled) return;
    e.preventDefault();
    btn.setPointerCapture && e.pointerId != null && btn.setPointerCapture(e.pointerId);
    btn.classList.add('holding');
    t0 = performance.now();
    raf = requestAnimationFrame(step);
  };
  const cancel = () => {
    if (done) return;
    cancelAnimationFrame(raf);
    btn.classList.remove('holding');
    set(0);
  };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', cancel);
  btn.addEventListener('pointercancel', cancel);
  btn.addEventListener('pointerleave', cancel);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  // teclado: segurar espaço/enter
  btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) start(e); });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') cancel(); });
  return { reset() { done = false; btn.classList.remove('held'); set(0); } };
}

/** Modal simples (usado pelo painel e pela foto). Retorna {el, close}. */
export function modal(html, { onClose, cls = '' } = {}) {
  const wrap = h(`<div class="modal-back ${cls}"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`);
  document.body.append(wrap);
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => wrap.classList.add('in'));
  const close = (v) => {
    wrap.classList.remove('in');
    wrap.classList.add('out');
    setTimeout(() => { wrap.remove(); if (!document.querySelector('.modal-back')) document.body.classList.remove('modal-open'); }, 260);
    onClose && onClose(v);
  };
  wrap.addEventListener('click', (e) => { if (e.target === wrap && !wrap.dataset.locked) close(); });
  wrap.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => close()));
  const onKey = (e) => { if (e.key === 'Escape' && !wrap.dataset.locked && document.body.contains(wrap)) { close(); document.removeEventListener('keydown', onKey); } };
  document.addEventListener('keydown', onKey);
  return { el: wrap.querySelector('.modal'), back: wrap, close };
}

export function confirmDialog({ title, body, ok = 'Confirmar', cancel = 'Cancelar', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const m = modal(`
      <h3 class="modal-title">${esc(title)}</h3>
      <div class="modal-body">${body || ''}</div>
      <div class="modal-actions">
        <button class="btn btn-ghost btn-sm" data-act="no">${esc(cancel)}</button>
        <button class="btn btn-sm ${danger ? 'btn-ruby' : ''}" data-act="yes">${esc(ok)}</button>
      </div>`, { onClose: () => { if (!answered) resolve(false); } });
    m.el.querySelector('[data-act="no"]').onclick = () => { answered = true; resolve(false); m.close(); };
    m.el.querySelector('[data-act="yes"]').onclick = () => { answered = true; resolve(true); m.close(); };
  });
}

/** Moeda/valor: aceita "50", "50,00", "R$ 50" e devolve "R$ 50,00". */
export function money(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/[a-zA-Z$]/.test(s.replace(/R\$/i, ''))) return s; // texto livre
  const n = Number(s.replace(/R\$/i, '').replace(/\./g, '').replace(',', '.').trim());
  return Number.isFinite(n) ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : s;
}

export const personalUrl = (site, token) => `${site}/c/#${token}`;
export const groupUrl = (site, key) => `${site}/convite/#${key}`;
