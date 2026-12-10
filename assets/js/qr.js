// QR code em SVG (nítido na impressão).
import qrcode from '../vendor/qrcode.mjs';

/** Gera o SVG do QR code. color = cor dos módulos; quiet = margem em módulos. */
export function qrSvg(text, { color = '#0b3a2e', bg = 'transparent', quiet = 2, ecc = 'M', cls = '' } = {}) {
  const q = qrcode(0, ecc);
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (q.isDark(r, c)) {
        // agrupa módulos vizinhos da mesma linha para um SVG mais leve
        let w = 1;
        while (c + w < n && q.isDark(r, c + w)) w++;
        d += `M${c + quiet} ${r + quiet}h${w}v1h-${w}z`;
        c += w - 1;
      }
    }
  }
  const size = n + quiet * 2;
  return `<svg class="qr ${cls}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR code">${bg !== 'transparent' ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}<path d="${d}" fill="${color}"/></svg>`;
}
