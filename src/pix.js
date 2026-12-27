// Pixelpuffer für prozedural gezeichnete Sprites: harte Kanten, begrenzte Palette, automatische Außenlinie.
export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  disc(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.set(x, y, c); }
  line(x0, y0, x1, y1, t, c) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5)), o = (t - 1) / 2;
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n - o), y = Math.round(y0 + (y1 - y0) * i / n - o); this.rect(x, y, t, t, c); }
  }
  // Gliedmaße mit Licht von links oben
  limb(x0, y0, x1, y1, t, [dark, mid, light]) { this.line(x0, y0, x1, y1, t, mid); if (t > 2) this.line(x0 + 1, y0 + 1, x1 + 1, y1 + 1, t - 1, dark); this.line(x0, y0, x1, y1, Math.max(1, t - 2), mid); if (light) this.line(x0 - 1, y0 - (t > 3 ? 1 : 0), x1 - 1, y1 - 1, 1, light); }
  poly(pts, c) {
    const ys = pts.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach(([x0, y0], i) => { const [x1, y1] = pts[(i + 1) % pts.length]; if ((y0 <= y) !== (y1 <= y)) xs.push(x0 + (y - y0) / (y1 - y0) * (x1 - x0)); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.set(x, y, c);
    }
  }
  mirror() { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w / 2; x++) this.d[y * this.w + this.w - 1 - x] = this.d[y * this.w + x]; return this; }
  outline(c) {
    const o = this.d.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) o[y * this.w + x] = c;
    this.d = o; return this;
  }
  art(rows, pal, ox = 0, oy = 0) { rows.forEach((r, y) => [...r].forEach((ch, x) => pal[ch] && this.set(ox + x, oy + y, pal[ch]))); return this; }
  canvas() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const x = c.getContext('2d');
    for (let i = 0; i < this.d.length; i++) if (this.d[i]) { x.fillStyle = this.d[i]; x.fillRect(i % this.w, i / this.w | 0, 1, 1); }
    return c;
  }
}
export function tint(src, color) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c;
}
