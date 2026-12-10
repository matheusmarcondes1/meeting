// Cartão do convite: 4 painéis (capa, verso, interior esquerdo e direito).
// Tudo é medido em "u" (1u = 1 mm no formato A6 de 105 × 148,5 mm). Para A5, u = 1,4142 mm; na tela, u em px.
import { esc, escBr, dateParts, g, money } from './ui.js';
import { wreath, divider, corner, star, sprig, hashSeed } from './ornaments.js';
import { qrSvg } from './qr.js';

const LOGO = new URL('../img/abbott-branco.svg', import.meta.url).href;

const fill = (text, person) => String(text || '')
  .replace(/\{nome\}/gi, person ? person.name : '')
  .replace(/\{querida\}/gi, g(person, 'Querida', 'Querido'))
  .replace(/\{convidada\}/gi, g(person, 'convidada', 'convidado'));

function nameLines(name) {
  const words = String(name || '').trim().split(/\s+/);
  if (words.length >= 2 && name.length > 9) {
    // quebra equilibrada em duas linhas
    let best = 1, bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ').length, b = words.slice(i).join(' ').length;
      if (Math.abs(a - b) < bestDiff) { bestDiff = Math.abs(a - b); best = i; }
    }
    return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
  }
  return [name];
}

const corners = () => ['tl', 'tr', 'bl', 'br'].map((c) => `<i class="ic-corner ic-${c}">${corner()}</i>`).join('');

export function coverHTML({ person, event }) {
  const seed = hashSeed(person.name || 'x');
  const lines = nameLines(person.name);
  return `<section class="ic-panel ic-cover" data-panel="cover">
    <div class="ic-field">
      <div class="ic-frame"></div>${corners()}
      <div class="ic-cover-kicker">${esc(event.title || 'Reunião de Fechamento')} · ${esc(event.year || '')}</div>
      <div class="ic-wreath">
        ${wreath({ seed, palette: 'dark' })}
        <div class="ic-wreath-in">
          <span class="ic-for">${g(person, 'Convite especial para', 'Convite especial para')}</span>
          <span class="ic-name script gold-ink ${lines.length > 1 ? 'two' : ''}" data-fit="${lines.length > 1 ? 11.5 : 15}" data-fit-min="6">${lines.map((l) => `<span>${esc(l)}</span>`).join('')}</span>
          <span class="ic-name-star">${star()}</span>
        </div>
      </div>
      <div class="ic-cover-theme gold-ink">${esc(event.theme || 'Gratidão')}</div>
      <div class="ic-cover-teams">${esc(event.teams || '')}</div>
    </div>
  </section>`;
}

export function backHTML({ event }) {
  return `<section class="ic-panel ic-back" data-panel="back">
    <div class="ic-field">
      <div class="ic-frame"></div>${corners()}
      <div class="ic-back-top">${wreath({ seed: 11, palette: 'dark', density: .7, berries: true })}<span class="ic-back-mono script gold-ink">G</span></div>
      <p class="ic-back-quote">${escBr(event.back_quote || 'Gratidão é reconhecer que nada do que construímos é feito sozinho.')}</p>
      <div class="ic-back-foot">
        <img class="ic-logo" src="${LOGO}" alt="Abbott">
        <span>${esc(event.teams || '')}${event.teams ? ' · ' : ''}${esc(event.year || '')}</span>
      </div>
    </div>
  </section>`;
}

export function leftHTML({ person, event }) {
  const greet = `${g(person, 'Querida', 'Querido')} ${person.name},`;
  return `<section class="ic-panel ic-inner ic-left" data-panel="left">
    <div class="ic-inner-frame"></div>${corners()}
    <div class="ic-inner-body">
      <div class="ic-div-top">${divider({ seed: hashSeed(person.name) % 97, palette: 'light', width: 200 })}</div>
      <div class="ic-mid">
      <div class="ic-greet script" data-fit="9" data-fit-min="5.5"><span>${esc(greet)}</span></div>
      <p class="ic-intro">${escBr(fill(event.invite_intro, person))}</p>
      <p class="ic-msg">${escBr(fill(event.invite_message, person))}</p>
      </div>
      <div class="ic-dress">
        <div class="ic-dress-dot"><svg viewBox="-12 -12 24 24"><circle r="11" fill="#145a47"/><circle r="11" fill="none" stroke="#d7b25a" stroke-width="1"/><path transform="rotate(-40) translate(-7 0)" d="M0 0C3 -5 9 -5 14 0C9 5 3 5 0 0Z" fill="#a9d3c2"/></svg></div>
        <div><span class="ic-lbl">Traje</span><b>${esc(event.dress_code || 'Venha de verde')}</b>${event.dress_note ? `<small>${esc(event.dress_note)}</small>` : ''}</div>
      </div>
      <div class="ic-sign"><span>Com carinho,</span><b class="script">${esc(event.hosts || '')}</b></div>
    </div>
  </section>`;
}

export function rightHTML({ person, event, url, token }) {
  const d = dateParts(event);
  const gift = money(event.gift_value);
  const guest = !person.in_draw;
  const qr = url ? qrSvg(url, { color: '#0b3a2e', quiet: 0 }) : `<span class="ic-qr-ph">${star()}<small>O QR code está no seu convite impresso</small></span>`;
  const sched = (event.schedule || []).slice(0, 4).map((s) => `<li><span class="ic-t">${esc(s.time)}</span><span class="ic-s"><b>${esc(s.title)}</b>${s.place ? `<small>${esc(s.place)}</small>` : ''}</span></li>`).join('');
  return `<section class="ic-panel ic-inner ic-right" data-panel="right">
    <div class="ic-inner-frame"></div>${corners()}
    <div class="ic-inner-body">
      <div class="ic-kicker">${esc(event.title || 'Reunião de Fechamento')} ${esc(event.year || '')}</div>
      <h2 class="ic-title gold-ink">${esc(event.theme || 'Gratidão')}</h2>
      <div class="ic-date">
        <span>${esc(d.weekday)}</span><b>${d.day}</b><span>${esc(d.month)}</span>
      </div>
      <div class="ic-time">às ${esc(d.time)}</div>
      <ul class="ic-sched">${sched}</ul>
      <div class="ic-qrbox ${guest ? 'guest' : ''}">
        <div class="ic-qrtitle script">${guest ? g(person, 'Convidada especial', 'Convidado especial') : 'Amigo Gratidão'}</div>
        <div class="ic-qr"><i class="qc qc1"></i><i class="qc qc2"></i><i class="qc qc3"></i><i class="qc qc4"></i>${qr}</div>
        <div class="ic-qrtext">
          ${guest
            ? `${person.note ? `<span class="ic-note">${esc(person.note)}</span>` : ''}<span>Aponte a câmera do celular para abrir o seu convite online.</span>`
            : `<span>Aponte a câmera do celular e descubra quem você tirou.</span>`}
          <span class="ic-code">${!guest && gift ? `Presente: até <b>${esc(gift)}</b>` : ''}${!guest && gift && token ? ' · ' : ''}${token ? `código ${esc(token)}` : ''}</span>
        </div>
      </div>
    </div>
  </section>`;
}

export function panels(ctx) {
  return { cover: coverHTML(ctx), back: backHTML(ctx), left: leftHTML(ctx), right: rightHTML(ctx) };
}

/** Ajusta o tamanho das fontes marcadas com data-fit para caber na largura disponível. */
export async function fitText(root) {
  try { await Promise.all([document.fonts.load('40px "Pinyon Script"'), document.fonts.ready]); } catch { /* */ }
  for (const el of root.querySelectorAll('[data-fit]')) {
    const max = Number(el.dataset.fit), min = Number(el.dataset.fitMin || max / 2);
    let size = max;
    el.style.fontSize = `calc(${size} * var(--u))`;
    const lines = el.children.length ? [...el.children] : [el];
    const avail = el.clientWidth;
    let guard = 0;
    while (size > min && lines.some((l) => l.scrollWidth > avail + 0.5 || l.getBoundingClientRect().width > avail + 0.5) && guard++ < 60) {
      size -= 0.25;
      el.style.fontSize = `calc(${size} * var(--u))`;
    }
  }
}

/** Cartão dobrado interativo (tela): toque para abrir. */
export function foldedCardHTML(ctx) {
  const p = panels(ctx);
  return `<div class="fold" tabindex="0" role="button" aria-label="Abrir o convite">
    <div class="fold-book">
      <div class="fold-base">${p.right}</div>
      <div class="fold-cover">
        <div class="fold-face fold-front">${p.cover}</div>
        <div class="fold-face fold-inside">${p.left}</div>
      </div>
    </div>
    <div class="fold-hint">Toque para abrir</div>
  </div>`;
}

/** Liga a interação de abrir/fechar e calcula a unidade "u" para caber no espaço. */
export function mountFolded(el) {
  const book = el.querySelector('.fold-book');
  const size = () => {
    const open = el.classList.contains('open');
    const maxW = el.parentElement.clientWidth;
    const maxH = Math.min(window.innerHeight * 0.72, 640);
    // fechado: 1 painel; aberto: 2 painéis lado a lado
    const uW = maxW / (open ? 210 : 105) * 0.98;
    const uH = maxH / 148.5;
    const u = Math.max(1.2, Math.min(uW, uH, open ? 4.2 : 3.4));
    el.style.setProperty('--u', `${u}px`);
  };
  size();
  window.addEventListener('resize', size);
  const toggle = () => {
    el.classList.toggle('open');
    el.querySelector('.fold-hint').textContent = el.classList.contains('open') ? 'Toque para fechar' : 'Toque para abrir';
    size();
  };
  el.addEventListener('click', toggle);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  fitText(el);
  return { toggle, book };
}

export { sprig };
