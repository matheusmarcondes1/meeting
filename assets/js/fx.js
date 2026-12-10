// Efeitos: poeira dourada e neve ao fundo, explosão de confete e brilhos.
import { reducedMotion } from './ui.js';

/** Partículas de fundo (poeira dourada + flocos). Retorna função para parar. */
export function ambient(canvas, { count = 70, snow = 0.45, speed = 1 } = {}) {
  const ctx = canvas.getContext('2d');
  let w = 0, hgt = 0, dpr = 1, raf = 0, running = true;
  const reduced = reducedMotion();
  const N = reduced ? Math.round(count / 3) : count;
  const ps = [];
  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth; hgt = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const spawn = (p = {}, top = false) => {
    const isSnow = Math.random() < snow;
    Object.assign(p, {
      x: Math.random() * w, y: top ? -10 : Math.random() * hgt,
      r: isSnow ? 1 + Math.random() * 2.2 : .6 + Math.random() * 1.6,
      vy: (isSnow ? .18 + Math.random() * .45 : .05 + Math.random() * .25) * speed,
      vx: (Math.random() - .5) * .2, ph: Math.random() * Math.PI * 2, tw: .6 + Math.random() * 1.8,
      snow: isSnow, hue: Math.random(),
    });
    return p;
  };
  resize();
  for (let i = 0; i < N; i++) ps.push(spawn());
  const draw = (t) => {
    if (!running) return;
    ctx.clearRect(0, 0, w, hgt);
    for (const p of ps) {
      p.y += p.vy; p.x += p.vx + Math.sin(t / 1600 + p.ph) * .15;
      if (p.y > hgt + 10 || p.x < -20 || p.x > w + 20) spawn(p, true);
      const a = p.snow ? .55 + .25 * Math.sin(t / 900 * p.tw + p.ph) : .35 + .55 * Math.max(0, Math.sin(t / 700 * p.tw + p.ph));
      if (p.snow) {
        ctx.fillStyle = `rgba(255,255,255,${a * .7})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        const c = p.hue < .8 ? '243,223,162' : '255,205,214';
        g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2); ctx.fill();
        if (a > .75 && p.r > 1.2) { // cintilar em cruz
          ctx.strokeStyle = `rgba(255,248,220,${(a - .75) * 2})`; ctx.lineWidth = .6;
          ctx.beginPath(); ctx.moveTo(p.x - p.r * 5, p.y); ctx.lineTo(p.x + p.r * 5, p.y); ctx.moveTo(p.x, p.y - p.r * 5); ctx.lineTo(p.x, p.y + p.r * 5); ctx.stroke();
        }
      }
    }
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); } else if (running) { raf = requestAnimationFrame(draw); } };
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVis);
  return () => { running = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis); };
}

const CONFETTI = ['#d7b25a', '#f6e6ac', '#b48a35', '#1b6e57', '#2f8a6f', '#c0344b', '#ffffff', '#a9d3c2'];

/** Explosão de confete + brilhos dourados a partir de (x, y) na tela. */
export function burst(x = innerWidth / 2, y = innerHeight / 2, { count = 140, power = 1, sparkles = 40, root = document.body } = {}) {
  if (reducedMotion()) return;
  const c = document.createElement('canvas');
  c.className = 'fx-burst';
  root.append(c);
  const ctx = c.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = c.clientWidth || innerWidth, H = c.clientHeight || innerHeight;
  c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = (4 + Math.random() * 9) * power;
    parts.push({ k: 'c', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4 * power, w: 5 + Math.random() * 6, h: 3 + Math.random() * 5,
      rot: Math.random() * 6, vr: (Math.random() - .5) * .35, col: CONFETTI[i % CONFETTI.length], life: 1, flip: Math.random() * 6 });
  }
  for (let i = 0; i < sparkles; i++) {
    const a = Math.random() * Math.PI * 2, v = (1.5 + Math.random() * 6) * power;
    parts.push({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 3, life: 1, decay: .008 + Math.random() * .014 });
  }
  let raf, t0 = performance.now();
  const tick = (t) => {
    const dt = Math.min(2.5, (t - t0) / 16.7); t0 = t;
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (const p of parts) {
      if (p.life <= 0) continue;
      alive++;
      if (p.k === 'c') {
        p.vy += .22 * dt; p.vx *= .985; p.vy *= .985;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += .15 * dt;
        if (p.y > H + 30) p.life = 0;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.flip));
        ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      } else {
        p.vx *= .96; p.vy *= .96; p.vy += .03 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.decay * dt;
        const a = Math.max(0, p.life);
        ctx.save(); ctx.translate(p.x, p.y);
        ctx.fillStyle = `rgba(255,236,170,${a})`;
        const s = p.r * (1 + (1 - a));
        ctx.beginPath();
        ctx.moveTo(0, -s * 2.2); ctx.quadraticCurveTo(s * .3, -s * .3, s * 2.2, 0); ctx.quadraticCurveTo(s * .3, s * .3, 0, s * 2.2);
        ctx.quadraticCurveTo(-s * .3, s * .3, -s * 2.2, 0); ctx.quadraticCurveTo(-s * .3, -s * .3, 0, -s * 2.2); ctx.fill();
        ctx.restore();
      }
    }
    if (alive) raf = requestAnimationFrame(tick); else c.remove();
  };
  raf = requestAnimationFrame(tick);
  setTimeout(() => { cancelAnimationFrame(raf); c.remove(); }, 9000);
}

/** Chuva suave de confete caindo do topo (para comemorações). */
export function rain({ count = 90, root = document.body } = {}) {
  if (reducedMotion()) return;
  for (let i = 0; i < 3; i++) setTimeout(() => burst(innerWidth * (0.2 + 0.3 * i), -20, { count: count / 3, power: .6, sparkles: 10, root }), i * 180);
}

/** Brilhos em volta de um elemento. */
export function twinkleAround(el, n = 10) {
  if (reducedMotion()) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, { count: 0, sparkles: n * 3, power: .8 });
}
