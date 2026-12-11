// Página do link do grupo: /convite/#chave
import { rpc } from './api.js';
import { SITE_URL } from './config.js';
import { $, $$, esc, initials, dateParts, countdown, g, groupUrl } from './ui.js';
import { ambient } from './fx.js';
import { divider, star, bauble } from './ornaments.js';
import { renderInvite, showError } from './invite.js';

const app = $('#app');
ambient($('#fx'));

const key = (decodeURIComponent(location.hash.slice(1)) || new URLSearchParams(location.search).get('g') || '').trim();
const PKEY = `gr.g.${key}`;
let list = null;

window.addEventListener('hashchange', () => location.reload());

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

async function load() {
  app.innerHTML = '<div class="loader"><div class="loader-ring"></div><p class="muted">Carregando…</p></div>';
  if (!key) return showError(app, { title: 'Link incompleto', text: 'Abra o link exatamente como foi enviado no grupo.' });
  try {
    list = await rpc('gr_group_list', { p_key: key });
  } catch (e) {
    return showError(app, { title: e.code === 'P0002' ? 'Link inválido' : 'Ops!', text: e.code === 'P0002' ? 'Este link não é mais válido. Peça o link atualizado à organização.' : esc(e.message), action: '<button class="btn btn-gold" onclick="location.reload()">Tentar de novo</button>' });
  }
  const chosen = localStorage.getItem(PKEY);
  if (chosen && list.people.some((p) => p.id === chosen)) return open(chosen);
  picker();
}

function picker() {
  const ev = list.event;
  const d = dateParts(ev);
  app.innerHTML = `<div class="inv">
    <div class="baubles" aria-hidden="true">
      <span class="bb b1">${bauble({ color: 'ruby', seed: 2 })}</span><span class="bb b2">${bauble({ color: 'gold', seed: 3 })}</span>
      <span class="bb b3">${bauble({ color: 'emerald', seed: 4 })}</span><span class="bb b4">${bauble({ color: 'silver', seed: 5 })}</span>
    </div>
    <header class="inv-hero">
      <div class="caps reveal-up">${esc(ev.title || 'Reunião de Fechamento')} · ${esc(ev.year || '')}</div>
      <h1 class="inv-theme display gold-text shine reveal-up d1">${esc(ev.theme || 'Gratidão')}</h1>
      <p class="inv-lead reveal-up d2">${esc(d.weekday)}, ${d.day} de ${esc(d.month)} · ${esc(d.time)}</p>
      <div class="inv-div reveal-up d3">${divider({ seed: 9, palette: 'dark', width: 240 })}</div>
      <div class="countdown reveal-up d4" data-cd></div>
    </header>
    <section class="tile pick reveal-up d5">
      <h2 class="tile-h">Encontre o seu nome</h2>
      <p class="tile-sub">Para ver o seu convite, confirmar presença e adicionar a sua gratidão do ano.</p>
      <input class="input pick-search" type="search" placeholder="Digite seu nome" autocomplete="off" aria-label="Buscar nome">
      <ul class="pick-list" role="list"></ul>
    </section>
  </div>`;
  countdown($('[data-cd]', app), ev);
  const ul = $('.pick-list', app);
  const paint = (q = '') => {
    const nq = norm(q);
    const items = list.people.filter((p) => !nq || norm(`${p.full_name} ${p.name}`).includes(nq));
    ul.innerHTML = items.map((p, i) => `<li style="--i:${i}"><button class="pick-b" data-id="${p.id}">
      <span class="avatar" style="--s:42px">${esc(initials(p.full_name))}</span>
      <span class="pick-n"><b>${esc(p.name)}</b><small>${esc(p.full_name)}</small></span>
      ${p.moments ? '<span class="pick-ok" title="Gratidão adicionada">✓</span>' : ''}
    </button></li>`).join('') || '<li class="muted pick-none">Nenhum nome encontrado.</li>';
    $$('.pick-b', ul).forEach((b) => b.onclick = () => confirmWho(b.dataset.id));
  };
  paint();
  $('.pick-search', app).addEventListener('input', (e) => paint(e.target.value));
}

function confirmWho(id) {
  const p = list.people.find((x) => x.id === id);
  const back = document.createElement('div');
  back.className = 'modal-back night-modal';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
    <div class="who-modal">
      <div class="ring-gold" style="width:92px;margin:0 auto 14px"><div class="avatar" style="--s:86px">${esc(initials(p.full_name))}</div></div>
      <p class="who-q">Você é<br><b>${esc(p.full_name)}</b>?</p>
      <div class="who-b">
        <button class="btn btn-gold" data-yes>Sim, sou eu</button>
        <button class="btn btn-ghost" data-no>Voltar</button>
      </div>
    </div></div>`;
  document.body.append(back);
  requestAnimationFrame(() => back.classList.add('in'));
  const close = () => { back.classList.remove('in'); setTimeout(() => back.remove(), 250); };
  back.querySelector('[data-no]').onclick = close;
  back.onclick = (e) => { if (e.target === back) close(); };
  back.querySelector('[data-yes]').onclick = () => { localStorage.setItem(PKEY, id); close(); open(id); };
}

async function open(id) {
  app.innerHTML = '<div class="loader"><div class="loader-ring"></div><p class="muted">Abrindo seu convite…</p></div>';
  let r;
  try { r = await rpc('gr_group_get', { p_key: key, p_id: id }); } catch (e) {
    localStorage.removeItem(PKEY);
    return picker();
  }
  document.title = `${r.person.name} · ${r.event.theme || 'Gratidão'}`;
  renderInvite(app, {
    mode: 'group', person: r.person, event: r.event,
    url: groupUrl(SITE_URL, key),
    auth: { key, person: id },
    onSwitch: () => { localStorage.removeItem(PKEY); picker(); scrollTo({ top: 0 }); },
  });
  scrollTo({ top: 0 });
}

load();
