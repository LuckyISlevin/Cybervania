// 5x7-Pixelschrift, je Zeichen fünf Spalten (Bit 0 = oben). Nur Großbuchstaben.
const RAW = `A7E1111117E B7F49494936 C3E41414122 D7F4141221C E7F49494941 F7F09090901 G3E4149497A H7F0808087F I00417F4100 J2040413F01 K7F08142241 L7F40404040
M7F020C027F N7F0408107F O3E4141413E P7F09090906 Q3E4151215E R7F09192946 S4649494931 T01017F0101 U3F4040403F V1F2040201F W3F4038403F X6314081463 Y0708700807 Z6151494543
03E5149453E 100427F4000 24261514946 32141454B31 41814127F10 52745454539 63C4A494930 70171090503 83649494936 9064949291E
Ä7D1211127D Ö3D4242423D Ü3D4040403D ß7E0149493E .0060600000 ,0050300000 :0036360000 !00005F0000 ?0201510906 -0808080808 +08083E0808 /2010080402 %2313086462 '0005030000 (001C224100 )0041221C00 ›0041221408 ·0008080000 ×2214081422 ■7F7F7F7F7F`;
const GLYPH = {};
for (const g of RAW.split(/\s+/)) GLYPH[g[0]] = g.slice(1).match(/../g).map(h => parseInt(h, 16));

const cache = new Map();
function render(text, color) {
  const k = color + text; let c = cache.get(k);
  if (c) return c;
  if (cache.size > 400) cache.clear();
  c = document.createElement('canvas'); c.width = Math.max(1, text.length * 6); c.height = 9;
  const x = c.getContext('2d'); x.fillStyle = color;
  [...text].forEach((ch, i) => (GLYPH[ch] || []).forEach((col, cx) => { for (let y = 0; y < 7; y++) if (col >> y & 1) x.fillRect(i * 6 + cx, y + 1, 1, 1); }));
  cache.set(k, c); return c;
}
export const width = (t, s = 1) => t.length * 6 * s - s;
export function text(ctx, t, x, y, { color = '#e8ecff', align = 'left', scale = 1, shadow = '#05040c' } = {}) {
  t = String(t).toUpperCase(); const w = width(t, scale);
  x = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x); y = Math.round(y);
  if (shadow) ctx.drawImage(render(t, shadow), x + scale, y + scale, t.length * 6 * scale, 9 * scale);
  ctx.drawImage(render(t, color), x, y, t.length * 6 * scale, 9 * scale);
}
export function wrap(t, max) {
  const out = ['']; for (const w of t.split(' ')) { if ((out.at(-1) + ' ' + w).trim().length > max) out.push(w); else out[out.length - 1] = (out.at(-1) + ' ' + w).trim(); } return out;
}
export { GLYPH };
