// Gerador de convites para impressão (A4, papel couché).
// Modo "a5": cartão A5 dobrado ao meio, frente e verso (2 páginas A4 deitadas por convite).
// Modo "a6": cartão A6 com dobra cruzada, só frente (1 página A4 em pé por convite).
import { SITE_URL } from './config.js';
import { $, $$, esc, toast, personalUrl } from './ui.js';
import { requireSession, admin } from './session.js';
import { panels, fitText } from './card.js';

requireSession();
const app = $('#app');
const params = new URLSearchParams(location.search);
const S = {
  people: [], event: {},
  mode: localStorage.getItem('gr.print.mode') || 'a5',
  marks: localStorage.getItem('gr.print.marks') !== '0',
  sel: new Set(),
  q: '',
};
const U = { a5: 210 / 148.5, a6: 1 }; // mm por unidade do cartão

const pageStyle = document.createElement('style');
document.head.append(pageStyle);

async function boot() {
  app.innerHTML = '<div class="loader"><div class="loader-ring"></div></div>';
  try {
    const st = await admin('gr_admin_state');
    S.event = st.event;
    S.people = st.people.slice().sort((a, b) => a.full_name.localeCompare(b.full_name, 'pt-BR'));
  } catch (e) { app.innerHTML = `<p class="pad">${esc(e.message)}</p>`; return; }
  const ids = (params.get('ids') || '').split(',').filter(Boolean);
  (ids.length ? S.people.filter((p) => ids.includes(p.id)) : S.people).forEach((p) => S.sel.add(p.id));
  shell();
  paint();
}

function shell() {
  app.innerHTML = `
  <aside class="pr-side no-print">
    <a class="pr-back" href="./">← Painel</a>
    <h1 class="display">Imprimir convites</h1>
    <div class="pr-modes" role="radiogroup" aria-label="Formato">
      ${[['a5', 'A5 dobrado ao meio', 'Frente e verso · cada convite usa 1 folha A4 · fica maior e mais elegante', 'Recomendado'],
        ['a6', 'A6 dobra cruzada', 'Só frente · 1 folha A4 por convite · dobra em cruz, ideal se a impressora não faz frente e verso', '']]
        .map(([k, t, d, tag]) => `<label class="pr-mode"><input type="radio" name="mode" value="${k}" ${S.mode === k ? 'checked' : ''}>
          <span><b>${t}${tag ? ` <em>${tag}</em>` : ''}</b><small>${d}</small></span></label>`).join('')}
    </div>
    <label class="switch"><input type="checkbox" data-marks ${S.marks ? 'checked' : ''}><i></i><span>Marcas de dobra</span></label>
    <div class="pr-people">
      <div class="pr-people-head"><b data-count></b><span><button class="linklike" data-all>todas</button> · <button class="linklike" data-none>nenhuma</button></span></div>
      <input class="input" type="search" placeholder="Buscar" data-q>
      <ul data-list></ul>
    </div>
    <button class="btn btn-gold btn-block" data-print>Imprimir</button>
    <details class="pr-help" open><summary>Como imprimir</summary><div data-help></div></details>
  </aside>
  <main class="pr-preview"><div class="sheets" data-sheets></div></main>`;
  $$('[name=mode]', app).forEach((r) => r.onchange = () => { S.mode = r.value; localStorage.setItem('gr.print.mode', S.mode); paint(); });
  $('[data-marks]', app).onchange = (e) => { S.marks = e.target.checked; localStorage.setItem('gr.print.marks', S.marks ? '1' : '0'); paint(); };
  $('[data-q]', app).oninput = (e) => { S.q = e.target.value.toLowerCase(); list(); };
  $('[data-all]', app).onclick = () => { S.people.forEach((p) => S.sel.add(p.id)); list(); paintSheets(); };
  $('[data-none]', app).onclick = () => { S.sel.clear(); list(); paintSheets(); };
  $('[data-print]', app).onclick = () => {
    if (!S.sel.size) return toast('Escolha pelo menos uma pessoa', { err: true });
    window.print();
  };
}

function list() {
  const ul = $('[data-list]', app);
  const vis = S.people.filter((p) => !S.q || `${p.full_name} ${p.name}`.toLowerCase().includes(S.q));
  ul.innerHTML = vis.map((p) => `<li><label class="pr-pp"><input type="checkbox" value="${p.id}" ${S.sel.has(p.id) ? 'checked' : ''}>
    <span>${esc(p.full_name)}${p.in_draw ? '' : ' <em>convidado(a)</em>'}</span></label></li>`).join('');
  $$('input', ul).forEach((c) => c.onchange = () => { c.checked ? S.sel.add(c.value) : S.sel.delete(c.value); count(); paintSheets(); });
  count();
}
function count() {
  const n = S.sel.size;
  $('[data-count]', app).textContent = `${n} ${n === 1 ? 'convite' : 'convites'}`;
  const pages = S.mode === 'a5' ? n * 2 : n;
  $('[data-print]', app).textContent = n ? `Imprimir ${n} ${n === 1 ? 'convite' : 'convites'} (${pages} ${pages === 1 ? 'página' : 'páginas'})` : 'Imprimir';
}

function help() {
  const common = `<li>Papel <b>A4</b>, <b>couché</b> (150–250 g/m²). Na impressora, escolha o tipo de papel “couché/brilhante” ou “cartão”.</li>
    <li>No Chrome: <b>Mais definições</b> → Margens <b>Nenhuma</b>, Escala <b>Padrão (100%)</b> e marque <b>Gráficos de plano de fundo</b>.</li>`;
  $('[data-help]', app).innerHTML = S.mode === 'a5'
    ? `<ol>${common}
        <li>Orientação <b>Paisagem</b> e <b>Frente e verso</b>, virando na <b>borda curta</b>.</li>
        <li>Imprima primeiro <b>1 convite de teste</b>. Se o lado de dentro sair de cabeça para baixo, troque para “borda longa”.</li>
        <li>Sem frente e verso automático: imprima as páginas ímpares, recoloque as folhas na bandeja e imprima as pares.</li>
        <li>Dobre ao meio, com a capa (o nome) para fora. Use uma régua ou a unha para vincar.</li></ol>`
    : `<ol>${common}
        <li>Orientação <b>Retrato</b>, só frente.</li>
        <li>Dobre ao meio na <b>horizontal</b>, com a impressão para fora (a parte de cima vai para trás).</li>
        <li>Depois dobre ao meio na <b>vertical</b>, fechando como um livro com a capa (o nome) por fora.</li></ol>`;
}

function paint() {
  const land = S.mode === 'a5';
  pageStyle.textContent = `@page{size:A4 ${land ? 'landscape' : 'portrait'};margin:0}`;
  document.documentElement.style.setProperty('--pu', `${U[S.mode]}mm`);
  help();
  list();
  paintSheets();
}

let paintToken = 0;
async function paintSheets() {
  const my = ++paintToken;
  const box = $('[data-sheets]', app);
  const people = S.people.filter((p) => S.sel.has(p.id));
  const mark = (cls) => S.marks ? `<i class="fm ${cls}"></i>` : '';
  box.className = `sheets m-${S.mode}`;
  box.innerHTML = people.map((p, i) => {
    const ps = panels({ person: { ...p, note: p.invite_note }, event: S.event, url: personalUrl(SITE_URL, p.invite_token), token: p.invite_token });
    if (S.mode === 'a5') {
      return `<div class="sheet-label no-print">${i + 1}. ${esc(p.full_name)} · <b>lado de fora</b></div>
        <div class="sw land"><section class="sheet land">${ps.back}${ps.cover}${mark('fm-v fm-top')}${mark('fm-v fm-bot')}</section></div>
        <div class="sheet-label no-print">${i + 1}. ${esc(p.full_name)} · <b>lado de dentro</b> (verso da mesma folha)</div>
        <div class="sw land"><section class="sheet land">${ps.left}${ps.right}</section></div>`;
    }
    return `<div class="sheet-label no-print">${i + 1}. ${esc(p.full_name)}</div>
      <div class="sw port"><section class="sheet port">
        <div class="q q-tl r180">${ps.cover}</div><div class="q q-tr r180">${ps.back}</div>
        <div class="q q-bl">${ps.left}</div><div class="q q-br">${ps.right}</div>
        ${mark('fm-v fm-top')}${mark('fm-v fm-bot')}${mark('fm-h fm-l')}${mark('fm-h fm-r')}
      </section></div>`;
  }).join('') || '<p class="pr-empty no-print">Nenhuma pessoa selecionada.</p>';
  const btn = $('[data-print]', app);
  btn.disabled = true;
  // mede em tamanho real (sem a escala da prévia) para o ajuste dos nomes valer na impressão
  box.style.setProperty('--k', '1'); box.style.visibility = 'hidden';
  await fitText(box);
  if (my !== paintToken) return;
  box.style.removeProperty('--k'); box.style.visibility = '';
  btn.disabled = false;
}

boot();
