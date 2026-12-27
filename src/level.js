// Laufzeit-Kopie eines Raums inklusive bereits geöffneter Tore und zerstörter Wände.
import { T, TILE } from './config.js';

export class Level {
  constructor(def, flags = {}) {
    this.def = def; this.w = def.w; this.h = def.h; this.t = def.t.slice();
    this.pw = def.w * TILE; this.ph = def.h * TILE;
    for (const d of def.doors) if (flags[d.id]) this.column(d, T.AIR);
    for (let i = 0; i < this.t.length; i++) if (this.t[i] === T.CRACK && flags[`crack_${def.id}_${i}`]) this.t[i] = T.AIR;
    if (!(def.arena && flags[`boss_${def.arena.boss}`])) for (const g of def.gates) if (g.closed) this.column(g, T.GATE);
  }
  column({ x, y, h }, v) { for (let j = y; j < y + h; j++) this.t[j * this.w + x] = v; }
  // Außerhalb links/rechts wird die Randspalte verlängert, damit Durchgänge offen bleiben.
  at(x, y) {
    if (y < 0 || y >= this.h) return T.SOLID;
    return this.t[y * this.w + (x < 0 ? 0 : x >= this.w ? this.w - 1 : x)];
  }
  blocks(x, y, dashing) {
    const v = this.at(x, y);
    return v === T.SOLID || v === T.CRACK || v === T.DOOR || v === T.GATE || (v === T.LASER && !dashing);
  }
  solidPx(px, py) { return this.blocks(Math.floor(px / TILE), Math.floor(py / TILE), false); }
  overlaps(b, type) {
    const x1 = Math.floor((b.x + b.w - 0.01) / TILE), y1 = Math.floor((b.y + b.h - 0.01) / TILE);
    for (let y = Math.floor(b.y / TILE); y <= y1; y++) for (let x = Math.floor(b.x / TILE); x <= x1; x++) if (this.at(x, y) === type) return true;
    return false;
  }
  // Verschiebt b achsenweise. Ergebnis: { x: -1|0|1, y: -1|0|1, laser }
  move(b, dx, dy, dashing = false, drop = false) {
    const hit = { x: 0, y: 0, laser: false };
    if (dx) {
      b.x += dx;
      const s = Math.sign(dx), tx = Math.floor((s > 0 ? b.x + b.w - 0.01 : b.x) / TILE);
      const y1 = Math.floor((b.y + b.h - 0.01) / TILE);
      for (let y = Math.floor(b.y / TILE); y <= y1; y++) if (this.blocks(tx, y, dashing)) {
        if (this.at(tx, y) === T.LASER) hit.laser = true;
        hit.x = s;
      }
      if (hit.x) b.x = s > 0 ? tx * TILE - b.w : (tx + 1) * TILE;
    }
    if (dy) {
      const oldFeet = b.y + b.h;
      b.y += dy;
      const s = Math.sign(dy), ty = Math.floor((s > 0 ? b.y + b.h - 0.01 : b.y) / TILE);
      const x1 = Math.floor((b.x + b.w - 0.01) / TILE);
      for (let x = Math.floor(b.x / TILE); x <= x1; x++) {
        if (this.blocks(x, ty, dashing)) { hit.y = s; if (this.at(x, ty) === T.LASER) hit.laser = true; }
        else if (s > 0 && !drop && this.at(x, ty) === T.PLAT && oldFeet <= ty * TILE + 0.01) hit.y = 1;
      }
      if (hit.y) b.y = s > 0 ? ty * TILE - b.h : (ty + 1) * TILE;
    }
    return hit;
  }
  sight(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6);
    for (let i = 1; i < n; i++) if (this.solidPx(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
    return true;
  }
}
