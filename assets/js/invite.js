// Convite virtual: resumo do evento, presença, foto, presente, agenda e o amigo gratidão.
import { esc, escBr, h, g, dateParts, countdown, money, toast, $, $$ } from './ui.js';
import { rpc, files } from './api.js';
import { foldedCardHTML, mountFolded } from './card.js';
import { divider, bauble, star, leafIcon } from './ornaments.js';
import { downloadIcs, googleUrl, outlookUrl } from './calendar.js';
import { openPhoto } from './photo.js';
import { burst, rain } from './fx.js';

const LOGO = new URL('../img/abbott-branco.svg', import.meta.url).href;

/**
 * ctx = {
 *   mode: 'personal' | 'group', person, event, url (link pessoal p/ QR), token,
 *   auth: {token} | {key, person}, onDraw() (pessoal: ir para o sorteio), onSwitch() (grupo: trocar pessoa)
 * }
 */
export function renderInvite(root, ctx) {
  const { person, event, mode } = ctx;
  const d = dateParts(event);
  const gift = money(event.gift_value);
  const sched = (event.schedule || []).map((s) => `<li><span class="t">${esc(s.time)}</span><span><b>${esc(s.title)}</b>${s.place ? `<small>${esc(s.place)}</small>` : ''}</span></li>`).join('');
  const pageUrl = ctx.url;

  root.innerHTML = `
  <div class="inv">
    <div class="baubles" aria-hidden="true">
      <span class="bb b1">${bauble({ color: 'ruby', seed: 2 })}</span>
      <span class="bb b2">${bauble({ color: 'gold', seed: 3 })}</span>
      <span class="bb b3">${bauble({ color: 'emerald', seed: 4 })}</span>
      <span class="bb b4">${bauble({ color: 'silver', seed: 5 })}</span>
    </div>
    <header class="inv-hero">
      <div class="caps reveal-up">${esc(event.title || 'Reunião de Fechamento')} · ${esc(event.year || '')}</div>
      <h1 class="inv-name script gold-text shine reveal-up d1">${esc(person.name)}</h1>
      <p class="inv-lead reveal-up d2">${g(person, 'você é nossa convidada especial', 'você é nosso convidado especial')}</p>
      <div class="inv-div reveal-up d3">${divider({ seed: 9, palette: 'dark', width: 240 })}</div>
      <div class="countdown reveal-up d4" data-cd></div>
      ${mode === 'group' ? `<button class="link-btn inv-switch reveal-up d5" data-switch>Não é ${g(person, 'a', 'o')} ${esc(person.name)}? Trocar</button>` : ''}
    </header>

    <section class="inv-cardwrap reveal-up d5" aria-label="Convite">
      ${foldedCardHTML({ person, event, url: mode === 'personal' ? pageUrl : null, token: ctx.token })}
    </section>

    <div class="inv-todo" data-todo></div>

    <section class="tile reveal-up" data-tile="rsvp">
      <h2 class="tile-h">Você vem?</h2>
      <p class="tile-sub">Confirme sua presença para prepararmos tudo com carinho.</p>
      <div class="rsvp">
        <button class="rsvp-b" data-rsvp="sim"><span class="ic">✓</span>Sim, estarei lá!</button>
        <button class="rsvp-b no" data-rsvp="nao"><span class="ic">×</span>Não poderei ir</button>
      </div>
      <p class="rsvp-msg" data-rsvp-msg></p>
    </section>

    <section class="tile reveal-up" data-tile="photo">
      <div class="photo-row">
        <div class="ring-gold photo-ring"><div class="avatar" style="--s:96px" data-photo>${esc(person.name.slice(0, 1))}</div></div>
        <div>
          <h2 class="tile-h">Sua foto</h2>
          <p class="tile-sub" data-photo-sub></p>
          <button class="btn btn-gold btn-sm" data-photo-btn></button>
        </div>
      </div>
    </section>

    <section class="tile reveal-up" data-tile="when">
      <div class="when-date">
        <span class="wd">${esc(d.weekday)}</span>
        <span class="dd display gold-text">${d.day}</span>
        <span class="mm">${esc(d.month)} · ${d.year}</span>
      </div>
      <ul class="sched">${sched}</ul>
      ${event.location ? `<p class="loc">${leafIcon({ color: '#6fb59a' })}<span>${esc(event.location)}</span></p>` : ''}
      <div class="cal">
        <span class="caps">Adicionar à agenda</span>
        <div class="cal-b">
          <button class="btn btn-light btn-sm" data-cal="ics">Celular / Outlook</button>
          <a class="btn btn-light btn-sm" target="_blank" rel="noopener" href="${esc(googleUrl(event, pageUrl))}">Google Agenda</a>
          <a class="btn btn-light btn-sm" target="_blank" rel="noopener" href="${esc(outlookUrl(event, pageUrl))}">Outlook 365</a>
        </div>
      </div>
    </section>

    <section class="tile tile-dress reveal-up" data-tile="dress">
      <div class="dress-swatch" aria-hidden="true"><i></i><i></i><i></i></div>
      <div>
        <span class="caps">Traje</span>
        <h2 class="tile-h">${esc(event.dress_code || 'Venha de verde')}</h2>
        ${event.dress_note ? `<p class="tile-sub">${esc(event.dress_note)}</p>` : ''}
      </div>
    </section>

    ${person.in_draw ? `
    <section class="tile tile-friend reveal-up" data-tile="friend"></section>
    <section class="tile reveal-up" data-tile="gift">
      <span class="caps">Presente do Amigo Gratidão</span>
      ${gift || event.gift_reference || event.gift_note ? `
        ${gift ? `<div class="gift-val"><small>até</small> <b class="display gold-text">${esc(gift)}</b></div>` : ''}
        ${event.gift_reference ? `<p class="gift-ref">${escBr(event.gift_reference)}</p>` : ''}
        ${event.gift_link ? `<a class="btn btn-light btn-sm" href="${esc(event.gift_link)}" target="_blank" rel="noopener">Ver referência</a>` : ''}
        ${event.gift_note ? `<p class="tile-sub">${escBr(event.gift_note)}</p>` : ''}
      ` : '<p class="tile-sub">O valor e as sugestões de presente aparecem aqui em breve. Fique de olho!</p>'}
      ${event.friend_text ? `<p class="gift-how">${escBr(event.friend_text)}</p>` : ''}
    </section>` : `
    <section class="tile tile-guest reveal-up" data-tile="guest">
      <span class="guest-star">${star()}</span>
      <h2 class="tile-h">${g(person, 'Convidada especial', 'Convidado especial')}</h2>
      ${person.note ? `<p class="guest-note">${escBr(person.note)}</p>` : ''}
      <p class="tile-sub">Desta vez você não participa do sorteio do Amigo Gratidão, mas vai acompanhar de pertinho cada revelação.</p>
    </section>`}

    <footer class="inv-foot">
      <div class="inv-div">${divider({ seed: 4, palette: 'dark', width: 200, berries: false })}</div>
      <p>Com carinho,</p>
      <p class="script hosts gold-text">${esc(event.hosts || '')}</p>
      <img src="${LOGO}" alt="Abbott" class="foot-logo">
    </footer>
  </div>`;

  // contagem regressiva
  countdown($('[data-cd]', root), event);
  // cartão dobrado
  mountFolded($('.fold', root));
  // agenda
  $('[data-cal="ics"]', root).onclick = () => downloadIcs(event, pageUrl);
  // trocar pessoa (grupo)
  const sw = $('[data-switch]', root);
  if (sw) sw.onclick = () => ctx.onSwitch && ctx.onSwitch();

  // ---------- presença ----------
  const rsvpMsg = $('[data-rsvp-msg]', root);
  const paintRsvp = () => {
    $$('[data-rsvp]', root).forEach((b) => b.classList.toggle('on', b.dataset.rsvp === person.rsvp));
    rsvpMsg.textContent = person.rsvp === 'sim' ? 'Que alegria! Estamos te esperando 💚'
      : person.rsvp === 'nao' ? 'Que pena! Se mudar de ideia, é só voltar aqui.' : '';
  };
  paintRsvp();
  $$('[data-rsvp]', root).forEach((b) => b.addEventListener('click', async () => {
    const v = b.dataset.rsvp === person.rsvp ? null : b.dataset.rsvp;
    const old = person.rsvp;
    person.rsvp = v; paintRsvp(); paintTodo();
    try {
      if (ctx.auth.token) await rpc('gr_invite_rsvp', { p_token: ctx.auth.token, p_rsvp: v });
      else await rpc('gr_group_rsvp', { p_key: ctx.auth.key, p_id: ctx.auth.person, p_rsvp: v });
      if (v === 'sim') { const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, { count: 120, power: .9 }); }
    } catch (e) { person.rsvp = old; paintRsvp(); paintTodo(); toast(e.message, { err: true }); }
  }));

  // ---------- foto ----------
  const photoEl = $('[data-photo]', root);
  const photoBtn = $('[data-photo-btn]', root);
  const photoSub = $('[data-photo-sub]', root);
  let photoUrl = null;
  const paintPhoto = () => {
    if (photoUrl) photoEl.innerHTML = `<img src="${esc(photoUrl)}" alt="Sua foto">`;
    photoSub.textContent = person.has_photo
      ? 'Ela vai aparecer no telão durante a dinâmica. Quer trocar?'
      : 'Envie uma foto sua: ela vai aparecer no telão durante a dinâmica.';
    photoBtn.textContent = person.has_photo ? 'Trocar foto' : 'Enviar foto';
    root.querySelector('[data-tile="photo"]').classList.toggle('need', !person.has_photo);
  };
  paintPhoto();
  const openP = () => openPhoto({
    auth: ctx.auth, current: photoUrl,
    onDone: (url) => { photoUrl = url; person.has_photo = true; paintPhoto(); paintTodo(); },
  });
  photoBtn.onclick = openP;
  const loadPhotos = files({ action: 'photos', ...ctx.auth }).then((r) => {
    if (r.me) { photoUrl = r.me; paintPhoto(); }
    return r;
  }).catch(() => ({}));

  // ---------- pendências ----------
  const todo = $('[data-todo]', root);
  function paintTodo() {
    const items = [];
    if (!person.has_photo) items.push(`<button class="todo" data-go="photo"><span class="todo-ic">📸</span><span><b>Falta a sua foto</b><small>É rapidinho e deixa a dinâmica ainda mais especial.</small></span></button>`);
    if (!person.rsvp) items.push(`<button class="todo" data-go="rsvp"><span class="todo-ic">💌</span><span><b>Confirme sua presença</b><small>Conta pra gente se você vem.</small></span></button>`);
    if (mode === 'personal' && person.in_draw && ['aguardando', 'refazer', 'alterado'].includes(person.status) && event.draw_open) {
      items.unshift(`<button class="todo gold" data-go="draw"><span class="todo-ic">🎁</span><span><b>${person.status === 'aguardando' ? 'Descubra seu amigo gratidão' : 'Seu amigo gratidão mudou'}</b><small>Toque para fazer o sorteio.</small></span></button>`);
    }
    todo.innerHTML = items.join('');
    $$('[data-go]', todo).forEach((b) => b.onclick = () => {
      const go = b.dataset.go;
      if (go === 'photo') openP();
      else if (go === 'draw') ctx.onDraw && ctx.onDraw();
      else root.querySelector(`[data-tile="${go}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }
  paintTodo();

  // ---------- amigo gratidão ----------
  const ft = root.querySelector('[data-tile="friend"]');
  if (ft) {
    if (mode === 'group') {
      ft.innerHTML = `<span class="caps">Amigo Gratidão</span>
        <h2 class="tile-h">Quem você tirou?</h2>
        <p class="tile-sub">O seu amigo gratidão é revelado pelo <b>QR code do seu convite impresso</b>. Aponte a câmera do celular para ele 🤫</p>`;
    } else if (person.status === 'sorteou' && ctx.friend) {
      const f = ctx.friend;
      ft.innerHTML = `<span class="caps">Seu amigo gratidão</span>
        <button class="secret" data-secret aria-label="Mostrar meu amigo gratidão">
          <span class="secret-in">
            <span class="secret-front"><span class="lock">🤫</span><b>Toque para ver</b><small>Confira se ninguém está olhando</small></span>
            <span class="secret-back">
              <span class="secret-ph" data-fph>${star()}</span>
              <span class="script secret-name">${esc(f.name)}</span>
              <small>${esc(f.full_name)}</small>
            </span>
          </span>
        </button>
        <p class="tile-sub">Escolha o presente com carinho e guarde segredo até a reunião!</p>`;
      const sec = $('[data-secret]', ft);
      sec.onclick = () => {
        sec.classList.toggle('open');
        if (sec.classList.contains('open')) { const r = sec.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, { count: 60, sparkles: 30, power: .7 }); }
      };
      loadPhotos.then((r) => { if (r.friend) $('[data-fph]', ft).innerHTML = `<img src="${esc(r.friend)}" alt="">`; });
    } else if (!event.draw_open && person.status === 'aguardando') {
      ft.innerHTML = `<span class="caps">Amigo Gratidão</span><h2 class="tile-h">O sorteio abre em breve</h2><p class="tile-sub">Volte por este mesmo QR code para descobrir quem você tirou.</p>`;
    } else {
      ft.innerHTML = `<span class="caps">Amigo Gratidão</span>
        <h2 class="tile-h">${person.status === 'aguardando' ? 'Ainda falta o seu sorteio' : 'Houve uma mudança no sorteio'}</h2>
        <p class="tile-sub">${person.status === 'aguardando' ? 'Descubra agora quem você vai presentear.' : 'Faça o sorteio de novo para ver quem é o seu amigo gratidão agora.'}</p>
        <button class="btn btn-gold" data-draw>Fazer o sorteio</button>`;
      $('[data-draw]', ft).onclick = () => ctx.onDraw && ctx.onDraw();
    }
  }
  return { openPhoto: openP };
}

export function showError(root, { title = 'Ops!', text, action } = {}) {
  root.innerHTML = `<div class="screen screen-center"><div class="msg-box reveal-up">
    <div class="msg-star">${star()}</div>
    <h1 class="display gold-text">${esc(title)}</h1>
    <p>${text || ''}</p>${action || ''}</div></div>`;
}
