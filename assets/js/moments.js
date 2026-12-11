// "Esse ano eu fui grata por…": cada pessoa guarda até 5 momentos (foto + frase) que aparecem no telão na vez dela.
import { modal, esc, escBr, g, toast, sleep, confirmDialog } from './ui.js';
import { files, uploadMoment } from './api.js';
import { burst } from './fx.js';

export const MAX_MOMENTS = 5;
export const MAX_CAPTION = 160;
const OUT = 1600; // maior lado da foto enviada

/** "Esse ano eu fui grata por" / "grato por" */
export const lead = (person) => `Esse ano eu fui ${g(person, 'grata', 'grato')} por`;

async function decode(file) {
  try {
    if ('createImageBitmap' in window) return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch { /* tenta pelo <img> */ }
  return await new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('decode'));
    img.src = url;
  });
}

/** Reduz para no máximo OUT px no maior lado (e gira, se pedido) e devolve um JPEG. */
function toJpeg(src, turns = 0) {
  const w0 = src.width, h0 = src.height;
  const k = Math.min(1, OUT / Math.max(w0, h0));
  const w = Math.round(w0 * k), hh = Math.round(h0 * k);
  const side = turns % 2 === 1;
  const c = document.createElement('canvas');
  c.width = side ? hh : w; c.height = side ? w : hh;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2);
  x.rotate((turns % 4) * Math.PI / 2);
  x.drawImage(src, -w / 2, -hh / 2, w, hh);
  return new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.86));
}

const camIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const galIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="10" r="1.8" fill="currentColor"/><path d="M4 17l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

/**
 * Passo a passo para adicionar um momento.
 * opts: { auth, person, count (quantos já tem), onAdded(moment), onClose(), cls }
 */
export function openAddMoment({ auth, person, count = 0, onAdded, onClose, cls = 'night-modal' } = {}) {
  let src = null, turns = 0, blob = null, previewUrl = null, added = 0;
  const L = lead(person);
  const m = modal(`
    <button class="modal-x" data-close aria-label="Fechar">×</button>
    <div class="mo-step mo-pick">
      <span class="mo-steps">Passo 1 de 2</span>
      <h3 class="modal-title">Escolha uma foto</h3>
      <p class="modal-sub">Uma foto que lembre algo bom deste ano: uma pessoa, um lugar, uma conquista, um momento especial.</p>
      <div class="mo-actions">
        <label class="btn btn-gold btn-block mo-big">${galIcon}<span>Escolher da galeria</span><input type="file" accept="image/*" hidden data-pick></label>
        <label class="btn btn-light btn-block mo-big">${camIcon}<span>Tirar uma foto agora</span><input type="file" accept="image/*" capture="environment" hidden data-pick></label>
      </div>
    </div>
    <div class="mo-step mo-text" hidden>
      <span class="mo-steps">Passo 2 de 2</span>
      <h3 class="modal-title">Complete a frase</h3>
      <div class="mo-prev"><img alt="Foto escolhida"></div>
      <div class="mo-prev-tools"><button type="button" class="link-btn" data-rot>↻ Girar foto</button><button type="button" class="link-btn" data-back>Trocar foto</button></div>
      <label class="mo-label" for="mo-cap">${esc(L)}…</label>
      <textarea id="mo-cap" class="mo-cap" rows="3" maxlength="${MAX_CAPTION}" placeholder="…minha família, que esteve comigo em todos os momentos"></textarea>
      <div class="mo-count"><span data-n>0</span>/${MAX_CAPTION}</div>
      <button class="btn btn-gold btn-block" data-save disabled>Salvar</button>
      <p class="mo-hint" data-hint>Escreva a frase para poder salvar.</p>
    </div>
    <div class="mo-step mo-sending" hidden>
      <div class="mo-prog"><img alt=""><div class="mo-bar"><i></i></div></div>
      <h3 class="modal-title">Salvando…</h3>
      <p class="modal-sub">Não feche esta tela.</p>
    </div>
    <div class="mo-step mo-done" hidden>
      <figure class="mo-card"><img alt=""><figcaption><small>${esc(L)}</small><b data-cap></b></figcaption></figure>
      <h3 class="modal-title">Prontinho! 💚</h3>
      <p class="modal-sub">Está guardado. Na reunião, essa foto aparece no telão na sua vez de falar.</p>
      <div class="mo-actions">
        <button class="btn btn-gold btn-block" data-more>Adicionar outra foto</button>
        <button class="btn btn-light btn-block" data-finish>Concluir</button>
      </div>
    </div>`, { cls, onClose: () => onClose && onClose(added) });
  const root = m.el;
  const show = (name) => root.querySelectorAll('.mo-step').forEach((s) => { s.hidden = !s.classList.contains(name); });
  const cap = root.querySelector('.mo-cap');
  const save = root.querySelector('[data-save]');
  const hint = root.querySelector('[data-hint]');
  const prevImg = root.querySelector('.mo-prev img');

  const paintPreview = async () => {
    blob = await toJpeg(src, turns);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    prevImg.src = previewUrl;
  };
  const check = () => {
    const n = cap.value.trim().length;
    root.querySelector('[data-n]').textContent = cap.value.length;
    save.disabled = !n || !blob;
    hint.hidden = n > 0;
  };
  cap.addEventListener('input', check);

  root.querySelectorAll('[data-pick]').forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files && inp.files[0];
    inp.value = '';
    if (!file) return;
    try {
      src = await decode(file);
      turns = 0;
      await paintPreview();
      show('mo-text');
      check();
    } catch {
      toast('Não consegui abrir essa imagem. Tente outra foto.', { err: true, ms: 6000 });
    }
  }));
  root.querySelector('[data-back]').onclick = () => show('mo-pick');
  root.querySelector('[data-rot]').onclick = async () => { if (!src) return; turns = (turns + 1) % 4; await paintPreview(); };

  save.onclick = async () => {
    const caption = cap.value.trim();
    if (!caption || !blob) return check();
    show('mo-sending');
    root.querySelector('.mo-prog img').src = previewUrl;
    const bar = root.querySelector('.mo-bar i');
    bar.style.width = '4%';
    m.back.dataset.locked = '1';
    const x = root.querySelector('.modal-x');
    x.hidden = true;
    try {
      const r = await uploadMoment(blob, auth, caption, (p) => { bar.style.width = `${Math.max(4, Math.round(p * 92))}%`; });
      bar.style.width = '100%';
      await sleep(300);
      added++;
      count++;
      root.querySelector('.mo-card img').src = previewUrl;
      root.querySelector('[data-cap]').textContent = caption;
      root.querySelector('[data-more]').hidden = count >= MAX_MOMENTS;
      show('mo-done');
      delete m.back.dataset.locked;
      x.hidden = false;
      const box = root.querySelector('.mo-card').getBoundingClientRect();
      burst(box.left + box.width / 2, box.top + box.height / 2, { count: 90, sparkles: 40, power: .8 });
      onAdded && onAdded({ ...r.moment, url: r.moment.url || previewUrl });
    } catch (e) {
      delete m.back.dataset.locked;
      x.hidden = false;
      show('mo-text');
      toast(e.message || 'Não foi possível salvar. Tente de novo.', { err: true, ms: 7000 });
    }
  };
  root.querySelector('[data-more]').onclick = () => {
    src = null; blob = null; turns = 0; cap.value = ''; check();
    show('mo-pick');
  };
  root.querySelector('[data-finish]').onclick = () => m.close();
  return m;
}

/** Editar só a frase de um momento. */
export function openEditCaption({ auth, person, moment, onSaved, cls = 'night-modal' }) {
  const m = modal(`
    <button class="modal-x" data-close aria-label="Fechar">×</button>
    <div class="mo-step">
      <h3 class="modal-title">Editar a frase</h3>
      ${moment.url ? `<div class="mo-prev small"><img src="${esc(moment.url)}" alt=""></div>` : ''}
      <label class="mo-label" for="mo-edit">${esc(lead(person))}…</label>
      <textarea id="mo-edit" class="mo-cap" rows="3" maxlength="${MAX_CAPTION}"></textarea>
      <div class="mo-count"><span data-n>0</span>/${MAX_CAPTION}</div>
      <button class="btn btn-gold btn-block" data-save>Salvar</button>
    </div>`, { cls });
  const ta = m.el.querySelector('textarea');
  ta.value = moment.caption || '';
  const n = m.el.querySelector('[data-n]');
  const btn = m.el.querySelector('[data-save]');
  const paint = () => { n.textContent = ta.value.length; btn.disabled = !ta.value.trim(); };
  ta.addEventListener('input', paint); paint();
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      const r = await files({ action: 'moment-caption', id: moment.id, caption: ta.value.trim(), ...auth });
      onSaved && onSaved(r.caption);
      m.close();
      toast('Frase atualizada');
    } catch (e) { btn.disabled = false; toast(e.message, { err: true, ms: 6000 }); }
  };
}

/**
 * Bloco com a lista de momentos e o botão de adicionar.
 * opts: { auth, person, onChange(count), cls, variant: 'night' | 'light' }
 */
export function mountMoments(el, { auth, person, onChange, cls = 'night-modal' } = {}) {
  let list = [];
  let loaded = false;
  const L = lead(person);
  const paint = () => {
    el.innerHTML = `
      <div class="mo-list">${list.map((mo, i) => `
        <figure class="mo-item" data-i="${i}">
          <div class="mo-ph">${mo.url ? `<img src="${esc(mo.url)}" alt="" loading="lazy">` : ''}<span class="mo-num">${i + 1}</span></div>
          <figcaption><small>${esc(L)}</small><b>${escBr(mo.caption)}</b></figcaption>
          <div class="mo-tools">
            <button type="button" class="btn btn-light btn-sm" data-edit="${i}">Editar frase</button>
            <button type="button" class="btn btn-light btn-sm mo-del" data-del="${i}">Apagar</button>
          </div>
        </figure>`).join('')}</div>
      ${!loaded ? '<div class="mo-loading"><div class="loader-ring"></div></div>' : ''}
      ${loaded && !list.length ? `<div class="mo-empty"><span>📷</span><p>Ainda não tem nenhuma foto aqui.<br>Toque no botão abaixo para começar.</p></div>` : ''}
      ${loaded && list.length < MAX_MOMENTS ? `<button type="button" class="btn btn-gold btn-block mo-add" data-add><span class="mo-plus">+</span>${list.length ? 'Adicionar outra foto' : 'Adicionar minha gratidão'}</button>` : ''}
      ${loaded && list.length ? `<p class="mo-limit">${list.length >= MAX_MOMENTS ? 'Você chegou ao limite de 5 fotos. Para trocar, apague uma.' : `Você pode adicionar até ${MAX_MOMENTS} fotos.`}</p>` : ''}`;
    const add = el.querySelector('[data-add]');
    if (add) add.onclick = () => openAdd();
    el.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => {
      const mo = list[Number(b.dataset.edit)];
      openEditCaption({ auth, person, moment: mo, cls, onSaved: (c) => { mo.caption = c; paint(); } });
    });
    el.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
      const mo = list[Number(b.dataset.del)];
      const ok = await confirmDialog({ title: 'Apagar esta foto?', body: `<p>A foto e a frase “${esc(mo.caption)}” saem do telão.</p>`, ok: 'Apagar', danger: true });
      if (!ok) return;
      try {
        await files({ action: 'moment-delete', id: mo.id, ...auth });
        list = list.filter((x) => x !== mo);
        paint(); onChange && onChange(list.length);
        toast('Foto apagada');
      } catch (e) { toast(e.message, { err: true, ms: 6000 }); }
    });
  };
  const openAdd = () => openAddMoment({
    auth, person, count: list.length, cls,
    onAdded: (mo) => { list.push(mo); paint(); onChange && onChange(list.length); },
  });
  const reload = async () => {
    try { list = (await files({ action: 'moments', ...auth })).moments || []; } catch (e) { toast(e.message, { err: true }); }
    loaded = true; paint(); onChange && onChange(list.length);
  };
  paint();
  reload();
  return { openAdd, reload, get count() { return list.length; } };
}
