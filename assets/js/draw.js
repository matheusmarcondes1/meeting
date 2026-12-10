// Animação do sorteio: carrossel 3D de cartas que gira, desacelera e revela o amigo.
import { esc, sleep, vibrate, reducedMotion } from './ui.js';
import { wreath, star } from './ornaments.js';
import { burst } from './fx.js';

let backUrl = null;
function cardBackUrl() {
  if (backUrl) return backUrl;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 170">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#145a47"/><stop offset="1" stop-color="#072b22"/></linearGradient>
    <linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".35" stop-color="#f3dc98"/><stop offset=".6" stop-color="#c99a3e"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
    <pattern id="p" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 6H12" stroke="#cfa851" stroke-opacity=".12" stroke-width="1"/></pattern></defs>
    <rect width="120" height="170" rx="10" fill="url(#bg)"/><rect width="120" height="170" rx="10" fill="url(#p)"/>
    <rect x="6" y="6" width="108" height="158" rx="7" fill="none" stroke="url(#gd)" stroke-width="1.4"/>
    <rect x="10" y="10" width="100" height="150" rx="5" fill="none" stroke="#cfa851" stroke-opacity=".45" stroke-width=".6"/>
    <g transform="translate(60 85) scale(.42)">${wreath({ seed: 21, palette: 'dark', density: .8 }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>
    <text x="60" y="97" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="34" fill="#e3c477">G</text>
  </svg>`;
  backUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  return backUrl;
}

const STATUS = ['Embaralhando as cartas…', 'Misturando os nomes…', 'O destino está escolhendo…', 'Quase lá…'];

/**
 * Cria o palco do sorteio dentro de `stage`. Retorna um controlador:
 *   ctl.idle()                         — giro lento de espera
 *   await ctl.spin(promise)            — gira até a promise resolver (amigo) e revela
 */
export function createDraw(stage, { names = [] } = {}) {
  const N = Math.max(8, Math.min(12, names.length || 10));
  const reduced = reducedMotion();
  stage.innerHTML = `
    <div class="draw-scene">
      <div class="draw-ring">
        ${Array.from({ length: N }, (_, i) => `<div class="dcard" style="--i:${i}"><div class="dcard-in"><div class="dface dback"><img src="${cardBackUrl()}" alt=""></div><div class="dface dfront"></div></div></div>`).join('')}
      </div>
      <div class="draw-glow"></div>
    </div>
    <div class="draw-status" aria-live="polite"></div>`;
  const scene = stage.querySelector('.draw-scene');
  const ring = stage.querySelector('.draw-ring');
  const cards = [...stage.querySelectorAll('.dcard')];
  const statusEl = stage.querySelector('.draw-status');
  const step = 360 / N;
  let cardW = 0, R = 0;
  const layout = () => {
    cardW = cards[0].offsetWidth || 120;
    R = Math.round((cardW / 2) / Math.tan(Math.PI / N) * 1.18);
    cards.forEach((c, i) => { c.style.transform = `rotateY(${i * step}deg) translateZ(${R}px)`; });
    scene.style.setProperty('--R', `${R}px`);
  };
  layout();
  window.addEventListener('resize', layout);

  let angle = 0, vel = 0, raf = 0, mode = 'idle', last = performance.now();
  let decel = null, resolveLand = null, lastFront = -1;
  const apply = () => { ring.style.transform = `translateZ(${-R}px) rotateY(${angle}deg)`; };
  const frontIndex = () => { const a = ((-angle % 360) + 360) % 360; return Math.round(a / step) % N; };
  const loop = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (mode === 'idle') { vel += (14 - vel) * Math.min(1, dt * 2); angle -= vel * dt; }
    else if (mode === 'spin') { vel += (620 - vel) * Math.min(1, dt * 1.6); angle -= vel * dt; }
    else if (mode === 'decel') {
      const u = Math.min(1, (t - decel.t0) / (decel.D * 1000));
      const e = 1 - Math.pow(1 - u, 3);
      angle = decel.a0 - (decel.af - decel.a0) * e;
      const fi = frontIndex();
      if (fi !== lastFront) { lastFront = fi; if (u > .35) vibrate(3); }
      if (u >= 1) { mode = 'stop'; apply(); resolveLand && resolveLand(); return; }
    }
    apply();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const land = (k) => new Promise((res) => {
    resolveLand = res;
    // ângulo final: carta k de frente => angle ≡ -k*step (mod 360). angle diminui (gira para a esquerda).
    const a0 = angle; // usamos distância positiva d tal que angle_final = a0 - d
    const target = -k * step;
    let d = ((a0 - target) % 360 + 360) % 360;
    const v0 = Math.max(120, vel);
    while (d < v0 * 0.9) d += 360;           // pelo menos ~1s de giro
    let D = 3 * d / v0;
    while (D < 1.8) { d += 360; D = 3 * d / v0; }
    decel = { t0: performance.now(), a0, af: a0 + d, D: Math.min(D, 4.2) };
    mode = 'decel';
  });

  const ctl = {
    idle() { mode = 'idle'; },
    /** Gira até `promise` resolver com { friend }, para na carta escolhida e a revela. */
    async spin(promise, { minMs = 2600, render } = {}) {
      scene.classList.add('spinning');
      mode = 'spin';
      let si = 0;
      statusEl.textContent = STATUS[0];
      const st = setInterval(() => { si = (si + 1) % STATUS.length; statusEl.textContent = STATUS[si]; }, 1100);
      let result;
      try {
        [result] = await Promise.all([promise, sleep(reduced ? 300 : minMs)]);
      } catch (e) {
        clearInterval(st); mode = 'idle'; scene.classList.remove('spinning'); statusEl.textContent = '';
        throw e;
      }
      const k = Math.floor(Math.random() * N);
      if (!reduced) await land(k); else { angle = -k * step; apply(); mode = 'stop'; }
      clearInterval(st);
      statusEl.textContent = '';
      scene.classList.remove('spinning');
      const card = cards[k];
      card.querySelector('.dfront').innerHTML = render ? render(result) : defaultFront(result);
      scene.classList.add('landed');
      card.classList.add('chosen');
      await sleep(reduced ? 50 : 650);
      card.classList.add('flip');
      vibrate([30, 60, 40]);
      await sleep(reduced ? 50 : 420);
      const r = card.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, { count: 170, power: 1.1, sparkles: 60 });
      await sleep(reduced ? 50 : 900);
      return { card, result };
    },
    destroy() { cancelAnimationFrame(raf); window.removeEventListener('resize', layout); },
  };
  return ctl;
}

export function nameSize(name, max = 1.7, k = 10.5) {
  const longest = Math.max(...String(name || '').split(/\s+/).map((w) => w.length), 1);
  return Math.min(max, k / longest);
}

export function defaultFront(result) {
  const f = result.friend || {};
  return `<div class="dfront-in">
    <span class="dk">Você tirou</span>
    ${result.photo ? `<span class="dph"><img src="${esc(result.photo)}" alt=""></span>` : `<span class="dstar">${star()}</span>`}
    <span class="dname script" style="font-size:${nameSize(f.name).toFixed(2)}rem">${esc(f.name || '')}</span>
    <span class="dfull">${esc(f.full_name || '')}</span>
  </div>`;
}
