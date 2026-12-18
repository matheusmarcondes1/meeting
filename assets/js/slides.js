// Apresentação da reunião (só organizador): palco 1920×1080 que se ajusta à tela.
// Blocos: abertura, título, reflexão (uma pergunta central), vídeo do YouTube, Amigo Gratidão (segue o laço
// do sorteio: a gratidão do ano de cada pessoa e depois a revelação do amigo), encerramento, PDF, PowerPoint e imagens.
import { $, $$, esc, escBr, h, initials, dateParts, g, reducedMotion, toast } from './ui.js';
import { requireSession, admin, signedUrls } from './session.js';
import { wreath, divider, star } from './ornaments.js';
import { ambient, burst, rain } from './fx.js';

requireSession();
const W = 1920, H = 1080;
const PPTX_CDN = 'https://cdn.jsdelivr.net/npm/pptx-preview@1.0.7/+esm';
const deckEl = $('#deck');
const stage = $('#stage');
const ui = { bar: $('#bar'), label: $('[data-label]'), count: $('[data-count]'), menu: $('#menu') };
const RM = reducedMotion();

let D = null;          // { st, urls, byId }
let deck = [];         // slides
let pos = { i: 0, b: 0 };
let curEl = null, cur = null, busy = false;

/* ------------------------------------------------------------------ util */
const mUrl = (m) => (m && m.photo_path && D.urls[m.photo_path]) || '';
const ph = (p, size, cls = '', u = '') => `<div class="ph ${cls}" style="--s:${size}px">${u ? `<img src="${esc(u)}" alt="">` : `<span>${esc(initials(p ? p.full_name : '?'))}</span>`}</div>`;
/** Fotos de gratidão intercaladas: a 1ª de cada pessoa, depois a 2ª de cada… */
const allShots = () => {
  const P = D.st.people.filter((p) => (p.moments || []).length);
  const out = [];
  for (let k = 0; k < 5; k++) P.forEach((p) => { const u = mUrl(p.moments[k]); if (u) out.push({ p, u }); });
  return out;
};
const builds = (s) => (typeof s.builds === 'function' ? s.builds() : s.builds || 0);
const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const boom = (el, o = {}) => { if (!RM && el) { const [x, y] = center(el); burst(x, y, { count: 160, power: 1.3, sparkles: 70, ...o }); } };

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `translate(-50%,-50%) scale(${s})`;
  stage.dataset.scale = s;
}

/* ------------------------------------------------------------------ dados */
async function load() {
  const st = await admin('gr_admin_state');
  const paths = [...st.people.flatMap((p) => (p.moments || []).map((m) => m.photo_path)), ...st.blocks.flatMap((b) => [b.path, ...(b.photos || [])])].filter(Boolean);
  const urls = paths.length ? await signedUrls(paths, 8 * 3600) : {};
  const byId = new Map(st.people.map((p) => [p.id, p]));
  // pré-carrega as fotos para as animações não piscarem
  Object.values(urls).forEach((u) => { if (!/\.(pdf|pptx)(\?|$)/i.test(u)) { const i = new Image(); i.src = u; } });
  return { st, urls, byId };
}

/** Pares (quem dá → quem recebe) seguindo o laço, a partir de quem começa. */
function pairs() {
  const { st, byId } = D;
  const P = st.people.filter((p) => p.in_draw);
  const recv = new Map(P.map((p) => [p.id, p.receiver_id]));
  const hasGiver = new Set(P.map((p) => p.receiver_id).filter(Boolean));
  const seen = new Set();
  const out = [];
  const walk = (start) => {
    let c = start;
    while (c && !seen.has(c) && byId.get(c)?.in_draw) {
      seen.add(c);
      const r = recv.get(c);
      out.push({ giver: byId.get(c), receiver: r ? byId.get(r) : null });
      c = r;
    }
  };
  const starter = st.starter_id && byId.get(st.starter_id)?.in_draw ? st.starter_id : null;
  if (starter) walk(starter);
  P.filter((p) => !hasGiver.has(p.id)).forEach((p) => walk(p.id));
  P.forEach((p) => walk(p.id));
  return out;
}

/* ------------------------------------------------------------------ slides automáticos */
function opening() {
  const ev = D.st.event;
  const d = dateParts(ev);
  return {
    key: 'abertura', label: 'Abertura', kind: 'auto',
    enter(el) {
      const shots = allShots();
      const ring = shots.length >= 6 ? shots.slice(0, 28) : D.st.people.filter((p) => p.in_draw).map((p) => ({ p, u: '' }));
      el.innerHTML = `<div class="op">
        <div class="orbit">${ring.map(({ p, u }) => ph(p, 124, 'orb', u)).join('')}</div>
        <div class="op-center">
          <div class="op-wreath">${wreath({ seed: 21, palette: 'dark', density: 1.15 })}</div>
          <div class="op-text">
            <div class="kicker a1">${esc(ev.title || 'Reunião de Fechamento')}</div>
            <div class="op-theme script gold-text shine a2">${esc(ev.theme || 'Gratidão')}</div>
            <div class="op-div a3">${divider({ seed: 9, palette: 'dark', width: 300 })}</div>
            <div class="op-teams a3">${esc(ev.teams || '')}${ev.teams && ev.year ? ' · ' : ''}${esc(ev.year || '')}</div>
            <div class="op-date a4">${d.day} de ${esc(d.month)} · ${esc(d.time)}</div>
          </div>
        </div>
      </div>`;
      const orbs = $$('.orb', el);
      const N = orbs.length;
      let raf, t0 = performance.now();
      const tick = (t) => {
        const T = RM ? 0 : (t - t0) / 1000;
        orbs.forEach((o, k) => {
          const a = (k / N) * Math.PI * 2 + T * 0.06 - Math.PI / 2;
          const depth = (Math.sin(a) + 1) / 2; // 0 em cima (fundo), 1 embaixo (frente)
          const x = 960 + Math.cos(a) * 830, y = 545 + Math.sin(a) * 425;
          const s = 0.62 + depth * 0.55;
          o.style.transform = `translate(${x - 62}px,${y - 62}px) scale(${s})`;
          o.style.opacity = String(0.45 + depth * 0.55);
          o.style.zIndex = String(Math.round(depth * 100));
        });
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      el._stop = () => cancelAnimationFrame(raf);
    },
  };
}

function titleSlide(b) {
  const p = b.person_id ? D.byId.get(b.person_id) : null;
  return {
    key: `titulo:${b.id}`, label: b.title || 'Título', kind: 'auto',
    enter(el) {
      el.innerHTML = `<div class="tt ${p ? 'with-ph' : ''}">
        ${p ? `<div class="tt-ph a1">${ph(p, 560, 'glow')}<div class="tt-wreath">${wreath({ seed: 31, palette: 'dark', density: .9, gap: 70 })}</div></div>` : ''}
        <div class="tt-text">
          <div class="tt-star a1">${star()}</div>
          <h1 class="tt-title script gold-text shine a2">${esc(b.title || '')}</h1>
          ${b.subtitle ? `<div class="kicker a3">${esc(b.subtitle)}</div>` : ''}
          <div class="tt-div a4">${divider({ seed: 4, palette: 'dark', width: 360 })}</div>
        </div>
      </div>`;
    },
  };
}

/** Slide de reflexão: o título vira a chamada (ex.: "Para refletir"), o subtítulo guarda a pergunta central
 *  e, se houver, as fotos (marcos do trabalho) aparecem embaixo como fotos reveladas. */
function reflectionSlide(b) {
  return {
    key: `reflexao:${b.id}`, label: b.title || 'Reflexão', kind: 'auto',
    enter(el) {
      const q = b.subtitle || '';
      const photos = (b.photos || []).map((p) => D.urls[p]).filter(Boolean);
      const qcls = q.length > 120 ? 'xlong' : q.length > 70 ? 'long' : '';
      if (!photos.length) {
        el.innerHTML = `<div class="rf">
          <div class="rf-wreath">${wreath({ seed: 77, palette: 'dark', density: .75, gap: 80 })}</div>
          <div class="rf-text">
            <div class="tt-star a1">${star()}</div>
            <div class="kicker a2">${esc(b.title || 'Para refletir')}</div>
            <p class="rf-q a3 ${qcls}">${escBr(q)}</p>
            <div class="tt-div a4">${divider({ seed: 15, palette: 'dark', width: 360 })}</div>
          </div>
        </div>`;
        return;
      }
      const n = photos.length;
      const bw = Math.min(620, Math.floor(1760 / n) - 50), bh = n > 4 ? 380 : 460;
      const rot = [-3.2, 2.4, -1.6, 3, -2.4, 1.8];
      el.innerHTML = `<div class="rf with-ph">
        <div class="rf-text">
          <div class="kicker a1"><span class="rf-kstar">${star()}</span>${esc(b.title || 'Para refletir')}<span class="rf-kstar">${star()}</span></div>
          <p class="rf-q a2 ${qcls}">${escBr(q)}</p>
        </div>
        <div class="rf-photos" style="--bw:${bw}px;--bh:${bh}px">
          ${photos.map((u, k) => `<figure class="rf-ph" style="--r:${rot[k % rot.length]}deg;--d:${900 + k * 260}ms"><img src="${esc(u)}" alt=""></figure>`).join('')}
        </div>
      </div>`;
    },
  };
}

/* ------------------------------------------------------------------ vídeo do YouTube (o link fica no subtítulo do bloco) */
const ytId = (u = '') => {
  const t = String(u).trim();
  return (t.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || [])[1] || (/^[\w-]{11}$/.test(t) ? t : '');
};

function videoSlide(b) {
  const id = ytId(b.subtitle);
  return {
    key: `video:${b.id}`, label: b.title || 'Vídeo', kind: 'video',
    enter(el) {
      if (!id) {
        el.innerHTML = `<div class="fl"><div class="fl-err">Não encontrei o vídeo de “${esc(b.title)}”.<small>Confira o link do YouTube no painel, em Apresentação.</small></div></div>`;
        return;
      }
      const q = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1', hl: 'pt-BR', cc_load_policy: '1', cc_lang_pref: 'pt', origin: location.origin });
      el.innerHTML = `<div class="vd"><iframe src="https://www.youtube-nocookie.com/embed/${id}?${q}" title="${esc(b.title)}"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
      // ao sair do slide o vídeo para na hora (o slide antigo ainda fica um instante na tela)
      el._stop = () => { const f = $('iframe', el); if (f) f.src = 'about:blank'; };
    },
  };
}

function dynamicSlides(block) {
  const ps = pairs();
  if (!ps.length) {
    return [{ key: 'dinamica:intro', label: block.title || 'Amigo Gratidão', kind: 'auto', enter(el) { el.innerHTML = `<div class="tt"><div class="tt-text"><h1 class="tt-title script gold-text">Amigo Gratidão</h1><div class="kicker">O sorteio ainda não começou</div></div></div>`; } }];
  }
  const ev = D.st.event;
  const total = ps.length;
  const closed = ps.length > 1 && ps[ps.length - 1].receiver?.id === ps[0].giver.id;
  const first = ps[0].giver;
  const strip = (i, revealed) => `<div class="strip">${ps.map((x, j) => `<i class="${j < i || (j === i && revealed) ? 'done' : ''} ${j === i ? 'now' : ''} ${j === i + 1 && revealed ? 'next' : ''}">${ph(x.giver, 46)}</i>`).join('')}</div>`;

  const intro = {
    key: 'dinamica:intro', label: block.title || 'Amigo Gratidão', kind: 'auto',
    enter(el) {
      el.innerHTML = `<div class="dz">
        <div class="dz-text">
          <div class="kicker a1">A dinâmica</div>
          <h1 class="dz-title script gold-text shine a2">${esc(block.title || 'Amigo Gratidão')}</h1>
          <p class="dz-p a3">Cada pessoa conta pelo que foi grata neste ano e, depois, dá pistas do seu amigo gratidão até alguém adivinhar.</p>
          <div class="dz-how a4"><span><b>1</b> a gratidão do seu ano</span><span><b>2</b> pistas do amigo, sem dizer o nome</span><span><b>3</b> revelação, presente e abraço</span></div>
        </div>
        <div class="dz-first a5">
          <div class="kicker">Quem começa</div>
          ${ph(first, 380, 'glow')}
          <div class="dz-name script gold-text">${esc(first.name)}</div>
        </div>
      </div>`;
    },
  };

  const gratSlide = (x, i) => {
    const p = x.giver;
    const M = (p.moments || []).filter((m) => mUrl(m));
    const grata = g(p, 'grata', 'grato');
    const paint = (el, b) => {
      $$('.gt-card', el).forEach((c, k) => { c.classList.toggle('past', k < b); c.classList.toggle('cur', k === b); c.classList.toggle('future', k > b); });
      $$('.gt-dots i', el).forEach((d, k) => d.classList.toggle('on', k === b));
    };
    return {
      key: `gratidao:${p.id}`, label: `${p.name}: gratidão do ano`, kind: 'grat',
      builds: Math.max(0, M.length - 1),
      enter(el, b) {
        const nm = p.name.length > 13 ? 'xlong' : p.name.length > 8 ? 'long' : '';
        el.innerHTML = `<div class="gt ${M.length ? '' : 'no-m'}">
          <div class="pr-top"><span class="kicker">${esc(block.title || 'Amigo Gratidão')}</span><span class="pr-n">${i + 1} <small>de</small> ${total}</span></div>
          <div class="gt-side">
            <div class="kicker a1">Com a palavra</div>
            <div class="gt-name script gold-text a2 ${nm}">${esc(p.name)}</div>
            <div class="gt-div a3">${divider({ seed: 6 + i, palette: 'dark', width: 300, berries: false })}</div>
            <div class="gt-lead a3">Esse ano eu fui <em>${grata}</em> por…</div>
            ${M.length > 1 ? `<div class="gt-dots a4">${M.map(() => '<i></i>').join('')}</div>` : ''}
          </div>
          ${M.length ? `<div class="gt-stage">${M.map((m, k) => {
            const len = (m.caption || '').length;
            return `<figure class="gt-card future" style="--r:${[-2.2, 1.8, -1.2, 2.4, -1.8][k % 5]}deg;z-index:${10 + k}">
              <div class="gt-img"><img class="bg" src="${esc(mUrl(m))}" alt=""><img class="fg" src="${esc(mUrl(m))}" alt=""></div>
              <figcaption class="${len > 110 ? 'long' : len > 60 ? 'mid' : ''}">${escBr(m.caption)}</figcaption>
            </figure>`;
          }).join('')}</div>` : `<div class="gt-orn a4">${wreath({ seed: 50 + i, palette: 'dark', density: .9 })}<span>${star()}</span></div>`}
          <div class="pr-strip">${strip(i, false)}</div>
        </div>`;
        if (M.length) requestAnimationFrame(() => requestAnimationFrame(() => paint(el, b)));
      },
      step(el, b) { paint(el, b); },
    };
  };

  const pairSlides = ps.map((x, i) => ({
    key: `par:${x.giver.id}`, label: `${x.giver.name} → ${x.receiver ? '?' : '…'}`, kind: 'pair',
    builds: x.receiver ? 1 : 0,
    enter(el, b, { chain }) {
      const r = x.receiver;
      el.innerHTML = `<div class="pr ${chain ? 'chain' : ''}">
        <div class="pr-top"><span class="kicker">${esc(block.title || 'Amigo Gratidão')}</span><span class="pr-n">${i + 1} <small>de</small> ${total}</span></div>
        <div class="pr-col pr-g">
          <div class="pr-cap kicker">Com a palavra</div>
          <div class="pr-ph">${ph(x.giver, 440, 'glow')}</div>
          <div class="pr-name script gold-text">${esc(x.giver.name)}</div>
        </div>
        <svg class="pr-link" viewBox="0 0 400 160" aria-hidden="true">
          <defs><linearGradient id="lg${i}" x1="0" x2="1"><stop offset="0" stop-color="#b48a35"/><stop offset=".5" stop-color="#f6e6ac"/><stop offset="1" stop-color="#d7b25a"/></linearGradient></defs>
          <path class="pl-dots" d="M10 110 C 120 10, 280 10, 380 110"/>
          <path class="pl-gold" d="M10 110 C 120 10, 280 10, 380 110" stroke="url(#lg${i})"/>
          <path class="pl-head" d="M360 92 L382 112 L356 120" stroke="url(#lg${i})"/>
        </svg>
        <div class="pr-gift">🎁</div>
        <div class="pr-col pr-r">
          <div class="pr-cap kicker"><span class="q">Quem será?</span><span class="a">Amigo Gratidão de ${esc(x.giver.name)}</span></div>
          <div class="medal">
            <div class="medal-in">
              <div class="mface mfront"><div class="mq">${wreath({ seed: 40 + i, palette: 'dark', density: .8 })}<b>?</b></div></div>
              <div class="mface mback">${r ? ph(r, 440, 'glow') : ''}</div>
            </div>
          </div>
          <div class="pr-name pr-rname script gold-text">${r ? esc(r.name) : ''}</div>
          ${r ? '' : `<div class="pr-wait">${esc(x.giver.name)} ainda não fez o sorteio</div>`}
        </div>
        <div class="pr-hint"><span class="q">Conte o que você admira nessa pessoa… sem dizer o nome!</span><span class="a">Hora do presente e do abraço 💚</span></div>
        <div class="pr-strip">${strip(i, b === 1)}</div>
      </div>`;
      if (b === 1) $('.pr', el).classList.add('revealed', 'instant');
    },
    step(el, b) {
      const pr = $('.pr', el);
      pr.classList.remove('instant', 'chain');
      if (b === 1) {
        pr.classList.add('revealed');
        $('.pr-strip', el).innerHTML = strip(i, true);
        setTimeout(() => boom($('.medal', el)), RM ? 0 : 900);
      } else {
        pr.classList.remove('revealed');
        $('.pr-strip', el).innerHTML = strip(i, false);
      }
    },
  }));

  const loop = {
    key: 'dinamica:laco', label: closed ? 'O laço se fecha' : 'Todos os amigos', kind: 'auto',
    enter(el, b, { dir }) {
      const n = ps.length, R = 420, cx = 960, cy = 540, S = n > 20 ? 100 : 120;
      const pts = ps.map((_, k) => { const a = -Math.PI / 2 + (k / n) * Math.PI * 2; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; });
      el.innerHTML = `<div class="lp ${dir < 0 || RM ? 'instant' : ''}">
        <svg class="lp-ring" viewBox="0 0 ${W} ${H}"><circle cx="${cx}" cy="${cy}" r="${R}" pathLength="1000"/></svg>
        ${ps.map((x, k) => `<div class="lp-ph" style="left:${pts[k][0] - S / 2}px;top:${pts[k][1] - S / 2}px;--d:${k * 90}ms">${ph(x.giver, S)}</div>`).join('')}
        <div class="lp-center">
          <div class="lp-star">${star()}</div>
          <div class="lp-title script gold-text shine">${closed ? 'Um só laço' : 'Amigos Gratidão'}</div>
          <div class="kicker">${n} pessoas</div><div class="lp-sub">uma corrente de gratidão</div>
        </div>
      </div>`;
      if (dir > 0 && !RM) {
        setTimeout(() => boom($('.lp-center', el), { count: 220, power: 1.6 }), n * 90 + 1600);
        setTimeout(() => rain({ count: 120 }), n * 90 + 2000);
      }
    },
  };
  return [intro, ...pairSlides.flatMap((s, i) => [gratSlide(ps[i], i), s]), loop];
}

function closing() {
  const ev = D.st.event;
  return {
    key: 'encerramento', label: 'Encerramento', kind: 'auto',
    enter(el, b, { dir }) {
      const list = D.st.people.filter((p) => p.in_draw);
      const rows = [];
      let k = 1, left = list.length;
      while (left > 0) { const c = Math.min(k, left); rows.push(c); left -= c; k++; }
      if (rows.length > 2 && rows[rows.length - 1] < rows[rows.length - 2]) rows[rows.length - 2] += rows.pop();
      const S = rows.length > 6 ? 84 : 96;
      let idx = 0;
      const tree = rows.map((c) => `<div class="tr-row">${Array.from({ length: c }, () => {
        const p = list[idx++];
        return `<div class="tr-ph" style="--d:${idx * 70}ms">${ph(p, S, '', mUrl((p.moments || [])[0]))}</div>`;
      }).join('')}</div>`).join('');
      el.innerHTML = `<div class="cl ${dir < 0 || RM ? 'instant' : ''}">
        <div class="tree"><div class="tr-star">${star()}</div>${tree}<div class="tr-trunk"></div></div>
        <div class="cl-text">
          <div class="kicker a1">${esc(ev.title || 'Reunião de Fechamento')} · ${esc(ev.year || '')}</div>
          <h1 class="cl-title script gold-text shine a2">Obrigado!</h1>
          <p class="cl-p a3">Por cada dia, cada cuidado e cada conquista deste ano.</p>
          <div class="cl-div a4">${divider({ seed: 12, palette: 'dark', width: 360 })}</div>
          <p class="cl-p2 a5">Boas festas e um ${Number(ev.year || 2026) + 1} cheio de gratidão</p>
          <img class="cl-logo a5" src="../assets/img/abbott-branco.svg" alt="Abbott">
        </div>
      </div>`;
      if (dir > 0 && !RM) setTimeout(() => rain({ count: 120 }), 1800);
    },
  };
}

/* ------------------------------------------------------------------ arquivos */
const loaderHTML = '<div class="fl-load"><div class="loader-ring"></div></div>';

function imageSlide(b) {
  return {
    key: `arquivo:${b.id}`, label: b.title, kind: 'file',
    enter(el) { el.innerHTML = `<div class="fl"><img class="fl-img" src="${esc(D.urls[b.path] || '')}" alt=""></div>`; },
  };
}

let pdfjsP;
const pdfjs = () => pdfjsP ||= import('../vendor/pdfjs/pdf.min.mjs').then((m) => {
  m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return m;
});

function pdfSlide(b) {
  let doc = null, p = null, err = null;
  const preload = () => p ||= pdfjs().then((m) => m.getDocument({ url: D.urls[b.path] }).promise).then((d) => { doc = d; }).catch((e) => { err = e; });
  const render = async (el, k) => {
    const box = $('.fl', el);
    if (err || !doc) { box.innerHTML = `<div class="fl-err">Não foi possível abrir “${esc(b.title)}”.<small>${esc(err?.message || '')}</small></div>`; return; }
    const page = await doc.getPage(k + 1);
    const v0 = page.getViewport({ scale: 1 });
    const fitS = Math.min(W / v0.width, H / v0.height);
    const q = Math.min(2.5, Math.max(1, Number(stage.dataset.scale || 1) * (devicePixelRatio || 1)));
    const vp = page.getViewport({ scale: fitS * q });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    c.style.width = `${Math.round(v0.width * fitS)}px`; c.style.height = `${Math.round(v0.height * fitS)}px`;
    c.className = 'fl-page';
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const old = $$('.fl-page, .fl-load', box);
    box.append(c);
    requestAnimationFrame(() => c.classList.add('on'));
    setTimeout(() => old.forEach((o) => o.remove()), 450);
  };
  return {
    key: `arquivo:${b.id}`, label: b.title, kind: 'file', preload,
    builds: () => (doc ? doc.numPages - 1 : 0),
    pages: () => (doc ? doc.numPages : 0),
    async enter(el, k) { el.innerHTML = `<div class="fl">${loaderHTML}</div>`; await preload(); await render(el, k); },
    async step(el, k) { await render(el, k); },
  };
}

let pptxMod;
function pptxSlide(b) {
  let slides = null, p = null, err = null, ratio = 1;
  const preload = () => p ||= (async () => {
    try {
      pptxMod ||= await import(PPTX_CDN);
      const holder = h('<div class="pptx-holder" aria-hidden="true"></div>');
      document.body.append(holder);
      const pv = pptxMod.init(holder, { width: W, height: H, mode: 'list' });
      const buf = await (await fetch(D.urls[b.path])).arrayBuffer();
      await pv.preview(buf);
      slides = $$('.pptx-preview-slide-wrapper', holder);
      if (!slides.length) throw new Error('arquivo sem slides');
      ratio = Math.min(1, H / (slides[0].offsetHeight || H));
    } catch (e) { err = e; slides = null; }
  })();
  const render = (el, k) => {
    const box = $('.fl', el);
    if (err || !slides) {
      box.innerHTML = `<div class="fl-err">Não foi possível abrir o PowerPoint “${esc(b.title)}”.<small>Sem internet, ou algum recurso não suportado. Exporte como PDF no PowerPoint (Arquivo → Exportar → PDF) e envie o PDF no painel.</small></div>`;
      return;
    }
    const wrap = h(`<div class="fl-pptx" style="--r:${ratio}"></div>`);
    wrap.append(slides[k]);
    const old = $$('.fl-pptx, .fl-load', box);
    box.append(wrap);
    requestAnimationFrame(() => wrap.classList.add('on'));
    setTimeout(() => old.forEach((o) => o.remove()), 450);
  };
  return {
    key: `arquivo:${b.id}`, label: b.title, kind: 'file', preload,
    builds: () => (slides ? slides.length - 1 : 0),
    pages: () => (slides ? slides.length : 0),
    async enter(el, k) { el.innerHTML = `<div class="fl">${loaderHTML}</div>`; await preload(); render(el, k); },
    step(el, k) { render(el, k); },
  };
}

/* ------------------------------------------------------------------ montagem */
function build() {
  const out = [];
  for (const b of D.st.blocks.filter((x) => x.enabled)) {
    if (b.kind === 'abertura') out.push(opening());
    else if (b.kind === 'titulo') out.push(titleSlide(b));
    else if (b.kind === 'reflexao') out.push(reflectionSlide(b));
    else if (b.kind === 'video') out.push(videoSlide(b));
    else if (b.kind === 'dinamica') out.push(...dynamicSlides(b));
    else if (b.kind === 'encerramento') out.push(closing());
    else if (b.kind === 'imagem' && b.path) out.push(imageSlide(b));
    else if (b.kind === 'pdf' && b.path) out.push(pdfSlide(b));
    else if (b.kind === 'pptx' && b.path) out.push(pptxSlide(b));
  }
  if (!out.length) out.push(opening());
  return out;
}

async function preloadFiles() {
  for (const s of deck) if (s.preload) { await s.preload(); } // um de cada vez, em segundo plano
  paintMenu();
}

/* ------------------------------------------------------------------ navegação */
function save() { sessionStorage.setItem('gr.deck.pos', JSON.stringify({ key: deck[pos.i]?.key, b: pos.b })); }

async function show(i, b, dir = 1) {
  const s = deck[i];
  if (!s) return;
  if (s.preload) await s.preload();
  b = Math.max(0, Math.min(b, builds(s)));
  const old = curEl, oldS = cur;
  const chain = old && oldS?.kind === 'pair' && s.kind === 'pair' && dir > 0;
  const el = h(`<section class="slide ${chain ? 'enter-chain' : 'enter'}" data-kind="${s.kind}"></section>`);
  stage.append(el);
  if (old) {
    old._stop?.();
    if (chain) old.remove();
    else { old.classList.remove('enter', 'enter-chain'); old.classList.add('leave'); setTimeout(() => old.remove(), 700); }
  }
  curEl = el; cur = s; pos = { i, b };
  save(); paintUI();
  await s.enter(el, b, { dir, chain });
}

async function nav(fn) {
  if (busy) return;
  busy = true;
  try { await fn(); } catch (e) { console.error(e); toast(e.message || 'Erro', { err: true }); } finally { busy = false; paintUI(); }
}

const next = () => nav(async () => {
  const s = deck[pos.i];
  if (s.preload) await s.preload();
  if (pos.b < builds(s)) { pos.b++; save(); paintUI(); await s.step(curEl, pos.b, 1); }
  else if (pos.i < deck.length - 1) await show(pos.i + 1, 0, 1);
});
const prev = () => nav(async () => {
  const s = deck[pos.i];
  if (pos.b > 0) { pos.b--; save(); paintUI(); await s.step(curEl, pos.b, -1); }
  else if (pos.i > 0) { const t = deck[pos.i - 1]; if (t.preload) await t.preload(); await show(pos.i - 1, builds(t), -1); }
});
const go = (i, b = 0) => nav(() => show(i, b, 1));

function paintUI() {
  const s = deck[pos.i];
  if (!s) return;
  const pages = s.pages?.();
  ui.label.textContent = `${s.label}${pages > 1 ? ` · ${pos.b + 1}/${pages}` : ''}`;
  ui.count.textContent = `${pos.i + 1} / ${deck.length}`;
  $$('[data-go]', ui.menu).forEach((b) => b.classList.toggle('cur', Number(b.dataset.go) === pos.i));
}

function paintMenu() {
  ui.menu.innerHTML = `<div class="mn-box"><div class="mn-head"><b>Roteiro</b><button data-close aria-label="Fechar">×</button></div>
    <ol>${deck.map((s, i) => `<li><button data-go="${i}" class="${i === pos.i ? 'cur' : ''} k-${s.kind}"><span>${i + 1}</span>${esc(s.label)}${s.pages?.() > 1 ? ` <small>${s.pages()} págs.</small>` : ''}</button></li>`).join('')}</ol>
    <p class="mn-keys">→ / espaço / clique: avançar · ← voltar · F tela cheia · B tela preta · R atualizar dados · M roteiro</p></div>`;
  $('[data-close]', ui.menu).onclick = () => toggleMenu(false);
  $$('[data-go]', ui.menu).forEach((b) => b.onclick = () => { toggleMenu(false); go(Number(b.dataset.go)); });
}
function toggleMenu(on = ui.menu.hidden) { ui.menu.hidden = !on; if (on) { paintMenu(); $('.cur', ui.menu)?.scrollIntoView({ block: 'center' }); } }

const fullscreen = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => { }); };
const black = () => deckEl.classList.toggle('black');

async function reloadData() {
  const key = deck[pos.i]?.key, b = pos.b;
  try {
    D = await load();
    deck = build();
    const i = Math.max(0, deck.findIndex((s) => s.key === key));
    paintMenu();
    await nav(() => show(i, b, 0));
    toast('Dados atualizados (gratidões e sorteio)');
  } catch (e) { toast(e.message, { err: true }); }
}

function bindKeys() {
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input,textarea,select')) return;
    const k = e.key;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0);
    else if (k === 'End') go(deck.length - 1);
    else if (k === 'f' || k === 'F') fullscreen();
    else if (k === 'b' || k === 'B' || k === '.') black();
    else if (k === 'm' || k === 'M' || k === 'o' || k === 'O') toggleMenu();
    else if (k === 'Escape' && !ui.menu.hidden) toggleMenu(false);
    else if (k === 'r' || k === 'R') reloadData();
  });
  stage.addEventListener('click', () => next());
  // Um clique no player do YouTube leva o foco para dentro dele, e aí as setas e o passador de slides
  // deixariam de chegar aqui. Devolve o foco para a apresentação logo depois do clique.
  addEventListener('blur', () => setTimeout(() => {
    const f = document.activeElement;
    if (f && f.tagName === 'IFRAME') { f.blur(); window.focus(); }
  }, 0));
  $('[data-prev]').onclick = prev;
  $('[data-next]').onclick = next;
  $('[data-menu]').onclick = () => toggleMenu();
  $('[data-fs]').onclick = fullscreen;
  $('[data-reload]').onclick = reloadData;
  let t;
  const wake = () => { deckEl.classList.add('ui-on'); clearTimeout(t); t = setTimeout(() => deckEl.classList.remove('ui-on'), 2600); };
  document.addEventListener('mousemove', wake);
  wake();
}

async function boot() {
  fit();
  addEventListener('resize', fit);
  ambient($('#fx'), { count: 80 });
  stage.innerHTML = `<section class="slide"><div class="fl">${loaderHTML}</div></section>`;
  try { D = await load(); } catch (e) { stage.innerHTML = `<section class="slide"><div class="fl"><div class="fl-err">${esc(e.message)}</div></div></section>`; return; }
  stage.innerHTML = '';
  deck = build();
  bindKeys();
  paintMenu();
  if (!D.st.chain?.fechado) toast('Atenção: o laço do sorteio ainda não está fechado. Veja a aba Sorteio do painel.', { err: true, ms: 8000 });
  try { await navigator.wakeLock?.request('screen'); } catch { /* */ }
  let start = { i: 0, b: 0 };
  try {
    const sv = JSON.parse(sessionStorage.getItem('gr.deck.pos') || 'null');
    const i = sv ? deck.findIndex((s) => s.key === sv.key) : -1;
    if (i >= 0) start = { i, b: sv.b || 0 };
  } catch { /* */ }
  await nav(() => show(start.i, start.b, 0));
  preloadFiles();
}

boot();
