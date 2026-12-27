// Kulissen: Parallax-Ebenen je Zone und vorgerenderte Raumgrafik (Kacheln, Requisiten, Lichter).
import { T, TILE, VIEW_W, VIEW_H, ZONES } from './config.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Weiches Licht in Stufen, damit es zur Pixeloptik passt
const glows = new Map();
export function glow(color, r) {
  const k = color + r; if (glows.has(k)) return glows.get(k);
  const [c, x] = make(r * 2, r * 2), [R, G, B] = hex(color), img = x.createImageData(r * 2, r * 2);
  for (let j = 0; j < r * 2; j++) for (let i = 0; i < r * 2; i++) {
    const d = Math.hypot(i - r + .5, j - r + .5) / r; if (d >= 1) continue;
    const v = (1 - d) ** 2 * 9 + BAYER[(j & 3) * 4 + (i & 3)] / 16, o = (j * r * 2 + i) * 4;
    img.data[o] = R; img.data[o + 1] = G; img.data[o + 2] = B; img.data[o + 3] = Math.floor(v) / 9 * 150;
  }
  x.putImageData(img, 0, 0); glows.set(k, c); return c;
}
function sky(w, h, cols) {
  const [c, x] = make(w, h), steps = 14;
  for (let y = 0; y < h; y++) for (let i = 0; i < 4; i++) {
    const v = y / h * (steps - 1) + BAYER[(y & 3) * 4 + i] / 16, t = Math.min(1, Math.floor(v) / (steps - 1)) * (cols.length - 1), n = Math.min(cols.length - 2, Math.floor(t));
    x.fillStyle = mix(cols[n], cols[n + 1], t - n); for (let k = i; k < w; k += 4) x.fillRect(k, y, 1, 1);
  }
  return [c, x];
}
// Schriftzeichen für Neonschilder, 7x7
const SIGNS = ['1111111100000110000011111111100000110000011111111', '1111111000100000010000001000000100000010001111111', '0001000111111110010011001001111111100010000001000', '0001000000100001111100001000000100000010001111111', '1111111000100000010000111110000100000010001111111', '1111111100100110010011111111100100110010011111111', '0001000111111100111000101010100100101111100001000', '0111110000000011111110000010000010000110000110000'];
export function sign(x, sx, sy, i, s, color) { x.fillStyle = color; const g = SIGNS[i % SIGNS.length]; for (let k = 0; k < 49; k++) if (g[k] === '1') x.fillRect(sx + (k % 7) * s, sy + (k / 7 | 0) * s, s, s); }

function city(x, r, w, h, base, col, win, minH, maxH, signs) {
  let bx = -10;
  while (bx < w) {
    const bw = 18 + r() * 34 | 0, bh = minH + r() * (maxH - minH) | 0, y = h - bh;
    x.fillStyle = base; x.fillRect(bx, y, bw, bh); x.fillStyle = col; x.fillRect(bx, y, 2, bh); x.fillRect(bx, y, bw, 1);
    if (r() < .5) { x.fillStyle = base; x.fillRect(bx + bw / 2 | 0, y - 12, 1, 12); x.fillStyle = win[0]; x.fillRect(bx + bw / 2 | 0, y - 13, 1, 1); }
    if (r() < .35) { x.fillStyle = base; x.fillRect(bx + 4, y - 5, bw - 8, 5); }
    for (let j = y + 5; j < h - 4; j += 5) for (let i = bx + 5; i < bx + bw - 4; i += 4) if (r() < .32) { x.fillStyle = win[r() * win.length | 0]; x.globalAlpha = .35 + r() * .5; x.fillRect(i, j, 2, 2); x.globalAlpha = 1; }
    if (signs && r() < .5 && bw > 24) {
      const c = signs[r() * signs.length | 0], n = 2 + r() * 2 | 0, sx = bx + bw - 12, sy = y + 10;
      x.fillStyle = '#0a0612'; x.fillRect(sx - 2, sy - 2, 11, n * 9 + 3); x.strokeStyle = c; x.strokeRect(sx - 1.5, sy - 1.5, 10, n * 9 + 2);
      for (let k = 0; k < n; k++) sign(x, sx, sy + k * 9, r() * 8 | 0, 1, c);
      x.globalCompositeOperation = 'lighter'; x.globalAlpha = .5; x.drawImage(glow(c, 28), sx - 24, sy - 28 + n * 4); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    bx += bw + r() * 7 | 0;
  }
}
const W = 576, H = 300;
function layers(zone) {
  const z = ZONES[zone], r = rng(zone.length * 991 + zone.charCodeAt(1)), [s0, s1, s2] = z.sky, out = [];
  const [c0, x0] = sky(VIEW_W, H, z.sky); out.push({ c: c0, f: 0 });
  const [c1, x1] = make(W, H), [c2, x2] = make(W, H);
  const pipe = (x, px, py, w, h, col) => { x.fillStyle = mix(col, '#000000', .45); x.fillRect(px, py, w, h); x.fillStyle = col; if (w > h) { x.fillRect(px, py + 1, w, h * .4); x.fillStyle = mix(col, '#ffffff', .25); x.fillRect(px, py + 1, w, 1); } else { x.fillRect(px + 1, py, w * .4, h); x.fillStyle = mix(col, '#ffffff', .25); x.fillRect(px + 1, py, 1, h); } };
  if (zone === 'markt') {
    for (let y = -34; y <= 34; y++) for (let i = -34; i <= 34; i++) if (i * i + y * y < 34 * 34) { x0.fillStyle = y % 7 > 4 && y > 0 ? s1 : mix('#ff9ad0', '#7a1c66', Math.max(0, (y + 10) / 44)); x0.fillRect(280 + i, 90 + y, 1, 1); }
    city(x1, r, W, H, mix(s1, s0, .35), mix(s2, s1, .4), ['#ff8ad0', '#6fe0ff', '#ffd48a'], 90, 190);
    city(x2, r, W, H, mix(s0, '#000000', .1), s1, ['#ff5db0', '#38e8ff', '#ffc46a'], 50, 150, ['#ff3d9a', '#38e8ff', '#ffb02e', '#8a5cff']);
  } else if (zone === 'schacht') {
    for (let i = 0; i < W; i += 96) { x1.fillStyle = mix(s1, s0, .5); x1.fillRect(i, 0, 40, H); x1.fillStyle = mix(s2, s1, .5); x1.fillRect(i, 0, 2, H); for (let y = 10; y < H; y += 34) { x1.fillStyle = mix(s0, '#000000', .3); x1.fillRect(i + 8, y, 24, 20); if (r() < .45) { const c = r() < .5 ? '#ff7a3c' : '#ffb45a'; x1.fillStyle = mix(c, s1, .45); x1.fillRect(i + 10, y + 3, 20, 3); x1.fillRect(i + 10, y + 9, 20, 3); x1.globalCompositeOperation = 'lighter'; x1.globalAlpha = .35; x1.drawImage(glow(c, 26), i - 6, y - 16); x1.globalAlpha = 1; x1.globalCompositeOperation = 'source-over'; } } }
    for (let i = 0; i < 9; i++) pipe(x2, r() * W | 0, 0, 5 + r() * 8 | 0, H, mix(s2, s0, .45));
    for (let i = 0; i < 6; i++) pipe(x2, 0, 20 + i * 50 + r() * 20 | 0, W, 5 + r() * 5 | 0, mix(s1, '#6a4a4a', .3));
    x2.strokeStyle = mix(s0, '#000000', .4); x2.lineWidth = 2; for (let i = 0; i < 9; i++) { const a = i * 64; x2.beginPath(); x2.moveTo(a, 0); x2.quadraticCurveTo(a + 32, 60 + r() * 70, a + 64, 0); x2.stroke(); }
  } else if (zone === 'kuehl') {
    for (let i = 20; i < W; i += 112) { const h = 200; x1.fillStyle = mix(s1, s0, .2); x1.fillRect(i, 60, 70, h); x1.fillStyle = mix(s2, s1, .3); x1.fillRect(i + 4, 60, 12, h); x1.fillStyle = mix(s2, '#6fe9ff', .25); x1.fillRect(i + 6, 60, 3, h); for (let y = 80; y < 260; y += 44) { x1.fillStyle = s0; x1.fillRect(i, y, 70, 3); } x1.fillStyle = '#1f8f8a'; x1.fillRect(i + 48, 90, 8, 130); x1.fillStyle = '#7dffe0'; x1.fillRect(i + 49, 120 + (i % 60), 6, 100 - (i % 60)); x1.globalCompositeOperation = 'lighter'; x1.globalAlpha = .4; x1.drawImage(glow('#52ffd0', 50), i + 2, 110); x1.globalAlpha = 1; x1.globalCompositeOperation = 'source-over'; }
    for (let i = 0; i < 7; i++) pipe(x2, 0, 10 + i * 42 + r() * 16 | 0, W, 8 + r() * 6 | 0, mix(s1, s2, .3)); for (let i = 0; i < 6; i++) pipe(x2, r() * W | 0, 0, 12, H, mix(s2, s1, .4));
  } else if (zone === 'strom') {
    for (let i = 0; i < W; i += 72) { x1.fillStyle = mix(s1, s0, .4); x1.fillRect(i, 50, 46, H); x1.fillStyle = mix(s1, '#5d6780', .25); x1.fillRect(i, 50, 46, 2); for (let y = 58; y < H; y += 12) { x1.fillRect(i + 5, y, 36, 1); if (r() < .4) { x1.fillStyle = ['#ffe14a', '#ff7a3c', '#52ffd0'][r() * 3 | 0]; x1.fillRect(i + 36, y + 4, 3, 2); x1.fillStyle = mix(s1, '#5d6780', .25); } } }
    x2.strokeStyle = mix(s1, '#000000', .3); x2.lineWidth = 3; for (let i = 0; i < W; i += 144) { x2.fillStyle = mix(s1, '#000000', .2); x2.fillRect(i + 20, 0, 12, H); for (let y = 20; y < H; y += 28) { x2.fillStyle = mix(s1, '#5d6780', .3); x2.fillRect(i + 14, y, 24, 5); x2.fillRect(i + 17, y + 7, 18, 4); } for (let k = 0; k < 4; k++) { x2.beginPath(); x2.moveTo(i + 26, 30 + k * 60); x2.quadraticCurveTo(i + 98, 76 + k * 60, i + 170, 30 + k * 60); x2.stroke(); } }
  } else { // schrein: Serverracks und Torii
    for (let i = 0; i < W; i += 48) { x1.fillStyle = mix(s0, s1, .5); x1.fillRect(i, 30, 40, H); x1.fillStyle = mix(s1, s2, .3); x1.fillRect(i, 30, 40, 1); for (let y = 36; y < H; y += 7) { x1.fillStyle = s0; x1.fillRect(i + 3, y, 34, 5); for (let k = 0; k < 5; k++) if (r() < .4) { x1.fillStyle = r() < .7 ? '#ff4a4a' : '#ffd07a'; x1.globalAlpha = .7; x1.fillRect(i + 5 + k * 3, y + 2, 1, 1); x1.globalAlpha = 1; } } }
    for (const i of [60, 348]) { const a = '#8c1f2c', b = '#c93a3e', y = 96; x2.fillStyle = a; x2.fillRect(i + 22, y, 12, H); x2.fillRect(i + 126, y, 12, H); x2.fillStyle = b; x2.fillRect(i + 22, y, 4, H); x2.fillRect(i + 126, y, 4, H); x2.fillStyle = a; x2.fillRect(i + 8, y + 24, 144, 9); x2.fillRect(i - 4, y - 12, 168, 12); x2.fillStyle = b; x2.fillRect(i - 4, y - 12, 168, 4); x2.fillRect(i + 8, y + 24, 144, 3); x2.fillStyle = '#1a0710'; x2.fillRect(i - 8, y - 17, 176, 5); x2.fillRect(i + 70, y, 20, 24); sign(x2, i + 73, y + 4, 2, 2, '#ffd07a'); }
  }
  out.push({ c: c1, f: .18 }, { c: c2, f: .4 }); return out;
}
const cache = {};
export const zoneLayers = z => cache[z] ||= layers(z);

// Raumgrafik einmal pro Zustandsänderung zeichnen
export function paintRoom(level) {
  const { def, w, h } = level, z = ZONES[def.zone], [b0, b1, b2, b3] = z.base, [c, x] = make(level.pw, level.ph), lights = [], r = rng(def.cx * 77 + def.cy * 1301 + 5);
  const S = (i, j) => { const v = level.at(i, j); return v === T.SOLID || v === T.CRACK; }, P = (px, py, pw, ph, col) => { x.fillStyle = col; x.fillRect(px, py, pw, ph); };
  // Tiefe: Abstand zur Luft
  const depth = new Uint8Array(w * h).fill(9);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!S(i, j)) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const X = i + a, Y = j + b; if (X >= 0 && Y >= 0 && X < w && Y < h) depth[Y * w + X] = Math.min(depth[Y * w + X], Math.max(Math.abs(a), Math.abs(b))); }
  // Requisiten hinter der Spielfläche
  for (let i = 2; i < w - 2; i++) for (let j = 1; j < h; j++) {
    const X = i * TILE, Y = j * TILE;
    if (S(i, j) && !S(i, j - 1) && level.at(i, j) === T.SOLID && j > 2 && level.at(i, j - 1) === T.AIR && !S(i, j - 2)) {
      const q = r();
      if (q < .05) { P(X + 2, Y - 14, 12, 14, b1); P(X + 2, Y - 14, 12, 1, b3); P(X + 4, Y - 11, 8, 2, b2); P(X + 4, Y - 7, 8, 2, b2); P(X + 11, Y - 4, 1, 1, z.trim); }
      else if (q < .09) { P(X + 7, Y - 40, 2, 40, b2); P(X + 7, Y - 40, 1, 40, b3); P(X + 3, Y - 44, 10, 4, b2); P(X + 4, Y - 40, 8, 1, z.glow); lights.push({ x: X + 8, y: Y - 38, r: 44, c: z.glow, a: .5 }); }
      else if (q < .13) { P(X + 1, Y - 9, 9, 9, b2); P(X + 1, Y - 9, 9, 1, b3); P(X + 1, Y - 5, 9, 1, b1); P(X + 11, Y - 5, 5, 5, b1); P(X + 11, Y - 5, 5, 1, b2); }
      else if (q < .16 && def.zone === 'markt') { const col = r() < .5 ? '#ff3d9a' : '#38e8ff'; P(X + 1, Y - 34, 13, 24, '#0c0716'); x.strokeStyle = col; x.strokeRect(X + 1.5, Y - 33.5, 12, 23); sign(x, X + 4, Y - 31, r() * 8 | 0, 1, col); sign(x, X + 4, Y - 21, r() * 8 | 0, 1, col); P(X + 7, Y - 10, 2, 10, b2); lights.push({ x: X + 8, y: Y - 22, r: 40, c: col, a: .55, f: r() < .3 }); }
    }
    if (S(i, j - 1) && !S(i, j) && level.at(i, j) === T.AIR && !S(i, j + 2)) {
      const q = r();
      if (q < .07) { const n = 14 + r() * 26 | 0; P(X + 7, Y, 1, n, b2); if (q < .04) { const col = def.zone === 'markt' || def.zone === 'schrein' ? '#ff5a4a' : z.glow; P(X + 4, Y + n, 8, 10, mix(col, '#000000', .25)); P(X + 5, Y + n + 2, 6, 6, col); P(X + 6, Y + n + 3, 3, 3, '#fff3cf'); P(X + 5, Y + n - 1, 6, 1, b3); P(X + 5, Y + n + 10, 6, 1, b3); lights.push({ x: X + 8, y: Y + n + 5, r: 46, c: col, a: .5 }); } }
      else if (q < .1) for (let k = 0; k < 3; k++) P(X + 3 + k * 4, Y, 1, 6 + r() * 20, b1);
    }
  }
  // Kacheln
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = level.at(i, j), X = i * TILE, Y = j * TILE, q = r();
    if (v === T.SOLID || v === T.CRACK) {
      const d = depth[j * w + i], base = d <= 1 ? b1 : d === 2 ? mix(b0, b1, .5) : b0;
      P(X, Y, 16, 16, base);
      if (d <= 2) {
        const hi = mix(base, b2, .55), lo = mix(base, '#000000', .35);
        if (((i >> 1) + (j >> 1)) % 2) { P(X + (i % 2 ? 15 : 0), Y, 1, 16, lo); P(X, Y + (j % 2 ? 15 : 0), 16, 1, lo); if (i % 2 === 0 && j % 2 === 0) P(X + 2, Y + 2, 1, 1, hi); } else { P(X, Y + 7, 16, 1, lo); P(X, Y + 8, 16, 1, hi); }
        if (q < .06) { P(X + 3, Y + 4, 10, 8, lo); for (let k = 0; k < 3; k++) P(X + 4, Y + 5 + k * 2, 8, 1, hi); }
        else if (q < .09) { P(X, Y + 5, 16, 5, lo); P(X, Y + 5, 16, 2, b2); P(X, Y + 5, 16, 1, hi); }
        else if (q < .105) { P(X + 5, Y + 6, 6, 3, '#05040c'); P(X + 6, Y + 7, 4, 1, z.trim); }
        else if (q < .125) sign(x, X + 4, Y + 4, q * 1000 | 0, 1, hi);
      }
      const up = S(i, j - 1), dn = S(i, j + 1), le = S(i - 1, j), ri = S(i + 1, j);
      if (!le && i) { P(X, Y, 3, 16, b2); P(X, Y, 1, 16, b3); }
      if (!ri && i < w - 1) { P(X + 13, Y, 3, 16, mix(b1, '#000000', .3)); P(X + 15, Y, 1, 16, b2); }
      if (!dn && j < h - 1) { P(X, Y + 12, 16, 4, mix(b1, '#000000', .45)); P(X, Y + 12, 16, 1, b2); if (i % 3 === 0) P(X + 6, Y + 13, 4, 2, b2); }
      if (!up && j) {
        P(X, Y, 16, 5, b2); P(X, Y, 16, 2, b3); P(X, Y, 16, 1, mix(b3, '#ffffff', .35)); P(X, Y + 5, 16, 1, '#05040c');
        if (i % 4 === 0) P(X + 7, Y + 2, 2, 2, b1);
        if (i % 6 < 3 && def.zone !== 'schacht') P(X, Y + 3, 16, 1, z.trim);
        if (def.zone === 'schacht' && i % 5 === 0) for (let k = 0; k < 4; k++) P(X + k * 4, Y + 3, 2, 2, z.trim);
        if (i % 6 === 1 && def.zone !== 'schacht') lights.push({ x: X + 8, y: Y + 2, r: 26, c: z.trim, a: .3 });
      }
      if (v === T.CRACK) { P(X + 3, Y + 2, 1, 5, '#05040c'); P(X + 4, Y + 6, 4, 1, '#05040c'); P(X + 8, Y + 7, 1, 6, '#05040c'); P(X + 9, Y + 10, 4, 1, '#05040c'); P(X + 4, Y + 2, 1, 4, b3); P(X + 9, Y + 11, 3, 1, b3); }
    } else if (v === T.PLAT) {
      const L = level.at(i - 1, j) !== T.PLAT, Rr = level.at(i + 1, j) !== T.PLAT;
      P(X, Y, 16, 5, b2); P(X, Y, 16, 1, mix(b3, '#ffffff', .4)); P(X, Y + 1, 16, 1, b3); P(X, Y + 5, 16, 1, '#05040c'); for (let k = 1; k < 16; k += 5) P(X + k, Y + 3, 2, 1, b0);
      P(X + 2, Y + 6, 12, 1, b1); if (L) { P(X, Y, 2, 7, b3); P(X, Y + 7, 2, 2, z.glow); } if (Rr) { P(X + 14, Y, 2, 7, b3); P(X + 14, Y + 7, 2, 2, z.glow); }
    } else if (v === T.SPIKE) {
      P(X, Y + 8, 16, 8, b0); for (let k = 0; k < 4; k++) { P(X + k * 4 + 1, Y + 4, 1, 12, '#dfe6ff'); P(X + k * 4 + 2, Y + 7, 1, 9, '#8a93b8'); P(X + k * 4, Y + 10, 1, 6, '#5a6288'); } P(X, Y + 14, 16, 2, '#ff3a4a'); if (i % 3 === 0) lights.push({ x: X + 8, y: Y + 14, r: 24, c: '#ff3a4a', a: .5 });
    }
  }
  if (def.save) { const X = def.save.x * TILE, Y = def.save.y * TILE; const red = '#c93a3e'; P(X - 34, Y - 52, 5, 52, '#8c1f2c'); P(X - 34, Y - 52, 2, 52, red); P(X + 29, Y - 52, 5, 52, '#8c1f2c'); P(X + 29, Y - 52, 2, 52, red); P(X - 44, Y - 60, 88, 6, '#8c1f2c'); P(X - 44, Y - 60, 88, 2, red); P(X - 47, Y - 63, 94, 3, '#1a0710'); P(X - 38, Y - 45, 76, 4, '#8c1f2c'); P(X - 38, Y - 45, 76, 1, red); P(X - 8, Y - 22, 16, 22, '#2d0f1d'); P(X - 8, Y - 22, 16, 1, '#ffd07a'); P(X - 5, Y - 18, 10, 10, '#0c0410'); sign(x, X - 3, Y - 17, 2, 1, '#ffd07a'); P(X - 12, Y - 3, 24, 3, '#4c1a2b'); lights.push({ x: X, y: Y - 16, r: 70, c: '#ffd07a', a: .7 }); }
  if (def.goal) { const X = def.goal.x * TILE, Y = def.goal.y * TILE; P(X - 28, 32, 56, Y - 32, '#10060c'); for (const s of [-28, 22]) { P(X + s, 32, 6, Y - 32, b2); P(X + s, 32, 1, Y - 32, b3); } for (let y = 40; y < Y; y += 16) P(X - 20, y, 40, 1, mix('#ffd07a', '#10060c', .5)); P(X - 24, Y - 4, 48, 4, b3); P(X - 24, Y - 4, 48, 1, '#ffd07a'); lights.push({ x: X, y: Y - 30, r: 80, c: '#ffd07a', a: .8 }); }
  return { c, lights };
}
export { VIEW_H };
