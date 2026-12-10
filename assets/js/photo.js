// Envio de foto: escolher, enquadrar no círculo (arrastar e aproximar) e enviar.
import { modal, esc, toast, sleep } from './ui.js';
import { uploadPhoto } from './api.js';
import { burst } from './fx.js';

const OUT = 1080;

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

function rotateSource(src) {
  const c = document.createElement('canvas');
  c.width = src.height; c.height = src.width;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2); x.rotate(Math.PI / 2);
  x.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/**
 * Abre o fluxo de foto.
 * opts: { auth, title, subtitle, current (url), onDone(url), person }
 */
export function openPhoto({ auth, title = 'Sua foto para o telão', subtitle, current, onDone, cls = 'night-modal' } = {}) {
  let doneUrl = null;
  const m = modal(`
    <button class="modal-x" data-close aria-label="Fechar">×</button>
    <div class="ph-step ph-intro">
      <div class="ph-preview">${current ? `<img src="${esc(current)}" alt="">` : '<span class="ph-empty"><svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></span>'}</div>
      <h3 class="modal-title">${esc(title)}</h3>
      <p class="modal-sub">${esc(subtitle || 'Ela vai aparecer no telão durante a dinâmica do Amigo Gratidão.')}</p>
      <ul class="ph-tips"><li>Rosto bem iluminado e de frente</li><li>Só você na foto</li><li>Pode ser uma selfie sorrindo 😊</li></ul>
      <div class="ph-actions">
        <label class="btn btn-gold btn-block">Escolher foto<input type="file" accept="image/*" hidden data-pick></label>
        <label class="btn btn-light btn-block">Tirar uma selfie agora<input type="file" accept="image/*" capture="user" hidden data-pick></label>
      </div>
    </div>
    <div class="ph-step ph-crop" hidden>
      <h3 class="modal-title">Ajuste o enquadramento</h3>
      <p class="modal-sub">Arraste para posicionar e use o controle para aproximar.</p>
      <div class="ph-stage"><canvas></canvas><div class="ph-mask"></div></div>
      <div class="ph-tools">
        <button class="btn btn-light btn-sm" data-rot title="Girar">↻ Girar</button>
        <input type="range" min="1" max="4" step="0.01" value="1" class="ph-zoom" aria-label="Aproximar">
      </div>
      <div class="ph-actions">
        <button class="btn btn-gold btn-block" data-send>Enviar foto</button>
        <button class="link-btn" data-back>Escolher outra</button>
      </div>
    </div>
    <div class="ph-step ph-sending" hidden>
      <div class="ph-progress"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="bar" cx="50" cy="50" r="44"/></svg><img alt=""></div>
      <h3 class="modal-title">Enviando…</h3>
    </div>
    <div class="ph-step ph-done" hidden>
      <div class="ph-final"><img alt=""></div>
      <h3 class="modal-title">Foto enviada!</h3>
      <p class="modal-sub">Prontinho. Ela já está guardada para o grande dia.</p>
      <button class="btn btn-gold btn-block" data-ok>Continuar</button>
    </div>`, { cls, onClose: () => { if (doneUrl && onDone) onDone(doneUrl); } });
  const root = m.el;
  const show = (name) => root.querySelectorAll('.ph-step').forEach((s) => { s.hidden = !s.classList.contains(name); });

  const canvas = root.querySelector('.ph-stage canvas');
  const ctx = canvas.getContext('2d');
  const zoomEl = root.querySelector('.ph-zoom');
  let src = null, base = 1, zoom = 1, ox = 0, oy = 0, S = 300;

  const fit = () => {
    S = Math.min(340, root.querySelector('.ph-stage').clientWidth || 300);
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = S * dpr; canvas.height = S * dpr; canvas.style.width = canvas.style.height = `${S}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const clamp = () => {
    const w = src.width * base * zoom, hh = src.height * base * zoom;
    ox = Math.min(0, Math.max(S - w, ox)); oy = Math.min(0, Math.max(S - hh, oy));
  };
  const draw = () => {
    if (!src) return;
    clamp();
    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(src, ox, oy, src.width * base * zoom, src.height * base * zoom);
  };
  const setSource = (s) => {
    src = s;
    fit();
    base = S / Math.min(src.width, src.height);
    zoom = 1; zoomEl.value = 1;
    ox = (S - src.width * base) / 2; oy = (S - src.height * base) / 2;
    draw();
  };
  const zoomAt = (nz, cx = S / 2, cy = S / 2) => {
    nz = Math.max(1, Math.min(4, nz));
    const k = nz / zoom;
    ox = cx - (cx - ox) * k; oy = cy - (cy - oy) * k;
    zoom = nz; zoomEl.value = nz; draw();
  };

  root.querySelectorAll('[data-pick]').forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files && inp.files[0];
    inp.value = '';
    if (!file) return;
    try {
      const img = await decode(file);
      show('ph-crop');
      await sleep(30);
      setSource(img);
    } catch {
      toast('Não consegui abrir essa imagem. Tente outra foto (JPG ou PNG).', { err: true, ms: 6000 });
    }
  }));
  root.querySelector('[data-back]').onclick = () => show('ph-intro');
  root.querySelector('[data-rot]').onclick = () => { if (src) setSource(rotateSource(src)); };
  zoomEl.addEventListener('input', () => zoomAt(Number(zoomEl.value)));

  // arrastar e pinçar
  const pts = new Map();
  let pinch0 = null;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom }; } });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const p = pts.get(e.pointerId);
    if (pts.size === 1) { ox += e.clientX - p.x; oy += e.clientY - p.y; draw(); }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; const r = canvas.getBoundingClientRect(); zoomAt(pinch0.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

  const render = () => new Promise((res) => {
    const c = document.createElement('canvas');
    c.width = c.height = OUT;
    const x = c.getContext('2d');
    const k = OUT / S;
    x.fillStyle = '#fff'; x.fillRect(0, 0, OUT, OUT);
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, ox * k, oy * k, src.width * base * zoom * k, src.height * base * zoom * k);
    c.toBlob((b) => res(b), 'image/jpeg', 0.88);
  });

  root.querySelector('[data-send]').onclick = async () => {
    if (!src) return;
    const blob = await render();
    const preview = URL.createObjectURL(blob);
    root.querySelector('.ph-progress img').src = preview;
    show('ph-sending');
    m.back.dataset.locked = '1';
    const bar = root.querySelector('.ph-progress .bar');
    const L = 2 * Math.PI * 44;
    bar.style.strokeDasharray = L; bar.style.strokeDashoffset = L;
    try {
      const res = await uploadPhoto(blob, auth, (p) => { bar.style.strokeDashoffset = L * (1 - p * 0.92); });
      bar.style.strokeDashoffset = 0;
      await sleep(350);
      root.querySelector('.ph-final img').src = preview;
      show('ph-done');
      delete m.back.dataset.locked;
      const r = root.querySelector('.ph-final').getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, { count: 90, sparkles: 40, power: .8 });
      doneUrl = res.url || preview;
      root.querySelector('[data-ok]').onclick = () => m.close();
    } catch (e) {
      delete m.back.dataset.locked;
      show('ph-crop');
      toast(e.message || 'Não foi possível enviar a foto.', { err: true, ms: 6000 });
    }
  };
  return m;
}
