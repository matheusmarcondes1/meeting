// Painel do organizador: /painel/
import { rpc } from './api.js';
import { SITE_URL } from './config.js';
import { $, $$, esc, h, toast, copy, modal, confirmDialog, initials, dateParts, countdown, g, money, personalUrl, groupUrl, sleep } from './ui.js';
import { getSession, setSession, clearSession, admin, adminFiles, signedUrls } from './session.js';
import { uploadSigned } from './api.js';
import { qrSvg } from './qr.js';
import { panels, fitText } from './card.js';
import { mountMoments } from './moments.js';
import { openPrivate } from './private-screen.js';
import { star, divider } from './ornaments.js';
import { burst } from './fx.js';

const app = $('#app');
const S = { st: null, tab: sessionStorage.getItem('gr.tab') || 'inicio', q: '', filter: 'todas', spoil: false };
const byId = (id) => S.st.people.find((p) => p.id === id);
const inDraw = () => S.st.people.filter((p) => p.in_draw);

const STATUS = {
  convidado: ['Convidado', 'st-guest'],
  aguardando: ['Ainda não sorteou', 'st-wait'],
  sorteou: ['Sorteou', 'st-ok'],
  alterado: ['Amigo alterado: precisa ver', 'st-warn'],
  refazer: ['Precisa sortear de novo', 'st-warn'],
};
const REASON = { exclusao: 'pessoa excluída', saiu_da_dinamica: 'pessoa saiu da dinâmica', inclusao: 'nova pessoa entrou', novo_sorteio: 'novo sorteio de outra pessoa' };
const LOGK = {
  sorteio: 'fez o sorteio', ajuste: 'teve o amigo ajustado', refazer: 'precisa sortear de novo', inclusao: 'foi incluída',
  exclusao: 'foi excluída', saiu_da_dinamica: 'saiu da dinâmica', entrou_na_dinamica: 'entrou na dinâmica', novo_sorteio: 'tirou novamente', reviu: 'reviu o amigo na tela privada',
};
const statusLabel = (p) => {
  const [t, c] = STATUS[p.status] || ['—', ''];
  return `<span class="pill ${c}">${p.status === 'convidado' ? g(p, 'Convidada', 'Convidado') : t}</span>`;
};
const avatar = (p, s = 40) => `<span class="avatar" style="--s:${s}px">${esc(initials(p.full_name))}</span>`;
const nMoments = (p) => (p.moments || []).length;
const fmtTime = (t) => t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

/* =================================================================== login */
function loginView(msg) {
  document.body.className = 'night';
  app.innerHTML = `<div class="screen screen-center"><form class="login reveal-up">
    <div class="msg-star">${star()}</div>
    <span class="caps">Organização</span>
    <h1 class="display gold-text">Painel</h1>
    <p class="muted">Reunião de Fechamento · Gratidão</p>
    <input class="input" type="password" placeholder="Senha" autocomplete="current-password" required aria-label="Senha">
    <button class="btn btn-gold btn-block">Entrar</button>
    ${msg ? `<p class="login-err">${esc(msg)}</p>` : ''}
  </form></div>`;
  const f = $('form', app);
  $('input', f).focus();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('button', f); btn.disabled = true;
    try {
      const r = await rpc('gr_admin_login', { p_password: $('input', f).value });
      setSession(r.session);
      const next = new URLSearchParams(location.search).get('next');
      if (next && /^[a-z0-9_-]+\.html(\?.*)?$/i.test(next)) location.href = next; else boot();
    } catch (err) { loginView(err.message); }
  };
}

/* =================================================================== dados */
async function refresh() {
  S.st = await admin('gr_admin_state');
}

async function boot() {
  if (!getSession()) return loginView();
  document.body.className = 'adm';
  app.innerHTML = '<div class="loader"><div class="loader-ring"></div></div>';
  try { await refresh(); } catch (e) { if (!getSession()) return loginView(); app.innerHTML = `<p class="pad">${esc(e.message)}</p>`; return; }
  shell();
  render();
}

/* =================================================================== estrutura */
const TABS = [['inicio', 'Início'], ['pessoas', 'Pessoas'], ['evento', 'Evento e presente'], ['sorteio', 'Sorteio'], ['apresentacao', 'Apresentação'], ['conta', 'Conta']];

function shell() {
  const ev = S.st.event;
  app.innerHTML = `
  <header class="adm-top">
    <div class="adm-brand">
      <span class="adm-star">${star()}</span>
      <div><b>${esc(ev.title || 'Reunião de Fechamento')} ${esc(ev.year || '')}</b><small>Painel do organizador · ${esc(ev.theme || 'Gratidão')}</small></div>
    </div>
    <div class="adm-cd" data-cd></div>
    <nav class="adm-actions">
      <a class="btn btn-gold btn-sm" href="imprimir.html" target="_blank">Imprimir convites</a>
      <a class="btn btn-light btn-sm" href="apresentacao.html" target="_blank">Apresentação</a>
      <button class="btn btn-light btn-sm" data-refresh title="Atualizar">↻</button>
    </nav>
  </header>
  <nav class="adm-tabs" role="tablist">${TABS.map(([k, t]) => `<button role="tab" data-tab="${k}">${t}</button>`).join('')}</nav>
  <main class="adm-main" data-main></main>`;
  countdown($('[data-cd]', app), ev);
  $$('[data-tab]', app).forEach((b) => b.onclick = () => { S.tab = b.dataset.tab; sessionStorage.setItem('gr.tab', S.tab); render(); });
  $('[data-refresh]', app).onclick = async () => { await reload(); toast('Dados atualizados'); };
}

async function reload() { await refresh(); render(); }

function render() {
  $$('[data-tab]', app).forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === S.tab));
  const main = $('[data-main]', app);
  main.innerHTML = '';
  main.className = `adm-main tab-${S.tab}`;
  ({ inicio: viewHome, pessoas: viewPeople, evento: viewEvent, sorteio: viewDraw, apresentacao: viewSlides, conta: viewAccount }[S.tab] || viewHome)(main);
}

/* =================================================================== início */
function viewHome(main) {
  const P = S.st.people, D = inDraw();
  const opened = P.filter((p) => p.opened_at).length;
  const yes = P.filter((p) => p.rsvp === 'sim').length, no = P.filter((p) => p.rsvp === 'nao').length;
  const told = D.filter((p) => nMoments(p)).length;
  const drawn = D.filter((p) => p.receiver_id).length;
  const ch = S.st.chain || {};
  const attention = P.filter((p) => p.status === 'alterado' || p.status === 'refazer');
  const noMoments = D.filter((p) => !nMoments(p));
  const gurl = groupUrl(SITE_URL, S.st.group_key);
  const ring = (v, t) => { const pct = t ? v / t : 0; return `<svg class="kpi-ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/><circle class="bar" cx="18" cy="18" r="15.9" style="stroke-dasharray:${(pct * 100).toFixed(1)} 100"/></svg>`; };
  main.innerHTML = `
  <section class="kpis">
    <div class="kpi">${ring(opened, P.length)}<div><b>${opened}<small>/${P.length}</small></b><span>abriram o convite</span></div></div>
    <div class="kpi">${ring(yes, P.length)}<div><b>${yes}<small>/${P.length}</small></b><span>confirmaram presença${no ? ` · ${no} não vão` : ''}</span></div></div>
    <div class="kpi">${ring(told, D.length)}<div><b>${told}<small>/${D.length}</small></b><span>contaram a gratidão do ano</span></div></div>
    <div class="kpi">${ring(drawn, D.length)}<div><b>${drawn}<small>/${D.length}</small></b><span>já sortearam</span></div></div>
    <div class="kpi kpi-chain ${ch.fechado ? 'ok' : ''}"><span class="kpi-ic">${ch.fechado ? '◎' : '∿'}</span><div><b>${ch.fechado ? 'Laço fechado' : `${ch.correntes_abertas ?? 0} ${ch.correntes_abertas === 1 ? 'corrente aberta' : 'correntes abertas'}`}</b>
      <span>${ch.fechado ? `${ch.tamanho_laco} pessoas em um único laço` : `faltam ${D.length - drawn} sorteios para fechar o laço`}${ch.ok === false ? ' · ⚠ verificar' : ''}</span></div></div>
  </section>

  <div class="grid2">
    <section class="card">
      <h2>Precisa de atenção</h2>
      ${attention.length ? `<ul class="att">${attention.map((p) => `<li>${avatar(p, 34)}<span><b>${esc(p.full_name)}</b><small>${p.status === 'refazer' ? 'precisa sortear de novo' : 'amigo alterado, ainda não viu'} · ${esc(REASON[p.change_reason || p.redo_reason] || '')}</small></span>
        <button class="btn btn-sm" data-priv="${p.id}">Tela privada</button></li>`).join('')}</ul>
        <p class="hint">Peça para a pessoa abrir o QR code do convite de novo, ou use a tela privada aqui no computador.</p>` : '<p class="hint ok-hint">Tudo certo com o sorteio. ✓</p>'}
      ${noMoments.length ? `<h3>Ainda sem “Esse ano eu fui grato(a) por…” (${noMoments.length})</h3><div class="chips">${noMoments.map((p) => `<button class="chip" data-moments="${p.id}">${esc(p.name)}</button>`).join('')}</div>
        <button class="btn btn-ghost btn-sm" data-copy-moments>Copiar lembrete para o grupo</button>` : '<p class="hint ok-hint">Todos da dinâmica já contaram a gratidão do ano. ✓</p>'}
    </section>

    <section class="card">
      <h2>Link do grupo</h2>
      <p class="hint">Um único link para todas: cada pessoa escolhe o próprio nome, confirma presença e adiciona a gratidão do ano (foto + frase). Ele não revela o amigo gratidão.</p>
      <div class="linkbox"><code>${esc(gurl)}</code><button class="btn btn-sm" data-copy="${esc(gurl)}">Copiar</button></div>
      <div class="row-btns">
        <button class="btn btn-gold btn-sm" data-copy-msg>Copiar mensagem para o WhatsApp</button>
        <a class="btn btn-ghost btn-sm" href="${esc(gurl)}" target="_blank">Abrir</a>
        <button class="btn btn-ghost btn-sm" data-group-qr>QR code</button>
        <button class="link-btn" data-reset-key>Gerar novo link</button>
      </div>
    </section>
  </div>

  <section class="card">
    <h2>Atividade recente</h2>
    ${S.st.log.length ? `<ul class="log">${S.st.log.slice(0, 25).map((l) => `<li><time>${fmtTime(l.at)}</time><span><b>${esc(l.person_name || '—')}</b> ${esc(LOGK[l.kind] || l.kind)}${l.detail && l.detail.via ? ` <small>(${l.detail.via === 'convite' ? 'pelo QR code' : 'no painel'})</small>` : ''}${l.detail && l.detail.motivo ? ` <small>(${esc(REASON[l.detail.motivo] || l.detail.motivo)})</small>` : ''}</span></li>`).join('')}</ul>` : '<p class="hint">Nada ainda. Assim que as pessoas abrirem os convites, a atividade aparece aqui.</p>'}
  </section>`;

  $$('[data-priv]', main).forEach((b) => b.onclick = () => privateFlow(byId(b.dataset.priv), byId(b.dataset.priv).status === 'refazer' ? 'reveal' : 'reveal'));
  $$('[data-moments]', main).forEach((b) => b.onclick = () => momentsFor(byId(b.dataset.moments)));
  $$('[data-copy]', main).forEach((b) => b.onclick = async () => { await copy(b.dataset.copy); toast('Link copiado'); });
  const cm = $('[data-copy-msg]', main);
  cm.onclick = async () => { await copy(groupMessage()); toast('Mensagem copiada. É só colar no grupo!'); };
  const cp = $('[data-copy-moments]', main);
  if (cp) cp.onclick = async () => { await copy(momentsReminder(noMoments)); toast('Lembrete copiado'); };
  $('[data-group-qr]', main).onclick = () => qrModal('Link do grupo', gurl);
  $('[data-reset-key]', main).onclick = async () => {
    if (!await confirmDialog({ title: 'Gerar um novo link do grupo?', body: '<p>O link atual deixa de funcionar. Use só se o link vazou para fora do time.</p>', ok: 'Gerar novo link', danger: true })) return;
    await admin('gr_admin_group_key_reset'); await reload(); toast('Novo link gerado. Envie de novo no grupo.');
  };
}

function groupMessage() {
  const ev = S.st.event, d = dateParts(ev);
  return `🎄✨ *${ev.title || 'Reunião de Fechamento'} ${ev.year || ''} · ${ev.theme || 'Gratidão'}* ✨🎄

Chegou o convite online da nossa reunião de fechamento! 💚

Pelo link abaixo, encontre o seu nome e confirme presença.

📸 Na dinâmica do Amigo Gratidão, cada pessoa conta pelo que foi grata este ano. Pelo mesmo link, escolha uma foto e complete a frase “Esse ano eu fui grato(a) por…”. Na sua vez, ela aparece no telão!

👉 ${groupUrl(SITE_URL, S.st.group_key)}

📅 ${d.weekday[0].toUpperCase() + d.weekday.slice(1)}, ${d.day} de ${d.month} · ${d.time}
${(ev.schedule || []).map((s) => `• ${s.time}: ${s.title}${s.place ? ` (${s.place})` : ''}`).join('\n')}
💚 ${ev.dress_code || 'Venha de verde'}

O seu amigo gratidão você descobre pelo QR code do convite impresso. 🤫`;
}
function momentsReminder(list) {
  return `📸 Falta pouco! Ainda não recebemos a gratidão do ano de: ${list.map((p) => p.name).join(', ')}.

É rapidinho: abra o link, escolha o seu nome, escolha uma foto e complete a frase “Esse ano eu fui grato(a) por…” 💚
👉 ${groupUrl(SITE_URL, S.st.group_key)}`;
}

/* =================================================================== pessoas */
function viewPeople(main) {
  main.innerHTML = `
  <div class="toolbar">
    <input class="input search" type="search" placeholder="Buscar pessoa" value="${esc(S.q)}" aria-label="Buscar">
    <select class="select filter" aria-label="Filtro">
      ${[['todas', 'Todas'], ['dinamica', 'Na dinâmica'], ['convidados', 'Fora da dinâmica'], ['semgratidao', 'Sem gratidão do ano'], ['naosorteou', 'Ainda não sortearam'], ['atencao', 'Precisam de atenção'], ['naoabriu', 'Não abriram o convite'], ['sempresenca', 'Sem confirmação']].map(([k, t]) => `<option value="${k}" ${S.filter === k ? 'selected' : ''}>${t}</option>`).join('')}
    </select>
    <span class="grow"></span>
    <button class="btn btn-ghost btn-sm" data-bulk>+ Várias pessoas</button>
    <button class="btn btn-sm" data-add>+ Pessoa</button>
  </div>
  <div class="people" data-list></div>`;
  const list = $('[data-list]', main);
  const paint = () => {
    const nq = S.q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const F = {
      todas: () => true, dinamica: (p) => p.in_draw, convidados: (p) => !p.in_draw, semgratidao: (p) => p.in_draw && !nMoments(p),
      naosorteou: (p) => p.in_draw && !p.receiver_id, atencao: (p) => p.status === 'alterado' || p.status === 'refazer',
      naoabriu: (p) => !p.opened_at, sempresenca: (p) => !p.rsvp,
    }[S.filter];
    const rows = S.st.people.filter((p) => F(p) && (!nq || `${p.full_name} ${p.nickname || ''}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(nq)));
    list.innerHTML = `<div class="prow phead"><span></span><span>Nome</span><span>Dinâmica</span><span>Convite</span><span>Presença</span><span>Sorteio</span><span></span></div>` +
      rows.map((p) => `<div class="prow" data-id="${p.id}">
        ${p.in_draw ? `<button class="pav" data-act="moments" title="Gratidão do ano: ${nMoments(p)} ${nMoments(p) === 1 ? 'foto' : 'fotos'}">${avatar(p, 44)}${nMoments(p) ? `<i class="pav-n">${nMoments(p)}</i>` : '<i class="pav-add">+</i>'}</button>` : `<span class="pav">${avatar(p, 44)}</span>`}
        <div class="pname"><b>${esc(p.full_name)}</b><small>${esc(p.name)}${p.team ? ` · ${esc(p.team)}` : ''}${p.notes ? ` · <em>${esc(p.notes)}</em>` : ''}</small></div>
        <label class="switch" title="Participa do Amigo Gratidão"><input type="checkbox" data-act="draw" ${p.in_draw ? 'checked' : ''}><i></i></label>
        <div class="pcell">${p.confirmed_at ? `<span class="dot ok"></span>confirmou<small>${fmtTime(p.confirmed_at)}</small>` : p.opened_at ? `<span class="dot mid"></span>abriu<small>${fmtTime(p.opened_at)}</small>` : '<span class="dot"></span><span class="muted">não abriu</span>'}</div>
        <div class="pcell">${p.rsvp === 'sim' ? '<span class="pill st-ok">Vai</span>' : p.rsvp === 'nao' ? '<span class="pill st-no">Não vai</span>' : '<span class="muted">—</span>'}</div>
        <div class="pcell">${statusLabel(p)}</div>
        <div class="pmenu"><button class="btn btn-ghost btn-sm" data-act="menu" aria-label="Ações">•••</button></div>
      </div>`).join('') + (rows.length ? '' : '<p class="hint pad">Ninguém por aqui com esse filtro.</p>');
    $$('.prow[data-id]', list).forEach((row) => {
      const p = byId(row.dataset.id);
      const mb = $('[data-act="moments"]', row);
      if (mb) mb.onclick = () => momentsFor(p);
      $('[data-act="draw"]', row).onchange = (e) => toggleDraw(p, e.target.checked, e.target);
      $('[data-act="menu"]', row).onclick = (e) => personMenu(p, e.currentTarget);
      $('.pname', row).onclick = () => editPerson(p);
    });
  };
  paint();
  $('.search', main).oninput = (e) => { S.q = e.target.value; paint(); };
  $('.filter', main).onchange = (e) => { S.filter = e.target.value; paint(); };
  $('[data-add]', main).onclick = () => editPerson(null);
  $('[data-bulk]', main).onclick = bulkAdd;
}

function personMenu(p, anchor) {
  document.querySelector('.menu-pop')?.remove();
  const url = personalUrl(SITE_URL, p.invite_token);
  const items = [
    ['edit', '✎', 'Editar'],
    ['link', '🔗', 'Copiar link pessoal (QR)'],
    ['qr', '▦', 'Mostrar QR code'],
    ...(p.in_draw ? [['moments', '📷', `Gratidão do ano (${nMoments(p)} ${nMoments(p) === 1 ? 'foto' : 'fotos'})`]] : []),
    ['print', '🖨', 'Imprimir só este convite'],
    ...(p.in_draw ? [['sep'], ['reveal', '👁', p.receiver_id ? 'Rever amigo (tela privada)' : 'Sortear aqui (tela privada)'], ['redraw', '🎲', 'Tirar novamente (tela privada)']] : []),
    ['sep'], ['del', '🗑', 'Excluir pessoa'],
  ];
  const pop = h(`<div class="menu-pop" role="menu">${items.map(([k, i, t]) => k === 'sep' ? '<hr>' : `<button role="menuitem" data-k="${k}" class="${k === 'del' ? 'danger' : ''}"><span>${i}</span>${t}</button>`).join('')}</div>`);
  document.body.append(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.top = `${Math.min(r.bottom + 6 + scrollY, scrollY + innerHeight - pop.offsetHeight - 10)}px`;
  pop.style.left = `${Math.max(10, r.right - pop.offsetWidth)}px`;
  const off = (e) => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('pointerdown', off, true); } };
  setTimeout(() => document.addEventListener('pointerdown', off, true));
  pop.onclick = async (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (!k) return;
    pop.remove(); document.removeEventListener('pointerdown', off, true);
    if (k === 'edit') editPerson(p);
    if (k === 'link') { await copy(url); toast('Link pessoal copiado'); }
    if (k === 'qr') qrModal(p.full_name, url);
    if (k === 'moments') momentsFor(p);
    if (k === 'print') window.open(`imprimir.html?ids=${p.id}`, '_blank');
    if (k === 'reveal') privateFlow(p, 'reveal');
    if (k === 'redraw') privateFlow(p, 'redraw');
    if (k === 'del') deletePerson(p);
  };
}

function qrModal(title, url) {
  const m = modal(`<button class="modal-x" data-close>×</button>
    <h3 class="modal-title">${esc(title)}</h3>
    <div class="qr-big">${qrSvg(url, { quiet: 2, bg: '#fff' })}</div>
    <div class="linkbox"><code>${esc(url)}</code></div>
    <div class="modal-actions"><a class="btn btn-ghost btn-sm" href="${esc(url)}" target="_blank">Abrir</a><button class="btn btn-sm" data-c>Copiar link</button></div>`);
  $('[data-c]', m.el).onclick = async () => { await copy(url); toast('Link copiado'); };
}

/** "Esse ano eu fui grata por…" de uma pessoa: ver, adicionar, editar a frase e apagar. */
function momentsFor(p) {
  let changed = false;
  const m = modal(`<button class="modal-x" data-close aria-label="Fechar">×</button>
    <span class="caps mo-caps">Gratidão do ano</span>
    <h3 class="modal-title">${esc(p.full_name)}</h3>
    <p class="modal-sub">Fotos e frases que aparecem no telão na vez de ${esc(p.name)}, antes de revelar o amigo gratidão.</p>
    <div data-moments></div>`, { cls: 'night-modal mo-admin', onClose: () => { if (changed) reload(); } });
  mountMoments($('[data-moments]', m.el), {
    auth: { session: getSession(), person: p.id }, person: p,
    onChange: (n) => { if (n !== nMoments(p)) changed = true; },
  });
}

async function toggleDraw(p, on, input) {
  const msg = on
    ? '<p>A pessoa entra no sorteio. Se todas já tiverem sorteado, uma pessoa terá o amigo ajustado para abrir espaço no laço.</p>'
    : `<p>${esc(p.name)} sai do Amigo Gratidão. ${p.receiver_id || p.giver_id ? 'Quem tinha tirado essa pessoa passa a presentear o amigo dela, mantendo o laço único.' : ''}</p>`;
  if (!await confirmDialog({ title: on ? `Colocar ${p.name} na dinâmica?` : `Tirar ${p.name} da dinâmica?`, body: msg, ok: on ? 'Colocar' : 'Tirar' })) { input.checked = !on; return; }
  try {
    const r = await admin('gr_admin_person_save', { p_person: { id: p.id, in_draw: on } });
    await reload();
    afterAffected(r.affected);
  } catch (e) { input.checked = !on; toast(e.message, { err: true }); }
}

function afterAffected(list) {
  if (list && list.length) {
    modal(`<h3 class="modal-title">Laço ajustado</h3>
      <div class="modal-body"><p>Para manter um único laço, o amigo gratidão de <b>${list.map(esc).join('</b> e <b>')}</b> foi atualizado.</p>
      <p>Peça para ${list.length > 1 ? 'elas abrirem' : 'ela abrir'} o QR code do convite de novo (ou use a tela privada) para ver o novo amigo.</p></div>
      <div class="modal-actions"><button class="btn btn-sm" data-close>Entendi</button></div>`);
  }
}

function editPerson(p) {
  const isNew = !p;
  p = p || { full_name: '', nickname: '', team: '', gender: 'f', in_draw: true, notes: '', invite_note: '' };
  const m = modal(`<button class="modal-x" data-close>×</button>
    <h3 class="modal-title">${isNew ? 'Nova pessoa' : esc(p.full_name)}</h3>
    <form class="form-grid">
      <div class="field span2"><label>Nome completo</label><input class="input" name="full_name" required value="${esc(p.full_name)}"></div>
      <div class="field"><label>Nome no convite (apelido)</label><input class="input" name="nickname" value="${esc(p.nickname || '')}" placeholder="primeiro nome"></div>
      <div class="field"><label>Tratamento</label><select class="select" name="gender"><option value="f" ${p.gender !== 'm' ? 'selected' : ''}>Querida / convidada</option><option value="m" ${p.gender === 'm' ? 'selected' : ''}>Querido / convidado</option></select></div>
      <div class="field"><label>Linha / área</label><input class="input" name="team" value="${esc(p.team || '')}" list="teams"></div>
      <div class="field"><label>Amigo Gratidão</label><label class="switch big"><input type="checkbox" name="in_draw" ${p.in_draw ? 'checked' : ''}><i></i><span>participa do sorteio</span></label></div>
      <div class="field span2"><label>Recado no convite <small>(aparece no convite impresso e online; ideal para quem não participa)</small></label><textarea class="textarea" name="invite_note" rows="2">${esc(p.invite_note || '')}</textarea></div>
      <div class="field span2"><label>Observações internas <small>(só no painel)</small></label><input class="input" name="notes" value="${esc(p.notes || '')}"></div>
      <datalist id="teams"><option value="Cephea"><option value="Encantor"><option value="Supervisão"><option value="Produção"></datalist>
      <div class="modal-actions span2"><button type="button" class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-sm">${isNew ? 'Adicionar' : 'Salvar'}</button></div>
    </form>`);
  const f = $('form', m.el);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const body = Object.fromEntries(fd.entries());
    body.in_draw = f.in_draw.checked;
    if (!isNew) body.id = p.id;
    try {
      const r = await admin('gr_admin_person_save', { p_person: body });
      m.close(); await reload();
      toast(isNew ? 'Pessoa adicionada' : 'Alterações salvas');
      afterAffected(r.affected);
    } catch (err) { toast(err.message, { err: true }); }
  };
}

function bulkAdd() {
  const m = modal(`<button class="modal-x" data-close>×</button>
    <h3 class="modal-title">Adicionar várias pessoas</h3>
    <p class="modal-sub">Uma pessoa por linha. Opcional: <code>Nome completo; Apelido; Linha</code></p>
    <textarea class="textarea" rows="10" placeholder="Maria da Silva Santos; Maria; Cephea&#10;Joana Souza"></textarea>
    <label class="switch big" style="margin-top:10px"><input type="checkbox" checked data-draw><i></i><span>participam do Amigo Gratidão</span></label>
    <div class="modal-actions"><button class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-sm" data-go>Adicionar</button></div>`);
  $('[data-go]', m.el).onclick = async () => {
    const rows = $('textarea', m.el).value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [full_name, nickname, team] = l.split(/[;\t]/).map((x) => (x || '').trim());
      return { full_name, nickname, team, in_draw: $('[data-draw]', m.el).checked };
    });
    if (!rows.length) return;
    try {
      const r = await admin('gr_admin_people_bulk', { p_rows: rows });
      m.close(); await reload(); toast(`${r.inserted} pessoas adicionadas`); afterAffected(r.affected);
    } catch (e) { toast(e.message, { err: true }); }
  };
}

async function deletePerson(p) {
  const chain = p.receiver_id && p.giver_id
    ? `<p>Quem tirou ${esc(p.name)} passa a presentear quem ${esc(p.name)} tinha tirado: o laço continua único.</p>`
    : p.giver_id ? `<p>Quem tirou ${esc(p.name)} vai precisar sortear de novo.</p>` : '';
  if (!await confirmDialog({ title: `Excluir ${p.full_name}?`, body: `<p>A pessoa sai da lista, do sorteio e da apresentação. As fotos de gratidão dela também são apagadas.</p>${chain}`, ok: 'Excluir', danger: true })) return;
  try {
    const r = await admin('gr_admin_person_delete', { p_id: p.id });
    const paths = [...(r.paths || []), r.photo_path].filter(Boolean);
    if (paths.length) adminFiles({ action: 'admin-remove', paths: [...new Set(paths)] }).catch(() => { });
    await reload();
    toast('Pessoa excluída');
    afterAffected(r.affected);
  } catch (e) { toast(e.message, { err: true }); }
}

async function privateFlow(p, mode) {
  if (mode === 'redraw') {
    const all = inDraw().every((x) => x.receiver_id);
    const ok = await confirmDialog({
      title: `Tirar novamente para ${p.name}?`,
      body: `<p>Vai abrir a <b>tela privada</b>: ${esc(p.name)} confirma que é ${g(p, 'ela', 'ele')} e faz o sorteio de novo, com animação, aqui no computador.</p>
        ${p.receiver_id ? '<p>O amigo atual será trocado por outra pessoa.</p>' : ''}
        ${all && p.receiver_id ? '<p class="warn-box">Todas as pessoas já sortearam: para manter o laço único, outras <b>2 pessoas</b> terão o amigo ajustado e precisarão ver o novo resultado pelo QR code.</p>' : ''}`,
      ok: 'Abrir tela privada',
    });
    if (!ok) return;
  }
  const r = await openPrivate({ mode, person: p });
  await reload();
  afterAffected(r.affected);
}

/* =================================================================== evento */
const EVENT_FIELDS = [
  ['Informações', [
    ['title', 'Título', 'input'], ['year', 'Ano', 'input'], ['theme', 'Tema', 'input'], ['teams', 'Linhas / equipes (aparece no convite)', 'input'],
    ['date', 'Data', 'date'], ['start', 'Início', 'time'], ['end', 'Fim (para a agenda)', 'time'], ['location', 'Local', 'input', 2],
  ]],
  ['Convite', [
    ['hosts', 'Quem convida (assinatura)', 'input', 2], ['invite_intro', 'Abertura do convite', 'textarea', 2],
    ['invite_message', 'Mensagem', 'textarea', 2], ['back_quote', 'Frase do verso do convite', 'textarea', 2],
    ['dress_code', 'Traje', 'input'], ['dress_note', 'Detalhe do traje', 'input'],
  ]],
  ['Presente do Amigo Gratidão', [
    ['gift_value', 'Valor (ex.: 50)', 'input'], ['gift_link', 'Link de referência', 'input'],
    ['gift_reference', 'Referência / sugestões', 'textarea', 2], ['gift_note', 'Observação', 'textarea', 2],
    ['friend_text', 'Como funciona a dinâmica (texto do sorteio)', 'textarea', 2],
  ]],
];

function viewEvent(main) {
  const ev = structuredClone(S.st.event);
  ev.schedule = ev.schedule || [];
  if (ev.back_quote == null) ev.back_quote = 'Gratidão é reconhecer que nada do que construímos é feito sozinho.';
  main.innerHTML = `<div class="ev-layout">
    <form class="ev-form">
      ${EVENT_FIELDS.map(([title, fields]) => `<section class="card"><h2>${title}</h2><div class="form-grid">
        ${fields.map(([k, label, type, span]) => `<div class="field ${span ? 'span2' : ''}"><label>${label}</label>${type === 'textarea'
          ? `<textarea class="textarea" name="${k}" rows="3">${esc(ev[k] || '')}</textarea>`
          : `<input class="input" name="${k}" type="${type === 'input' ? 'text' : type}" value="${esc(ev[k] || '')}">`}</div>`).join('')}
        ${title === 'Informações' ? `<div class="field span2"><label>Programação</label><div class="sched-ed" data-sched></div><button type="button" class="btn btn-ghost btn-sm" data-add-s>+ Item</button></div>` : ''}
        ${title.startsWith('Presente') ? `<p class="hint span2">Placeholders nos textos: <code>{nome}</code>. O valor aparece no convite impresso e no online; o resto, só online.</p>` : ''}
      </div></section>`).join('')}
      <div class="savebar"><span class="hint" data-dirty></span><button class="btn" data-save>Salvar alterações</button></div>
    </form>
    <aside class="ev-preview">
      <div class="prev-head"><b>Prévia do convite</b><select class="select" data-prev-person>${S.st.people.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
      <div class="prev-panels" data-prev></div>
    </aside>
  </div>`;
  const form = $('.ev-form', main);
  const schedEl = $('[data-sched]', main);
  const paintSched = () => {
    schedEl.innerHTML = ev.schedule.map((s, i) => `<div class="sched-row" data-i="${i}">
      <input class="input" placeholder="Horário" value="${esc(s.time)}" data-k="time">
      <input class="input" placeholder="Atividade" value="${esc(s.title)}" data-k="title">
      <input class="input" placeholder="Lugar" value="${esc(s.place || '')}" data-k="place">
      <button type="button" class="btn btn-ghost btn-sm" data-rm aria-label="Remover">×</button></div>`).join('');
    $$('.sched-row', schedEl).forEach((row) => {
      const i = Number(row.dataset.i);
      $$('[data-k]', row).forEach((inp) => inp.oninput = () => { ev.schedule[i][inp.dataset.k] = inp.value; dirty(); });
      $('[data-rm]', row).onclick = () => { ev.schedule.splice(i, 1); paintSched(); dirty(); };
    });
  };
  paintSched();
  $('[data-add-s]', main).onclick = () => { ev.schedule.push({ time: '', title: '', place: '' }); paintSched(); dirty(); };
  let t;
  const preview = () => {
    const pid = $('[data-prev-person]', main).value;
    const p = byId(pid) || S.st.people[0];
    if (!p) return;
    const ps = panels({ person: { ...p, note: p.invite_note }, event: ev, url: personalUrl(SITE_URL, p.invite_token), token: p.invite_token });
    const box = $('[data-prev]', main);
    box.innerHTML = ps.cover + ps.left + ps.right + ps.back;
    fitText(box);
  };
  const dirty = () => { $('[data-dirty]', main).textContent = 'Alterações não salvas'; clearTimeout(t); t = setTimeout(preview, 250); };
  form.addEventListener('input', (e) => { if (e.target.name) { ev[e.target.name] = e.target.value; dirty(); } });
  $('[data-prev-person]', main).onchange = preview;
  preview();
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await admin('gr_admin_event_save', { p_data: ev, p_draw_open: null, p_starter: null });
      await reload(); toast('Evento salvo. O convite online já mostra as novidades.');
    } catch (err) { toast(err.message, { err: true }); }
  };
}

/* =================================================================== sorteio */
function chainOrder() {
  const D = inDraw();
  const recv = new Map(D.map((p) => [p.id, p.receiver_id]));
  const hasGiver = new Set(D.filter((p) => p.receiver_id).map((p) => p.receiver_id));
  const seen = new Set();
  const order = [];
  const walk = (start) => { let c = start; while (c && !seen.has(c) && byId(c)) { seen.add(c); order.push(byId(c)); c = recv.get(c); } };
  const starter = S.st.starter_id && byId(S.st.starter_id)?.in_draw ? S.st.starter_id : null;
  if (starter) {
    // num laço aberto, começa pelo início da corrente de quem começa
    walk(starter);
  }
  D.filter((p) => !hasGiver.has(p.id)).forEach((p) => walk(p.id));
  D.forEach((p) => walk(p.id));
  return order;
}

function viewDraw(main) {
  const D = inDraw();
  const ch = S.st.chain || {};
  const groups = { aguardando: [], sorteou: [], alterado: [], refazer: [] };
  D.forEach((p) => (groups[p.status] || (groups[p.status] = [])).push(p));
  const starter = S.st.starter_id ? byId(S.st.starter_id) : null;
  main.innerHTML = `
  <div class="grid2">
    <section class="card">
      <h2>Sorteio</h2>
      <label class="switch big"><input type="checkbox" data-open ${S.st.draw_open ? 'checked' : ''}><i></i><span>Sorteio liberado pelo QR code</span></label>
      <p class="hint">Desligado, quem abrir o convite vê "o sorteio abre em breve" (o resto do convite continua funcionando).</p>
      <div class="chain-status ${ch.fechado ? 'ok' : ''}">
        <b>${ch.fechado ? `◎ Laço fechado com ${ch.tamanho_laco} pessoas` : `∿ ${ch.correntes_abertas ?? 0} corrente(s) aberta(s)`}</b>
        <span>${ch.ok === false ? '⚠ Há algo estranho no laço: fale com o suporte.' : 'Cada sorteio liga as correntes; o último fecha um único laço com todo mundo.'}</span>
      </div>
    </section>
    <section class="card">
      <h2>Quem começa a dinâmica</h2>
      <p class="hint">A apresentação começa por essa pessoa e segue o laço até voltar a ela.</p>
      <div class="row-btns">
        <select class="select" data-starter><option value="">(escolher)</option>${D.map((p) => `<option value="${p.id}" ${S.st.starter_id === p.id ? 'selected' : ''}>${esc(p.full_name)}</option>`).join('')}</select>
        <button class="btn btn-ghost btn-sm" data-rand>Sortear quem começa</button>
      </div>
      ${starter ? `<p class="starter">${avatar(starter, 36)} <b>${esc(starter.full_name)}</b> abre a dinâmica</p>` : ''}
    </section>
  </div>
  <section class="card">
    <h2>Situação de cada pessoa</h2>
    <div class="status-cols">
      ${[['aguardando', 'Ainda não sortearam'], ['sorteou', 'Já sortearam'], ['alterado', 'Amigo alterado'], ['refazer', 'Precisam sortear de novo']].map(([k, t]) => `
        <div><h3>${t} <span class="count">${groups[k].length}</span></h3>
        <div class="chips">${groups[k].map((p) => `<span class="chip">${esc(p.name)}</span>`).join('') || '<span class="muted">—</span>'}</div></div>`).join('')}
    </div>
  </section>
  <section class="card spoiler ${S.spoil ? 'on' : ''}">
    <div class="spoiler-head"><h2>O laço</h2><button class="btn btn-ghost btn-sm" data-spoil>${S.spoil ? 'Ocultar' : 'Mostrar (contém spoilers!)'}</button></div>
    <div data-chain></div>
  </section>`;
  $('[data-open]', main).onchange = async (e) => { await admin('gr_admin_event_save', { p_data: null, p_draw_open: e.target.checked, p_starter: null }); await reload(); toast(e.target.checked ? 'Sorteio liberado' : 'Sorteio pausado'); };
  $('[data-starter]', main).onchange = async (e) => { await admin('gr_admin_event_save', { p_data: null, p_draw_open: null, p_starter: e.target.value || '00000000-0000-0000-0000-000000000000' }); await reload(); };
  $('[data-rand]', main).onclick = async () => { const p = D[Math.floor(Math.random() * D.length)]; await admin('gr_admin_event_save', { p_data: null, p_draw_open: null, p_starter: p.id }); await reload(); toast(`${p.name} começa a dinâmica!`); };
  $('[data-spoil]', main).onclick = async () => {
    if (!S.spoil && !await confirmDialog({ title: 'Mostrar o laço?', body: '<p>Você vai ver quem tirou quem (inclusive o seu amigo, se você participa).</p>', ok: 'Mostrar' })) return;
    S.spoil = !S.spoil; render();
  };
  if (S.spoil) $('[data-chain]', main).innerHTML = chainDiagram();
}

function chainDiagram() {
  const order = chainOrder();
  const n = order.length;
  if (!n) return '<p class="hint">Ninguém na dinâmica ainda.</p>';
  const R = 300, C = 380;
  const pos = order.map((p, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return { p, x: C + Math.cos(a) * R, y: C + Math.sin(a) * R, a }; });
  const idx = new Map(order.map((p, i) => [p.id, i]));
  const arcs = pos.map((s, i) => {
    const rid = s.p.receiver_id; if (!rid || !idx.has(rid)) return '';
    const t = pos[idx.get(rid)];
    const adjacent = idx.get(rid) === (i + 1) % n;
    const sweep = adjacent ? `A${R} ${R} 0 0 1` : 'L';
    // encurta um pouco para não cobrir os círculos
    const k = 26 / Math.hypot(t.x - s.x, t.y - s.y);
    const sx = s.x + (t.x - s.x) * k, sy = s.y + (t.y - s.y) * k, tx = t.x - (t.x - s.x) * k, ty = t.y - (t.y - s.y) * k;
    return `<path d="M${sx.toFixed(1)} ${sy.toFixed(1)} ${sweep} ${tx.toFixed(1)} ${ty.toFixed(1)}" marker-end="url(#arr)"/>`;
  }).join('');
  const nodes = pos.map(({ p, x, y, a }) => {
    const lx = C + Math.cos(a) * (R + 50), ly = C + Math.sin(a) * (R + 50);
    return `<g><circle cx="${x}" cy="${y}" r="24" fill="#0b3a2e" stroke="#cfa851" stroke-width="2"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" fill="#f3dfa2" font-size="14" font-weight="700">${esc(initials(p.full_name))}</text>
      <text x="${lx}" y="${ly + 4}" text-anchor="middle" font-size="14" fill="#2f2a27">${esc(p.name)}</text></g>`;
  }).join('');
  return `<svg class="chain-svg" viewBox="0 0 760 760"><defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#b48a35"/></marker></defs>
    <g fill="none" stroke="#cfa851" stroke-width="2">${arcs}</g>${nodes}</svg>
    <ol class="chain-list">${order.map((p) => `<li><b>${esc(p.name)}</b> → ${p.receiver_id ? esc(byId(p.receiver_id)?.name || '?') : '<span class="muted">ainda não sorteou</span>'}</li>`).join('')}</ol>`;
}

/* =================================================================== apresentação */
const KIND = { abertura: ['✦', 'Abertura (automática)'], titulo: ['❝', 'Slide de título'], reflexao: ['?', 'Slide de reflexão'], video: ['▶', 'Vídeo do YouTube'], dinamica: ['🎁', 'Amigo Gratidão (automática)'], encerramento: ['✧', 'Encerramento (automático)'], pdf: ['PDF', 'PDF'], pptx: ['PPT', 'PowerPoint'], imagem: ['IMG', 'Imagem'] };

function viewSlides(main) {
  const B = S.st.blocks;
  main.innerHTML = `
  <section class="card">
    <div class="spoiler-head"><h2>Roteiro da apresentação</h2><a class="btn btn-gold btn-sm" href="apresentacao.html" target="_blank">▶ Abrir apresentação</a></div>
    <p class="hint">Arraste ou use as setas para ordenar. Os blocos automáticos são montados com o laço do sorteio e as fotos de gratidão de cada pessoa.</p>
    <ol class="blocks" data-blocks>
      ${B.map((b, i) => `<li class="block ${b.enabled ? '' : 'off'}" data-id="${b.id}" draggable="true">
        <span class="bk-ic k-${b.kind}">${KIND[b.kind]?.[0] || '•'}</span>
        <div class="bk-main">
          <input class="input bk-title" value="${esc(b.title)}" ${['abertura', 'dinamica', 'encerramento'].includes(b.kind) ? '' : ''} aria-label="Título">
          <small>${KIND[b.kind]?.[1] || b.kind}${b.size_bytes ? ` · ${(b.size_bytes / 1048576).toFixed(1)} MB` : ''}</small>
          ${b.kind === 'titulo' ? `<div class="bk-extra"><input class="input" data-sub placeholder="Subtítulo" value="${esc(b.subtitle || '')}">
            <select class="select" data-person><option value="">(sem pessoa)</option>${S.st.people.map((p) => `<option value="${p.id}" ${b.person_id === p.id ? 'selected' : ''}>${esc(p.full_name)}</option>`).join('')}</select></div>` : ''}
          ${b.kind === 'reflexao' ? `<div class="bk-extra one"><textarea class="input" data-sub rows="2" placeholder="Pergunta central">${esc(b.subtitle || '')}</textarea>
            <div class="bk-photos" data-photos>${(b.photos || []).map((p) => `<span class="bk-ph" data-path="${esc(p)}"><img alt=""><button type="button" data-rmph title="Tirar foto">×</button></span>`).join('')}
              <label class="btn btn-ghost btn-sm bk-addph">+ Fotos<input type="file" accept="image/*" multiple hidden data-addph></label></div></div>` : ''}
          ${b.kind === 'video' ? `<div class="bk-extra one"><input class="input" data-sub type="url" placeholder="Link do YouTube (ex.: https://www.youtube.com/watch?v=…)" value="${esc(b.subtitle || '')}"></div>` : ''}
        </div>
        <label class="switch" title="Mostrar na apresentação"><input type="checkbox" data-on ${b.enabled ? 'checked' : ''}><i></i></label>
        <div class="bk-move"><button class="btn btn-ghost btn-sm" data-up ${i === 0 ? 'disabled' : ''}>↑</button><button class="btn btn-ghost btn-sm" data-down ${i === B.length - 1 ? 'disabled' : ''}>↓</button></div>
        ${['pdf', 'pptx', 'imagem', 'titulo', 'reflexao', 'video'].includes(b.kind) ? '<button class="btn btn-ghost btn-sm" data-del title="Excluir">🗑</button>' : '<span></span>'}
      </li>`).join('')}
    </ol>
    <div class="drop" data-drop>
      <b>Solte aqui arquivos PowerPoint (.pptx), PDF ou imagens</b>
      <span>ou</span>
      <label class="btn btn-sm">Escolher arquivos<input type="file" multiple accept=".pptx,.pdf,image/*" hidden data-file></label>
      <button class="btn btn-ghost btn-sm" data-title>+ Slide de título</button>
      <button class="btn btn-ghost btn-sm" data-reflexao>+ Slide de reflexão</button>
      <button class="btn btn-ghost btn-sm" data-video>+ Vídeo do YouTube</button>
      <div class="up-list" data-uplist></div>
    </div>
    <p class="hint">Dica: o PowerPoint aparece fiel na maioria dos casos. Se alguma fonte ou efeito ficar diferente, exporte como PDF (Arquivo → Exportar → PDF) e envie o PDF, que fica idêntico.</p>
  </section>`;
  const ul = $('[data-blocks]', main);
  const thumbs = $$('.bk-ph', ul);
  if (thumbs.length) signedUrls(thumbs.map((t) => t.dataset.path), 3600).then((urls) => thumbs.forEach((t) => { const u = urls[t.dataset.path]; if (u) $('img', t).src = u; })).catch(() => { });
  const ids = () => $$('.block', ul).map((li) => li.dataset.id);
  const saveOrder = async (arr) => { await admin('gr_admin_blocks_order', { p_ids: arr }); await reload(); };
  $$('.block', ul).forEach((li) => {
    const id = li.dataset.id;
    const b = S.st.blocks.find((x) => x.id === id);
    $('.bk-title', li).onchange = (e) => admin('gr_admin_block_save', { p_block: { id, title: e.target.value } }).then(() => toast('Título salvo'));
    $('[data-on]', li).onchange = async (e) => { await admin('gr_admin_block_save', { p_block: { id, enabled: e.target.checked } }); await reload(); };
    const sub = $('[data-sub]', li); if (sub) sub.onchange = (e) => admin('gr_admin_block_save', { p_block: { id, subtitle: e.target.value } }).then(() => toast('Salvo'));
    const phs = $('[data-photos]', li);
    if (phs) {
      const savePhotos = (list) => admin('gr_admin_block_save', { p_block: { id, photos: list } });
      $$('[data-rmph]', phs).forEach((bt) => bt.onclick = async () => {
        const path = bt.parentElement.dataset.path;
        await savePhotos((b.photos || []).filter((x) => x !== path));
        adminFiles({ action: 'admin-remove', paths: [path] }).catch(() => { });
        await reload();
      });
      $('[data-addph]', phs).onchange = async (e) => {
        const list = [...(b.photos || [])];
        for (const file of [...e.target.files]) {
          if (!/^image\//.test(file.type)) { toast(`${file.name}: envie uma imagem`, { err: true }); continue; }
          try {
            const u = await adminFiles({ action: 'admin-upload-url', filename: file.name });
            await uploadSigned(u.path, u.token, file);
            list.push(u.path);
          } catch (err) { toast(`${file.name}: ${err.message}`, { err: true }); }
        }
        await savePhotos(list);
        toast('Fotos salvas');
        await reload();
      };
    }
    const per = $('[data-person]', li); if (per) per.onchange = (e) => admin('gr_admin_block_save', { p_block: { id, person_id: e.target.value } }).then(() => toast('Salvo'));
    $('[data-up]', li).onclick = () => { const a = ids(); const i = a.indexOf(id); [a[i - 1], a[i]] = [a[i], a[i - 1]]; saveOrder(a); };
    $('[data-down]', li).onclick = () => { const a = ids(); const i = a.indexOf(id); [a[i + 1], a[i]] = [a[i], a[i + 1]]; saveOrder(a); };
    const del = $('[data-del]', li);
    if (del) del.onclick = async () => {
      if (!await confirmDialog({ title: `Excluir "${b.title}"?`, ok: 'Excluir', danger: true })) return;
      const r = await admin('gr_admin_block_delete', { p_id: id });
      const gone = [r.path, ...(r.photos || [])].filter(Boolean);
      if (gone.length) adminFiles({ action: 'admin-remove', paths: gone }).catch(() => { });
      await reload();
    };
    li.addEventListener('dragstart', () => li.classList.add('dragging'));
    li.addEventListener('dragend', () => { li.classList.remove('dragging'); saveOrder(ids()); });
  });
  ul.addEventListener('dragover', (e) => {
    e.preventDefault();
    const drag = $('.dragging', ul); if (!drag) return;
    const after = $$('.block:not(.dragging)', ul).find((li) => e.clientY < li.getBoundingClientRect().top + li.offsetHeight / 2);
    after ? ul.insertBefore(drag, after) : ul.append(drag);
  });
  const drop = $('[data-drop]', main);
  const upl = $('[data-uplist]', main);
  const handle = async (fileList) => {
    for (const file of fileList) {
      const ext = file.name.split('.').pop().toLowerCase();
      const kind = ext === 'pdf' ? 'pdf' : ext === 'pptx' ? 'pptx' : /^(jpe?g|png|webp|gif)$/.test(ext) ? 'imagem' : null;
      if (!kind) { toast(`${file.name}: formato não suportado (use .pptx, .pdf ou imagem). Arquivos .ppt antigos: salve como .pptx.`, { err: true, ms: 7000 }); continue; }
      const row = h(`<div class="up"><span>${esc(file.name)}</span><progress max="1" value="0"></progress></div>`);
      upl.append(row);
      try {
        const u = await adminFiles({ action: 'admin-upload-url', filename: file.name });
        await uploadSigned(u.path, u.token, file, (p) => { $('progress', row).value = p; });
        await admin('gr_admin_block_save', { p_block: { kind, title: file.name.replace(/\.[^.]+$/, ''), path: u.path, size_bytes: file.size } });
        row.classList.add('done');
      } catch (e) { row.classList.add('err'); toast(`${file.name}: ${e.message}`, { err: true }); }
    }
    await reload();
  };
  $('[data-file]', main).onchange = (e) => handle([...e.target.files]);
  drop.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); handle([...e.dataTransfer.files]); });
  $('[data-title]', main).onclick = async () => { await admin('gr_admin_block_save', { p_block: { kind: 'titulo', title: 'Novo título', subtitle: '' } }); await reload(); };
  $('[data-reflexao]', main).onclick = async () => { await admin('gr_admin_block_save', { p_block: { kind: 'reflexao', title: 'Para refletir', subtitle: 'Escreva aqui a pergunta central' } }); await reload(); };
  $('[data-video]', main).onclick = async () => { await admin('gr_admin_block_save', { p_block: { kind: 'video', title: 'Vídeo', subtitle: '' } }); await reload(); };
}

/* =================================================================== conta */
function viewAccount(main) {
  main.innerHTML = `<div class="grid2">
    <section class="card"><h2>Trocar senha</h2>
      <form class="form-grid one" data-pw>
        <div class="field"><label>Senha atual</label><input class="input" type="password" name="old" required autocomplete="current-password"></div>
        <div class="field"><label>Nova senha (mín. 8 caracteres)</label><input class="input" type="password" name="new" minlength="8" required autocomplete="new-password"></div>
        <button class="btn btn-sm">Salvar nova senha</button>
      </form>
      <p class="hint">Trocar a senha encerra as sessões abertas em outros computadores.</p>
    </section>
    <section class="card"><h2>Sessão</h2>
      <p class="hint">Este computador fica conectado por 3 semanas. Use "Sair" em computadores compartilhados.</p>
      <button class="btn btn-ghost btn-sm" data-logout>Sair</button>
    </section>
  </div>`;
  $('[data-pw]', main).onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try { await admin('gr_admin_password', { p_old: f.old.value, p_new: f.new.value }); f.reset(); toast('Senha alterada'); } catch (err) { toast(err.message, { err: true }); }
  };
  $('[data-logout]', main).onclick = async () => { try { await admin('gr_admin_logout'); } catch { /* */ } clearSession(); loginView(); };
}

boot();
