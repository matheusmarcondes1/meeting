// Página do QR code pessoal: /c/#codigo
import { rpc } from './api.js';
import { SITE_URL } from './config.js';
import { $, esc, sleep, g, toast, holdButton, vibrate, personalUrl, money } from './ui.js';
import { ambient, burst, rain } from './fx.js';
import { coverHTML, fitText } from './card.js';
import { seal, star, divider } from './ornaments.js';
import { createDraw } from './draw.js';
import { renderInvite, showError } from './invite.js';
import { openAddMoment } from './moments.js';

const app = $('#app');
ambient($('#fx'));

const token = (decodeURIComponent(location.hash.slice(1)) || new URLSearchParams(location.search).get('k') || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const KEY = `gr.c.${token}`;
const local = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })();
const save = (patch) => { Object.assign(local, patch); try { localStorage.setItem(KEY, JSON.stringify(local)); } catch { /* */ } };

let data = null; // { person, event }
let friend = null;

window.addEventListener('hashchange', () => location.reload());

function codeEntry(msg) {
  app.innerHTML = `<div class="screen screen-center"><div class="msg-box reveal-up">
    <div class="msg-star">${star()}</div>
    <h1 class="display gold-text">${msg ? 'Convite não encontrado' : 'Seu convite'}</h1>
    <p>${msg || 'Digite o código impresso no seu convite (8 letras e números).'}</p>
    <form class="code-form" autocomplete="off">
      <input class="input code-input" maxlength="8" inputmode="latin" autocapitalize="none" spellcheck="false" placeholder="código" aria-label="Código do convite">
      <button class="btn btn-gold">Abrir</button>
    </form></div></div>`;
  const f = $('.code-form', app);
  f.onsubmit = (e) => { e.preventDefault(); const v = $('.code-input', f).value.trim().toLowerCase(); if (v) location.hash = v; };
}

async function load() {
  app.innerHTML = '<div class="loader"><div class="loader-ring"></div><p class="muted">Preparando seu convite…</p></div>';
  if (!token) return codeEntry();
  try {
    data = await rpc('gr_invite_get', { p_token: token });
  } catch (e) {
    if (e.code === 'P0002') return codeEntry('Confira o código e tente de novo. Se o problema continuar, fale com a organização.');
    return showError(app, { text: esc(e.message), action: '<button class="btn btn-gold" onclick="location.reload()">Tentar de novo</button>' });
  }
  document.title = `${data.person.name} · ${data.event.theme || 'Gratidão'}`;
  if (!local.confirmed) return envelope();
  route();
}

/* ---------------- 1. envelope + identidade ---------------- */
async function envelope() {
  const { person, event } = data;
  app.innerHTML = `<div class="screen env-screen">
    <p class="env-kicker caps reveal-up">${esc(event.title || 'Reunião de Fechamento')} · ${esc(event.year || '')}</p>
    <div class="env-wrap reveal-up d1">
      <div class="env">
        <div class="env-back"></div>
        <div class="env-letter"><div class="env-card">${coverHTML({ person, event })}</div></div>
        <div class="env-pocket"><div class="env-to"><span>para</span><b class="script">${esc(person.name)}</b></div></div>
        <div class="env-flap"><div class="env-flap-in"></div></div>
        <button class="env-seal" aria-label="Abrir o convite">${seal({ letter: 'G' })}</button>
      </div>
    </div>
    <p class="env-hint reveal-up d3">Toque no selo para abrir</p>
    <div class="who" hidden>
      <p class="who-q">Este convite é para<br><b>${esc(person.full_name)}</b></p>
      <p class="who-ask display">É você?</p>
      <div class="who-b">
        <button class="btn btn-gold" data-yes>Sim, sou eu</button>
        <button class="btn btn-ghost" data-no>Não sou eu</button>
      </div>
    </div>
  </div>`;
  const screen = $('.env-screen', app);
  const card = $('.env-card', app);
  const sizeCard = () => {
    const env = $('.env', app);
    if (!env) return;
    const w = env.clientWidth * 0.86;
    card.style.setProperty('--u', `${w / 105}px`);
  };
  sizeCard();
  window.addEventListener('resize', sizeCard);
  fitText(card);
  const open = async () => {
    const sealBtn = $('.env-seal', app);
    sealBtn.disabled = true;
    vibrate(15);
    screen.classList.add('opening');
    await sleep(500);
    screen.classList.add('flap-open');
    await sleep(700);
    screen.classList.add('letter-out');
    await sleep(900);
    screen.classList.add('letter-front');
    const r = card.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height * .35, { count: 80, sparkles: 50, power: .8 });
    await sleep(700);
    $('.who', app).hidden = false;
    $('.who', app).classList.add('reveal-up');
    $('.env-hint', app).hidden = true;
  };
  $('.env-seal', app).addEventListener('click', open);
  $('[data-yes]', app).onclick = async () => {
    save({ confirmed: true });
    rpc('gr_invite_confirm', { p_token: token }).catch(() => { });
    screen.classList.add('leave');
    await sleep(450);
    route();
  };
  $('[data-no]', app).onclick = () => {
    app.innerHTML = `<div class="screen screen-center"><div class="msg-box reveal-up">
      <div class="msg-star">${star()}</div>
      <h1 class="display gold-text">Ops!</h1>
      <p>Este convite é pessoal e pertence ${g(person, 'à', 'ao')} <b>${esc(person.name)}</b>.<br>Por favor, entregue para ${g(person, 'ela', 'ele')} 💚</p>
      <p class="muted">Recebeu o convite errado? Fale com a organização.</p>
      <button class="link-btn" data-back>Na verdade, sou ${g(person, 'eu', 'eu')}</button></div></div>`;
    $('[data-back]', app).onclick = () => envelope();
  };
}

/* ---------------- roteamento ---------------- */
function route() {
  const { person, event } = data;
  if (!person.in_draw) return guestScreen();
  if (person.status === 'aguardando' && event.draw_open) return drawScreen();
  if (person.status === 'refazer' || person.status === 'alterado') return changeScreen();
  return summary();
}

/* ---------------- convidado especial (sem sorteio) ---------------- */
async function guestScreen() {
  const { person, event } = data;
  if (local.guestSeen) return afterReveal();
  app.innerHTML = `<div class="screen screen-center guest-screen">
    <div class="guest-hero">
      <div class="guest-wreath reveal-up">${coverHTML({ person, event })}</div>
    </div>
    <div class="msg-box reveal-up d2">
      <span class="caps">${g(person, 'Convidada especial', 'Convidado especial')}</span>
      <h1 class="script gold-text shine guest-name">${esc(person.name)},</h1>
      ${person.note ? `<p class="guest-note">${esc(person.note)}</p>` : ''}
      <p>Desta vez você não participa do sorteio do Amigo Gratidão, mas vai acompanhar de pertinho cada revelação.</p>
      <button class="btn btn-gold" data-go>Ver meu convite</button>
    </div></div>`;
  const c = $('.guest-wreath', app);
  c.style.setProperty('--u', `${Math.min(innerWidth * .62, 260) / 105}px`);
  fitText(c);
  setTimeout(() => { const r = c.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, { count: 100, sparkles: 50, power: .9 }); }, 700);
  $('[data-go]', app).onclick = () => { save({ guestSeen: true }); afterReveal(); };
}

/* ---------------- mudança na corrente ---------------- */
function changeScreen() {
  const { person } = data;
  const why = {
    exclusao: 'A pessoa que você tinha tirado não vai mais participar.',
    saiu_da_dinamica: 'A pessoa que você tinha tirado não vai mais participar da dinâmica.',
    inclusao: 'Uma nova pessoa entrou na brincadeira, e o sorteio precisou de um ajuste.',
    novo_sorteio: 'Houve um ajuste no sorteio.',
  }[person.change_reason] || 'Houve um ajuste no sorteio.';
  app.innerHTML = `<div class="screen screen-center"><div class="msg-box reveal-up">
    <div class="msg-star">${star()}</div>
    <span class="caps">Amigo Gratidão</span>
    <h1 class="display gold-text">Uma pequena mudança</h1>
    <p>${esc(why)}</p>
    <p>${person.status === 'refazer' ? 'Que tal sortear de novo agora?' : 'Seu amigo gratidão mudou. Vamos descobrir quem é?'}</p>
    <button class="btn btn-gold" data-go>${person.status === 'refazer' ? 'Sortear de novo' : 'Descobrir'}</button>
  </div></div>`;
  $('[data-go]', app).onclick = () => drawScreen();
}

/* ---------------- 2. sorteio ---------------- */
async function drawScreen() {
  const { person, event } = data;
  app.innerHTML = `<div class="screen draw-screen">
    <header class="draw-head reveal-up">
      <span class="caps">Amigo Gratidão</span>
      <h1 class="display gold-text">Hora do sorteio</h1>
      <p class="muted">${esc(event.friend_text || 'Escolha um presente com carinho e, na reunião, conte o que você admira nessa pessoa.')}</p>
    </header>
    <div class="draw-stage reveal-up d2"></div>
    <div class="draw-cta reveal-up d3">
      <button class="hold" data-hold>
        <svg class="hold-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/></svg>
        <span class="hold-in">${star()}<b>Segure</b><small>para sortear</small></span>
      </button>
      <p class="hold-help muted">Mantenha o dedo pressionado</p>
    </div>
  </div>`;
  const ctl = createDraw($('.draw-stage', app), { names: new Array(10) });
  ctl.idle();
  const btn = $('[data-hold]', app);
  holdButton(btn, 1300, async () => {
    $('.draw-cta', app).classList.add('gone');
    $('.draw-head', app).classList.add('dim');
    const req = rpc('gr_invite_draw', { p_token: token }).then((r) => { friend = r.friend; return r; });
    try {
      const { result } = await ctl.spin(req);
      data.person.status = 'sorteou';
      revealScreen(result);
    } catch (e) {
      toast(e.message, { err: true, ms: 7000 });
      $('.draw-cta', app).classList.remove('gone');
      $('.draw-head', app).classList.remove('dim');
      btn.classList.remove('held');
      setTimeout(() => load(), 2500);
    }
  });
}

/* ---------------- 3. revelação ---------------- */
function revealScreen(result) {
  const { event } = data;
  const f = result.friend;
  const gift = money(event.gift_value);
  const stage = $('.draw-screen', app);
  stage.classList.add('revealed');
  const info = document.createElement('div');
  info.className = 'reveal-info';
  info.innerHTML = `
    <p class="reveal-full reveal-up">${esc(f.full_name)}${f.team ? ` · <span>${esc(f.team)}</span>` : ''}</p>
    <p class="reveal-secret reveal-up d1">🤫 Guarde segredo até a reunião!</p>
    ${gift ? `<p class="reveal-gift reveal-up d2">Presente de até <b class="gold-text">${esc(gift)}</b>${event.gift_reference ? `<br><small>${esc(event.gift_reference)}</small>` : ''}</p>` : ''}
    <button class="btn btn-gold reveal-up d3" data-next>Continuar</button>`;
  stage.append(info);
  save({ revealed: true });
  setTimeout(() => rain({ count: 90 }), 400);
  $('[data-next]', info).onclick = () => afterReveal();
}

/* ---------------- 4. esse ano eu fui grata por… ---------------- */
function afterReveal() {
  const { person } = data;
  if (!person.in_draw || person.moments > 0 || local.momentsLater) return summary();
  const grata = g(person, 'grata', 'grato');
  app.innerHTML = `<div class="screen screen-center"><div class="msg-box reveal-up">
    <div class="photo-cta-ring"><div class="ring-gold"><div class="avatar" style="--s:120px">📷</div></div></div>
    <span class="caps">Último passo</span>
    <h1 class="display gold-text">Esse ano eu fui ${grata} por…</h1>
    <p>Na reunião, quando chegar a sua vez, você conta pelo que foi ${grata} neste ano, e suas fotos aparecem no telão.</p>
    <p>Escolha uma foto e complete a frase. Pode ser uma pessoa, uma conquista, um momento especial. <b>Não precisa ter a ver com o seu amigo gratidão.</b></p>
    <button class="btn btn-gold" data-add>Adicionar minha gratidão</button>
    <button class="link-btn" data-later>Faço depois</button>
  </div></div>`;
  $('[data-add]', app).onclick = () => openAddMoment({
    auth: { token }, person, count: person.moments || 0,
    onAdded: () => { person.moments = (person.moments || 0) + 1; },
    onClose: (added) => { if (added) summary(); },
  });
  $('[data-later]', app).onclick = () => { save({ momentsLater: true }); summary(); };
}

/* ---------------- 5. resumo / convite virtual ---------------- */
async function summary() {
  const { person, event } = data;
  if (person.in_draw && person.status === 'sorteou' && !friend) {
    // reabriu o convite: busca o amigo de novo (não muda o sorteio)
    try { friend = (await rpc('gr_invite_draw', { p_token: token })).friend; } catch { /* */ }
  }
  renderInvite(app, {
    mode: 'personal', person, event, token, friend,
    url: personalUrl(SITE_URL, token),
    auth: { token },
    onDraw: () => (person.status === 'aguardando' ? drawScreen() : changeScreen()),
  });
  scrollTo({ top: 0 });
}

load();
