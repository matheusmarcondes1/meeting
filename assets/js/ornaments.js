// Ornamentos em SVG gerados por código (nítidos na tela e na impressão).
// Usa um gerador pseudoaleatório com semente para que cada ornamento saia sempre igual.

let uid = 0;
const nextId = (p) => `${p}${++uid}${Math.random().toString(36).slice(2, 6)}`;

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashSeed = (s) => [...String(s)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

const f = (n) => Math.round(n * 100) / 100;
const leafPath = (L, W) => `M0 0C${f(L * .22)} ${f(-W)} ${f(L * .62)} ${f(-W * 1.05)} ${f(L)} 0C${f(L * .62)} ${f(W * 1.05)} ${f(L * .22)} ${f(W)} 0 0Z`;

function goldDefs(id, kind = 'gold') {
  if (kind === 'silver') {
    return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8d949b"/><stop offset=".35" stop-color="#eef1f3"/><stop offset=".6" stop-color="#a9b0b7"/><stop offset=".85" stop-color="#f6f8fa"/><stop offset="1" stop-color="#9aa1a8"/></linearGradient>`;
  }
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".28" stop-color="#e9cf82"/><stop offset=".45" stop-color="#f8eab8"/><stop offset=".62" stop-color="#c99a3e"/><stop offset=".85" stop-color="#8f6a22"/><stop offset="1" stop-color="#d9b45a"/></linearGradient>`;
}
function berryDefs(id) {
  return `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8fa0"/><stop offset=".35" stop-color="#c0344b"/><stop offset="1" stop-color="#5f0f1c"/></radialGradient>`;
}

const PALETTES = {
  // sobre fundo verde escuro
  dark: { leaves: ['G', 'G', '#2f8a6f', '#6fb59a', '#1b6e57', 'S', '#a9d3c2'], stem: 'G', vein: 'rgba(4,32,26,.35)' },
  // sobre fundo claro (papel)
  light: { leaves: ['#0f4a3a', '#145a47', '#1b6e57', '#2f8a6f', 'G', 'G', '#0b3a2e'], stem: 'G', vein: 'rgba(255,255,255,.35)' },
  gold: { leaves: ['G'], stem: 'G', vein: 'rgba(80,55,10,.35)' },
};

function fillOf(c, gid, sid) { return c === 'G' ? `url(#${gid})` : c === 'S' ? `url(#${sid})` : c; }

/** Guirlanda circular de folhas, com frutinhas vermelhas e pontos dourados. */
export function wreath({ seed = 7, palette = 'dark', berries = true, density = 1, r = 70, stroke = 1.1, gap = 0 } = {}) {
  const R = rng(seed);
  const P = PALETTES[palette] || PALETTES.dark;
  const gid = nextId('g'), sid = nextId('s'), bid = nextId('b');
  const n = Math.round(38 * density);
  const parts = [];
  const gapRad = (gap * Math.PI) / 180;
  // aro fino
  if (gap) {
    const a0 = Math.PI / 2 + gapRad / 2, a1 = Math.PI / 2 - gapRad / 2 + Math.PI * 2;
    const p0 = [Math.cos(a0) * r, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, Math.sin(a1) * r];
    parts.push(`<path d="M${f(p0[0])} ${f(p0[1])}A${r} ${r} 0 1 1 ${f(p1[0])} ${f(p1[1])}" fill="none" stroke="${fillOf(P.stem, gid, sid)}" stroke-width="${stroke}"/>`);
  } else {
    parts.push(`<circle r="${r}" fill="none" stroke="${fillOf(P.stem, gid, sid)}" stroke-width="${stroke}"/>`);
  }
  const span = Math.PI * 2 - gapRad;
  for (let i = 0; i < n; i++) {
    const t = (i + R() * 0.4) / n;
    const a = Math.PI / 2 + gapRad / 2 + t * span; // começa embaixo, sobe pelos lados
    const x = Math.cos(a) * (r + (R() - .5) * 4), y = Math.sin(a) * (r + (R() - .5) * 4);
    const tang = (a + Math.PI / 2) * 180 / Math.PI;
    for (const side of [-1, 1]) {
      if (R() < 0.12) continue;
      const L = 15 + R() * 10, W = 4.2 + R() * 2.6;
      const rot = tang + side * (28 + R() * 26);
      const c = P.leaves[Math.floor(R() * P.leaves.length)];
      parts.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="${leafPath(L, W)}" fill="${fillOf(c, gid, sid)}"/><path d="M1 0L${f(L * .8)} 0" stroke="${P.vein}" stroke-width=".5"/></g>`);
    }
    if (R() < 0.28) { // raminho dourado com pontinhos
      const L = 10 + R() * 6, rot = tang + (R() < .5 ? -1 : 1) * (50 + R() * 30);
      parts.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M0 0L${f(L)} 0" stroke="url(#${gid})" stroke-width=".7"/><circle cx="${f(L)}" cy="0" r="1.3" fill="url(#${gid})"/><circle cx="${f(L * .6)}" cy="-1.6" r=".9" fill="url(#${gid})"/></g>`);
    }
  }
  if (berries) {
    const nb = Math.round(7 * density);
    for (let k = 0; k < nb; k++) {
      const a = Math.PI / 2 + gapRad / 2 + ((k + .5) / nb) * span + (R() - .5) * .2;
      const rr = r + (R() - .5) * 10;
      const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr;
      for (let j = 0; j < 3; j++) {
        const bx = cx + Math.cos(j * 2.1 + a) * 2.9, by = cy + Math.sin(j * 2.1 + a) * 2.9;
        parts.push(`<circle cx="${f(bx)}" cy="${f(by)}" r="${f(2.3 + R() * .7)}" fill="url(#${bid})"/>`);
      }
    }
  }
  return `<svg class="orn orn-wreath" viewBox="-100 -100 200 200" aria-hidden="true"><defs>${goldDefs(gid)}${goldDefs(sid, 'silver')}${berryDefs(bid)}</defs>${parts.join('')}</svg>`;
}

/** Ramo horizontal (para divisórias). dir: 1 para a direita, -1 para a esquerda. */
function branchParts(R, P, gid, sid, bid, { len = 90, dir = 1, berries = true }) {
  const parts = [];
  const pt = (t) => { // curva suave
    const x = dir * t * len;
    const y = -Math.sin(t * Math.PI) * 6 + t * t * 3;
    return [x, y];
  };
  let d = 'M0 0';
  for (let i = 1; i <= 20; i++) { const [x, y] = pt(i / 20); d += `L${f(x)} ${f(y)}`; }
  parts.push(`<path d="${d}" fill="none" stroke="url(#${gid})" stroke-width="1" stroke-linecap="round"/>`);
  const n = Math.round(len / 9);
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 0.6);
    const [x, y] = pt(t);
    const [x2, y2] = pt(Math.min(1, t + .02));
    const base = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI;
    const scale = 1 - t * 0.55;
    for (const side of [-1, 1]) {
      const L = (14 + R() * 5) * scale, W = (4.4 + R() * 1.6) * scale;
      const rot = base + side * (38 + R() * 14) * (dir > 0 ? 1 : 1);
      const c = P.leaves[Math.floor(R() * P.leaves.length)];
      parts.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="${leafPath(L, W)}" fill="${fillOf(c, gid, sid)}"/></g>`);
    }
  }
  const [ex, ey] = pt(1);
  parts.push(`<g transform="translate(${f(ex)} ${f(ey)}) rotate(${dir > 0 ? 0 : 180})"><path d="${leafPath(12, 4)}" fill="url(#${gid})"/></g>`);
  if (berries) {
    const [bx, by] = pt(.28);
    for (let j = 0; j < 3; j++) parts.push(`<circle cx="${f(bx + Math.cos(j * 2.1) * 2.6)}" cy="${f(by + 5 + Math.sin(j * 2.1) * 2.6)}" r="2.2" fill="url(#${bid})"/>`);
  }
  return parts.join('');
}

/** Divisória: dois ramos espelhados com uma estrela no centro. */
export function divider({ seed = 3, palette = 'light', width = 220, berries = true } = {}) {
  const R = rng(seed);
  const P = PALETTES[palette] || PALETTES.light;
  const gid = nextId('g'), sid = nextId('s'), bid = nextId('b');
  const len = width / 2 - 14;
  return `<svg class="orn orn-divider" viewBox="${-width / 2} -22 ${width} 40" aria-hidden="true"><defs>${goldDefs(gid)}${goldDefs(sid, 'silver')}${berryDefs(bid)}</defs>
    <g transform="translate(10 0)">${branchParts(R, P, gid, sid, bid, { len, dir: 1, berries })}</g>
    <g transform="translate(-10 0)">${branchParts(R, P, gid, sid, bid, { len, dir: -1, berries })}</g>
    <path transform="scale(.8)" d="${starPath(10)}" fill="url(#${gid})"/>
  </svg>`;
}

/** Ramo único no canto (diagonal). */
export function sprig({ seed = 5, palette = 'light', len = 120, angle = -35, berries = true } = {}) {
  const R = rng(seed);
  const P = PALETTES[palette] || PALETTES.light;
  const gid = nextId('g'), sid = nextId('s'), bid = nextId('b');
  return `<svg class="orn orn-sprig" viewBox="-10 -70 140 140" aria-hidden="true"><defs>${goldDefs(gid)}${goldDefs(sid, 'silver')}${berryDefs(bid)}</defs>
    <g transform="rotate(${angle})">${branchParts(R, P, gid, sid, bid, { len, dir: 1, berries })}</g></svg>`;
}

export function starPath(s = 10, k = .14) {
  const c = s * k;
  return `M0 ${-s}C${c} ${-c} ${c} ${-c} ${s} 0C${c} ${c} ${c} ${c} 0 ${s}C${-c} ${c} ${-c} ${c} ${-s} 0C${-c} ${-c} ${-c} ${-c} 0 ${-s}Z`;
}

export function star({ cls = '', fill = 'gold' } = {}) {
  const gid = nextId('g');
  return `<svg class="orn orn-star ${cls}" viewBox="-11 -11 22 22" aria-hidden="true"><defs>${goldDefs(gid, fill === 'silver' ? 'silver' : 'gold')}</defs><path d="${starPath(10)}" fill="url(#${gid})"/></svg>`;
}

/** Cantoneira art déco para molduras. */
export function corner({ cls = '' } = {}) {
  const gid = nextId('g');
  return `<svg class="orn orn-corner ${cls}" viewBox="0 0 40 40" aria-hidden="true"><defs>${goldDefs(gid)}</defs>
    <g fill="none" stroke="url(#${gid})" stroke-width="1.1" stroke-linecap="round">
      <path d="M2 38V8Q2 2 8 2H38"/><path d="M7 38V13Q7 7 13 7H38" stroke-width=".6"/>
      <path d="M2 20Q12 20 12 10" stroke-width=".7"/>
    </g>
    <path transform="translate(13 13) scale(.42)" d="${starPath(10)}" fill="url(#${gid})"/></svg>`;
}

/** Bola de Natal pendurada (decoração das páginas). */
export function bauble({ color = 'ruby', seed = 1 } = {}) {
  const id = nextId('bb'), gid = nextId('g');
  const stops = {
    ruby: ['#ff9aa9', '#c0344b', '#5f0f1c'],
    emerald: ['#9fe0c6', '#1b6e57', '#062a20'],
    gold: ['#fff4c9', '#d7b25a', '#6b4e1a'],
    silver: ['#ffffff', '#b9c0c6', '#5b6168'],
  }[color] || ['#ff9aa9', '#c0344b', '#5f0f1c'];
  const R = rng(seed);
  const pattern = R() < .5
    ? `<path d="M-22 4Q0 14 22 4" fill="none" stroke="url(#${gid})" stroke-width="1.6" opacity=".9"/><path d="M-20 -6Q0 3 20 -6" fill="none" stroke="url(#${gid})" stroke-width=".8" opacity=".7"/>`
    : `<g fill="url(#${gid})" opacity=".9"><circle cx="-12" cy="2" r="1.6"/><circle cx="0" cy="5" r="1.6"/><circle cx="12" cy="2" r="1.6"/><path transform="translate(0 -9) scale(.45)" d="${starPath(10)}"/></g>`;
  return `<svg class="orn orn-bauble" viewBox="-30 -120 60 150" aria-hidden="true"><defs>${goldDefs(gid)}
      <radialGradient id="${id}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${stops[0]}"/><stop offset=".45" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></radialGradient></defs>
    <line x1="0" y1="-120" x2="0" y2="-30" stroke="url(#${gid})" stroke-width=".9"/>
    <rect x="-6" y="-31" width="12" height="8" rx="2" fill="url(#${gid})"/>
    <circle cx="0" cy="0" r="24" fill="url(#${id})"/>${pattern}
    <ellipse cx="-9" cy="-10" rx="6" ry="3.5" transform="rotate(-35 -9 -10)" fill="#fff" opacity=".45"/></svg>`;
}

/** Selo de cera dourado com monograma. */
export function seal({ letter = 'G' } = {}) {
  const gid = nextId('g'), rid = nextId('r');
  const petals = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return `${f(Math.cos(a) * 46)},${f(Math.sin(a) * 46)}`;
  });
  return `<svg class="orn orn-seal" viewBox="-50 -50 100 100" aria-hidden="true"><defs>${goldDefs(gid)}
      <radialGradient id="${rid}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#f8eab8"/><stop offset=".5" stop-color="#cfa851"/><stop offset="1" stop-color="#7a5516"/></radialGradient></defs>
    <g fill="url(#${rid})">${petals.map((p) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="7"/>`).join('')}<circle r="45"/></g>
    <circle r="36" fill="none" stroke="#7a5516" stroke-opacity=".5" stroke-width="1.2"/>
    <circle r="33" fill="none" stroke="#fff6d8" stroke-opacity=".5" stroke-width=".6"/>
    <text x="0" y="14" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="44" fill="#6b4e1a" opacity=".85">${letter}</text>
    <text x="-.8" y="13" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="44" fill="#fbf1d3" opacity=".55">${letter}</text>
  </svg>`;
}

/** Folhinha simples (para ícones). */
export function leafIcon({ color = '#1b6e57' } = {}) {
  return `<svg class="orn orn-leaf" viewBox="-2 -14 28 28" aria-hidden="true"><g transform="rotate(-35 12 0)"><path d="${leafPath(24, 9)}" fill="${color}"/><path d="M1 0L20 0" stroke="rgba(255,255,255,.45)" stroke-width="1"/></g></svg>`;
}
