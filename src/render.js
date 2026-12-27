import { T, TILE, VIEW_W, VIEW_H, CELL_W, CELL_H, ZONES } from './config.js';
import { ROOMS } from './rooms.js';
import { buildSprites, ANCHOR } from './sprites.js';
import { zoneLayers, paintRoom, glow, mix } from './scenery.js';
import { text, wrap, width, GLYPH } from './font.js';
import { CHARGE } from './game.js';

export class Renderer {
  constructor(canvas) { this.cv = canvas; canvas.width = VIEW_W; canvas.height = VIEW_H; this.x = canvas.getContext('2d', { alpha: false }); this.x.imageSmoothingEnabled = false; this.s = buildSprites(); this.t = 0; this.scarf = null; this.ghosts = []; }
  R(x, y, w, h, c) { this.x.fillStyle = c; this.x.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  spr(c, x, y, flip) { const g = this.x; x = Math.round(x); y = Math.round(y); if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(c, -c.width, y); g.restore(); } else g.drawImage(c, x, y); }
  light(x, y, r, c, a = 1) { const g = this.x; g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glow(c, r), Math.round(x - r), Math.round(y - r)); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }

  backdrop(zone, cx, cy, ry) {
    for (const l of zoneLayers(zone)) {
      const y = -Math.round(ry * (l.c.height - VIEW_H));
      if (!l.f) { this.x.drawImage(l.c, 0, y); continue; }
      const o = Math.round(cx * l.f) % l.c.width; this.x.drawImage(l.c, -o, y); if (l.c.width - o < VIEW_W) this.x.drawImage(l.c, l.c.width - o, y);
    }
  }
  rain(cx, cy) {
    const g = this.x; g.fillStyle = '#9ad8ff'; g.globalAlpha = .28;
    for (let i = 0; i < 90; i++) { const sp = 5 + i % 4, x = ((i * 97 - this.t * 1.6 - cx * (.6 + i % 4 * .15)) % 400 + 400) % 400, y = ((i * 53 + this.t * sp - cy) % 230 + 230) % 230; g.fillRect(x | 0, y | 0, 1, 4 + i % 4); }
    g.globalAlpha = 1;
  }

  game(g) {
    this.t++;
    if (g.dirty || this.room !== g.room || this.owner !== g) { this.paint = paintRoom(g.level); if (this.room !== g.room || this.owner !== g) { this.scarf = null; this.ghosts = []; } this.room = g.room; this.owner = g; g.dirty = false; }
    const c = this.x, z = ZONES[g.room.zone], sh = g.shakeT ? Math.min(4, g.shakeT / 3) : 0;
    const cx = Math.round(g.cam.x + (Math.random() - .5) * sh * 2), cy = Math.round(g.cam.y + (Math.random() - .5) * sh * 2);
    this.backdrop(g.room.zone, cx + g.room.cx * CELL_W * TILE, cy, g.level.ph > VIEW_H + 8 ? g.cam.y / (g.level.ph - VIEW_H) : .7);
    if (g.room.rain) this.rain(cx, cy);
    c.save(); c.translate(-cx, -cy);
    c.drawImage(this.paint.c, 0, 0);
    this.fields(g, z);
    for (const l of this.paint.lights) if (l.x > cx - l.r && l.x < cx + VIEW_W + l.r && l.y > cy - l.r && l.y < cy + VIEW_H + l.r && !(l.f && (this.t + l.x) % 97 < 6)) this.light(l.x, l.y, l.r, l.c, l.a);
    for (const i of g.items) this.item(i);
    for (const f of g.foes) if (f.hp > 0) this.foe(f, g);
    if (g.bossDown && this.t % 4 < 2) this.light(g.bossDown.x + g.bossDown.w / 2, g.bossDown.y + g.bossDown.h / 2, 60, '#ffffff');
    if (g.mode !== 'dead') this.hero(g);
    for (const o of g.orbs) if (o.t < 380 || this.t % 6 < 3) { this.R(o.x + 1, o.y + 1, 6, 6, '#1f8f5a'); this.R(o.x + 2, o.y + 2, 4, 4, '#7dffb0'); this.R(o.x + 3, o.y + 2, 1, 1, '#fff'); this.light(o.x + 4, o.y + 4, 14, '#3dff9a', .6); }
    this.shots(g);
    for (const p of g.parts) { if (p.big) { c.globalAlpha = p.t / 40; const s = 4 + (22 - p.t) * .5; this.R(p.x - s / 2, p.y - s / 2, s, s, p.color); c.globalAlpha = 1; } else this.R(p.x, p.y, p.t > 12 ? 2 : 1, p.t > 12 ? 2 : 1, p.color); }
    c.restore();
    this.hud(g);
    if (g.fade) { c.globalAlpha = Math.min(1, g.fade / 16); this.R(0, 0, VIEW_W, VIEW_H, '#05040c'); c.globalAlpha = 1; }
    if (g.mode === 'item') this.itemCard(g);
  }
  // Laser, Tore, Bossgitter
  fields(g) {
    const L = g.level, x0 = Math.max(0, g.cam.x / TILE - 1 | 0), x1 = Math.min(L.w, x0 + 27), y0 = Math.max(0, g.cam.y / TILE - 1 | 0), y1 = Math.min(L.h, y0 + 17);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const v = L.at(x, y), X = x * TILE, Y = y * TILE;
      if (v === T.LASER) { const f = (this.t + y * 5) % 8 < 4; this.R(X + 3, Y, 2, 16, '#ff2a55'); this.R(X + 11, Y, 2, 16, '#ff2a55'); this.R(X + 7, Y, 2, 16, f ? '#ffd0dc' : '#ff6a8a'); if (L.blocks(x, y - 1) && L.at(x, y - 1) !== T.LASER) this.R(X + 1, Y, 14, 3, '#8a93b8'); if (L.at(x, y + 1) !== T.LASER) this.R(X + 1, Y + 13, 14, 3, '#8a93b8'); this.light(X + 8, Y + 8, 18, '#ff2a55', .6); }
      if (v === T.DOOR) { this.R(X + 1, Y, 14, 16, '#3a3410'); this.R(X + 1, Y, 2, 16, '#ffe14a'); this.R(X + 13, Y, 2, 16, '#a88a1a'); this.R(X + 5, Y + 3, 6, 10, '#17150a'); this.R(X + 7, Y + ((this.t >> 2) + y * 3) % 10 + 3, 2, 2, '#fff6c0'); this.light(X + 8, Y + 8, 18, '#ffe14a', .4); }
      if (v === T.GATE) { this.R(X + 2, Y, 12, 16, '#22263a'); this.R(X + 2, Y, 3, 16, '#6b7396'); for (let k = 0; k < 16; k += 8) { this.R(X + 5, Y + k, 9, 4, '#c93a3e'); } this.R(X + 13, Y, 1, 16, '#07060f'); }
    }
  }
  item(i) {
    const x = i.x * TILE + 8, y = i.y * TILE + 5 + Math.sin(this.t * .07) * 2, k = i.id.replace(/\d$/, ''), col = { herz: '#ff5a7a', schliff: '#9ad8ff', krallen: '#ffb45a', dash: '#a07aff', impuls: '#ffe14a' }[k];
    this.light(x, y, 34, col, .8 + Math.sin(this.t * .1) * .2);
    this.R(x - 6, y - 6, 12, 12, '#0a0812'); this.R(x - 5, y - 5, 10, 10, mix(col, '#0a0812', .55)); this.R(x - 5, y - 5, 10, 1, col); this.R(x - 5, y - 5, 1, 10, col);
    if (k === 'herz') { this.R(x - 3, y - 2, 2, 2, '#fff'); this.R(x + 1, y - 2, 2, 2, '#fff'); this.R(x - 3, y, 6, 1, '#fff'); this.R(x - 2, y + 1, 4, 1, '#fff'); this.R(x - 1, y + 2, 2, 1, '#fff'); }
    else if (k === 'krallen') for (let n = 0; n < 3; n++) { this.R(x - 3 + n * 3, y - 3, 1, 4, '#fff'); this.R(x - 4 + n * 3, y + 1, 1, 2, '#fff'); }
    else if (k === 'dash') { this.R(x - 1, y - 3, 3, 2, '#fff'); this.R(x - 1, y - 1, 2, 3, '#fff'); this.R(x + 1, y + 2, 2, 1, '#fff'); this.R(x - 4, y - 2, 2, 1, '#fff'); this.R(x - 4, y + 1, 2, 1, '#fff'); }
    else { this.R(x - 1, y - 4, 2, 8, '#fff'); this.R(x - 4, y - 1, 8, 2, '#fff'); this.R(x - 1, y - 1, 2, 2, col); }
  }
  foe(f, g) {
    const s = this.s, pick = (arr, i) => arr[Math.floor(i) % arr.length], fl = c => f.flash > 2 ? s.flash(c) : c;
    if (f.type === 'kumo') { this.spr(fl(pick(s.kumo, f.age / 5)), f.x - 4, f.y - 5); this.light(f.cx, f.cy, 14, '#ff3a4a', .4); }
    else if (f.type === 'chochin') { const a = f.state === 'aim'; this.spr(fl(s.chochin[a && f.t % 6 < 3 ? 1 : 0]), f.x - 3, f.y - 4); this.light(f.cx, f.cy, a ? 30 + f.t / 3 | 0 : 26, '#ff8a4a', .6); }
    else if (f.type === 'auge') {
      const c = Math.cos(f.aim), n = Math.sin(f.aim), x = this.x, X = f.cx, Y = f.cy;
      if (f.state === 'aim' || f.state === 'fire') { const on = f.state === 'fire' && f.t < 11; for (let k = 6; k < (on ? f.len || 200 : 200); k += on ? 1 : 5) { const px = X + c * k, py = Y + n * k; if (!on && g.level.solidPx(px, py)) break; if (on) { this.R(px - 2, py - 2, 5, 5, '#ff2a55'); } else this.R(px, py, 1, 1, f.t > 45 ? '#ffffff' : '#ff5a7a'); } if (on) for (let k = 6; k < (f.len || 200); k += 1) this.R(X + c * k, Y + n * k, 2, 2, '#fff'); if (on) this.light(X + c * f.len, Y + n * f.len, 26, '#ff2a55'); void x; }
      this.spr(fl(s.auge[0]), f.x - 3, f.y - 1); this.R(X - 1 + c * 2, Y + n * 2, 2, 2, '#fff'); this.light(X, Y, 16, '#ff3a4a', .5);
    } else if (f.type === 'ronin' || f.type === 'prototyp') {
      const set = f.type === 'ronin' ? s.ronin : s.proto, fr = f.state === 'walk' ? pick(set.walk, f.age / 7) : set[f.state === 'wave' ? 'fire' : f.state][0];
      this.spr(fl(fr), f.cx - ANCHOR.x, f.y + f.h - ANCHOR.y, f.face < 0);
      if (f.state === 'aim' && f.t > 6) { const X = f.cx - f.face * 12, Y = f.y - 2; this.R(X - 4, Y, 9, 1, '#fff'); this.R(X, Y - 4, 1, 9, '#fff'); this.light(X, Y, 18, '#ffffff', .8); }
      if (f.state === 'fire') for (let k = 0; k < 4; k++) this.R(f.cx - f.face * (10 + k * 9), f.y + 8 + k * 5, 10, 1, '#ffffff');
    } else if (f.type === 'oni') this.oni(f, g);
  }
  oni(f, g) {
    const s = this.s, ph = g.level.ph;
    this.light(f.cx, f.cy, 90, f.mad ? '#ff2a3a' : '#ff6a4a', .5);
    for (const h of f.hands) { // Kabel zur Maske
      for (let k = 1; k < 10; k++) { const t = k / 10, X = f.cx + h.s * 20 + (h.x + 13 - f.cx - h.s * 20) * t, Y = f.cy + (h.y - f.cy) * t + Math.sin(t * 3.14) * 16; this.R(X - 1, Y - 1, 3, 3, k % 2 ? '#3a3f5c' : '#525a7e'); }
      if (h.state === 'hover') { this.x.globalAlpha = .5; this.R(h.x + 3, 12 * TILE - 2, 20, 2, '#ff2a3a'); this.x.globalAlpha = 1; }
      this.spr(f.flash > 2 ? s.flash(s.claw[0]) : s.claw[h.state === 'stuck' || h.state === 'fall' ? 1 : 0], h.x - 4 + (h.state === 'hover' && h.t > 26 ? this.t % 2 : 0), h.y - 6);
    }
    if (f.beam) { const X = f.beam.x; if (f.beam.on) { this.R(X - 6, 2 * TILE, 12, ph - 4 * TILE, '#ff2a55'); this.R(X - 3, 2 * TILE, 6, ph - 4 * TILE, '#ffb0c4'); this.R(X - 1, 2 * TILE, 2, ph - 4 * TILE, '#fff'); for (let y = 40; y < ph - 30; y += 24) this.light(X, y, 34, '#ff2a55', .6); } else if (this.t % 6 < 3) this.R(X, 2 * TILE, 1, ph - 4 * TILE, '#ff5a7a'); }
    const m = s.oni[Math.min(3, Math.round(f.open * 3))]; this.spr(f.flash > 2 ? s.flash(m) : m, f.cx - 36, f.cy - 44);
    if (f.open > .6) this.light(f.cx, f.cy + 18, 30, '#ffb02e', .9);
  }
  hero(g) {
    const p = g.player, Y = this.s.yoru, moving = Math.abs(p.vx) > .3;
    let fr = p.stun ? Y.hurt[0] : p.dashT ? Y.dash[0] : p.wall ? Y.wall[0] : !p.ground ? (p.vy < 0 ? Y.jump[0] : Y.fall[0]) : moving ? Y.run[Math.floor(p.x / 7 * p.face + 8000) % 8] : g.saving && g.saving++ < 90 ? Y.kneel[0] : Y.idle[Math.floor(this.t / 14) % 4];
    if (g.throwT && !p.dashT && !p.wall && !(moving && p.ground && g.throwT < 6)) fr = g.throwDir < 0 ? Y.throwUp[0] : g.throwDir > 0 ? Y.throwDown[0] : Y.throw[0];
    const x = p.cx - ANCHOR.x, y = p.y + p.h - ANCHOR.y + 1, flip = p.face < 0;
    if (p.dashT && this.t % 2 === 0) this.ghosts.push({ x, y, flip, fr, t: 14 });
    this.ghosts = this.ghosts.filter(q => { this.x.globalAlpha = q.t / 22; this.spr(this.s.ghost(q.fr), q.x, q.y, q.flip); this.x.globalAlpha = 1; return --q.t > 0; });
    this.drawScarf(p.cx + fr.neck[0] * p.face, p.y + p.h + 1 + fr.neck[1], p.face, p, g.mode === 'item' || g.hitstop > 0);
    if (g.inv && !p.stun && this.t % 6 < 3 && g.mode === 'play') return;
    this.spr(p.stun > 8 ? this.s.flash(fr) : fr, x, y, flip);
    if (g.charge > 10) { const full = g.charge >= CHARGE; this.light(p.cx + p.face * 5, p.cy, full ? 24 + this.t % 4 : 12, '#ffe14a', full ? 1 : .6); if (full) for (let k = 0; k < 4; k++) { const a = this.t * .3 + k * 1.57; this.R(p.cx + Math.cos(a) * 13, p.cy + Math.sin(a) * 13, 2, 2, '#fff6c0'); } }
  }
  drawScarf(nx, ny, face, p, still) {
    if (!this.scarf || Math.hypot(this.scarf[0].x - nx, this.scarf[0].y - ny) > 60) this.scarf = Array.from({ length: 9 }, (_, i) => ({ x: nx - face * i * 3, y: ny, px: nx - face * i * 3, py: ny }));
    const s = this.scarf;
    if (!still) for (let i = 1; i < s.length; i++) { const q = s[i], vx = (q.x - q.px) * .86, vy = (q.y - q.py) * .86; q.px = q.x; q.py = q.y; q.x += vx - face * .16 + Math.sin(this.t * .13 + i * .7) * .1; q.y += vy + .07 + Math.sin(this.t * .19 + i) * .16; }
    s[0].x = nx; s[0].y = ny;
    for (let n = 0; n < 4; n++) for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = (d - 3.2) / d; b.x -= dx * k; b.y -= dy * k; }
    for (const [o, w, c] of [[0, 2, '#0a0812'], [0, 0, '']]) if (c) for (let i = 1; i < s.length; i++) this.seg(s[i - 1], s[i], (i < 6 ? 4 : 3) + w, c, o);
    for (let i = 1; i < s.length; i++) this.seg(s[i - 1], s[i], i < 6 ? 4 : 3, '#d81e5b', 0);
    for (let i = 1; i < s.length; i++) this.seg(s[i - 1], s[i], 1, '#ff7aa0', -1);
  }
  seg(a, b, w, c, oy) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)); for (let i = 0; i <= n; i++) this.R(a.x + (b.x - a.x) * i / n - w / 2, a.y + (b.y - a.y) * i / n - w / 2 + oy, w, w, c); }
  shots(g) {
    for (const s of g.shots) { const set = s.impulse ? this.s.impulse : this.s.star, c = set[s.stuck ? 1 : (s.t >> 1) % 6]; if (s.impulse) this.light(s.x + 7, s.y + 7, 30, '#ffe14a', .9); if (s.stuck && s.stuck > 14 && this.t % 4 < 2) continue; if (!s.stuck) for (let k = 1; k < 4; k++) this.R(s.x + s.w / 2 - s.vx * k * .8, s.y + s.h / 2 - s.vy * k * .8, 2, 2, s.impulse ? '#ffc93a' : '#5f8fd8'); this.spr(c, s.x + s.w / 2 - c.width / 2, s.y + s.h / 2 - c.height / 2); }
    for (const b of g.bullets) {
      const X = b.x + b.w / 2, Y = b.y + b.h / 2;
      if (b.kind === 'welle') { const h = 8 + (this.t % 4); for (let k = 0; k < 4; k++) this.R(X - 6 + k * 3, b.y + 12 - h + Math.abs(k - 1.5) * 3, 3, h - Math.abs(k - 1.5) * 3, k % 2 ? '#ffd07a' : '#ff6a3c'); this.light(X, Y, 20, '#ff6a3c', .8); }
      else if (b.kind === 'sichel') { const d = Math.sign(b.vx); for (let k = -7; k <= 7; k++) { const o = (1 - (k / 7) ** 2) * 6; this.R(X + d * o - 2, Y + k, 4, 1, '#e8f4ff'); this.R(X + d * (o - 4) - 1, Y + k, 2, 1, '#6fb0ff'); } this.light(X, Y, 20, '#6fb0ff', .7); }
      else { const c = b.kind === 'glut' ? '#ff4a3a' : '#ffb02e'; this.R(X - 3, Y - 3, 6, 6, '#3a0a10'); this.R(X - 2, Y - 3, 4, 6, c); this.R(X - 3, Y - 2, 6, 4, c); this.R(X - 1, Y - 1, 2, 2, '#fff'); this.light(X, Y, 16, c, .8); }
    }
  }

  // ---- Oberfläche
  panel(x, y, w, h, c = '#38e8ff') { this.x.globalAlpha = .88; this.R(x, y, w, h, '#0a0818'); this.x.globalAlpha = 1; this.R(x, y, w, 1, c); this.R(x, y + h - 1, w, 1, mix(c, '#0a0818', .5)); this.R(x, y, 1, h, mix(c, '#0a0818', .5)); this.R(x + w - 1, y, 1, h, mix(c, '#0a0818', .5)); this.R(x, y, 5, 3, c); this.R(x + w - 5, y + h - 3, 5, 3, c); }
  hud(g) {
    const n = g.maxHp / 10, low = g.hp <= g.maxHp * .25 && this.t % 30 < 15;
    this.x.globalAlpha = .75; this.R(6, 6, n * 6 + 5, 13, '#0a0818'); this.x.globalAlpha = 1; this.R(6, 6, 2, 13, '#ff3d7a');
    for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(1, (g.hp - i * 10) / 10)); this.R(10 + i * 6, 9, 5, 7, '#251a35'); if (v) { this.R(10 + i * 6, 9, 5 * v, 7, low ? '#ff4a5e' : '#38e8ff'); this.R(10 + i * 6, 9, 5 * v, 2, low ? '#ffb0b8' : '#c8fbff'); } }
    if (g.abilities.impuls) { this.R(10, 21, 40, 3, '#251a35'); this.R(10, 21, Math.min(1, g.charge / CHARGE) * 40, 3, g.charge >= CHARGE ? '#fff6c0' : '#ffb02e'); }
    // Minikarte
    const mx = VIEW_W - 47, my = 6; this.x.globalAlpha = .75; this.R(mx, my, 41, 23, '#0a0818'); this.x.globalAlpha = 1;
    this.x.save(); this.x.beginPath(); this.x.rect(mx, my, 41, 23); this.x.clip(); this.mapCells(g, mx + 16 - g.cell.x * 8, my + 9 - g.cell.y * 5, 8, 5); this.x.restore();
    if (g.boss) { const w = 200, x = 92, y = 196; text(this.x, g.boss.name, VIEW_W / 2, y - 10, { align: 'center', color: '#ffd07a' }); this.R(x - 2, y, w + 4, 7, '#0a0818'); this.R(x, y + 2, w, 3, '#3a1020'); this.R(x, y + 2, w * Math.max(0, g.boss.hp / g.boss.maxHp), 3, '#ff3a4a'); }
    const b = g.banner; if (b?.t && g.mode === 'play' && !g.boss) { this.x.globalAlpha = Math.min(1, b.t / 25); if (b.zone) { text(this.x, ZONES[g.room.zone].name, VIEW_W / 2, 44, { align: 'center', scale: 2, color: ZONES[g.room.zone].glow }); text(this.x, b.text, VIEW_W / 2, 64, { align: 'center' }); } else text(this.x, b.text, VIEW_W / 2, 30, { align: 'center' }); this.x.globalAlpha = 1; }
    if (g.toast) { const w = width(g.toast.text) + 16; this.panel((VIEW_W - w) / 2, 172, w, 15, '#ffd07a'); text(this.x, g.toast.text, VIEW_W / 2, 175, { align: 'center' }); }
  }
  mapCells(g, ox, oy, w, h) {
    for (const r of ROOMS) for (let j = 0; j < r.ch; j++) for (let i = 0; i < r.cw; i++) {
      const X = r.cx + i, Y = r.cy + j; if (!g.visited[`${X},${Y}`]) continue;
      const x = ox + X * w, y = oy + Y * h, z = ZONES[r.zone], line = z.glow; this.R(x, y, w, h, mix(z.trim, '#0a0818', .68));
      if (!i) this.R(x, y, 1, h, line); if (i === r.cw - 1) this.R(x + w - 1, y, 1, h, line); if (!j) this.R(x, y, w, 1, line); if (j === r.ch - 1) this.R(x, y + h - 1, w, 1, line);
      const d = Math.max(1, h * .4 | 0);
      if (!i && r.exits.includes('L' + Y)) this.R(x, y + (h - d) / 2, 1, d, mix(z.trim, '#0a0818', .68)); if (i === r.cw - 1 && r.exits.includes('R' + Y)) this.R(x + w - 1, y + (h - d) / 2, 1, d, mix(z.trim, '#0a0818', .68));
      if (r.save) this.R(x + w / 2 - 1, y + h / 2 - 1, 2, 2, '#fff');
      if (h > 8) for (const it of g.room === r ? g.items : r.items.filter(q => !g.flags['item_' + q.id])) if ((it.x / CELL_W | 0) === i && (it.y / CELL_H | 0) === j) { this.R(x + w / 2 - 2, y + h / 2 - 2, 4, 4, '#ffe14a'); }
    }
    if (this.t % 30 < 20) this.R(ox + g.cell.x * w + 2, oy + g.cell.y * h + 1, w - 4, h - 2, '#ff3d7a');
  }
  map(g, input) {
    this.x.globalAlpha = .9; this.R(0, 0, VIEW_W, VIEW_H, '#07060f'); this.x.globalAlpha = 1;
    text(this.x, 'KARTE', 14, 12, { scale: 2, color: '#38e8ff' }); text(this.x, ZONES[g.room.zone].name + ' / ' + g.room.name, 14, 32);
    this.mapCells(g, 16, 34, 30, 22);
    const x = 270; text(this.x, 'FÄHIGKEITEN', x, 50, { color: '#ffb45a' });
    ['krallen', 'dash', 'impuls'].forEach((a, i) => text(this.x, g.abilities[a] ? { krallen: 'WANDKRALLEN', dash: 'SCHATTENSCHRITT', impuls: 'IMPULSSTERN' }[a] : '- - -', x, 64 + i * 12, { color: g.abilities[a] ? '#e8ecff' : '#565b7c' }));
    text(this.x, `UPGRADES ${g.found}/${g.total}`, x, 108); text(this.x, `ERKUNDET ${g.percent}%`, x, 120);
    this.R(x, 138, 4, 4, '#ffe14a'); text(this.x, 'GEGENSTAND', x + 9, 136, { color: '#a5abc9' }); this.R(x + 1, 151, 2, 2, '#fff'); text(this.x, 'SPEICHERSCHREIN', x + 9, 148, { color: '#a5abc9' });
    text(this.x, input.label('map') + ': ZURÜCK', VIEW_W / 2, 200, { align: 'center', color: '#a5abc9' });
  }
  itemCard(g) {
    const m = g.message, k = Math.min(1, m.t / 12), lines = wrap(m.text, 44), h = (48 + lines.length * 11) * k; this.panel(50, 108 - h / 2, 284, h, '#ffe14a'); if (k < 1) return;
    let y = 118 - h / 2; text(this.x, m.name, VIEW_W / 2, y, { align: 'center', scale: 2, color: '#ffe14a' }); y += 21; for (const l of lines) { text(this.x, l, VIEW_W / 2, y, { align: 'center' }); y += 11; }
    const hint = m.key ? 'TASTE: ' + this.input.label(m.key) : ''; if (m.t > 40) text(this.x, (hint ? hint + '   ' : '') + '› WEITER', VIEW_W / 2, y + 1, { align: 'center', color: '#a5abc9' });
  }
  logo(y) {
    const str = 'CYBERVANIA', s = 5, x0 = Math.round((VIEW_W - str.length * 6 * s + s) / 2), cols = ['#ffffff', '#c8fbff', '#6ff0ff', '#38b8ff', '#ff3d9a', '#ff5db0', '#ffb0d0'];
    for (const [d, f] of [[4, () => '#05040c'], [3, () => '#3a0f4a'], [2, () => '#5e1a70'], [0, r => cols[r]]]) [...str].forEach((ch, i) => GLYPH[ch].forEach((col, cx) => { for (let r = 0; r < 7; r++) if (col >> r & 1) this.R(x0 + (i * 6 + cx) * s + d, y + r * s + d, s, s, f(r)); }));
    this.R(x0 - 16, y + 19, 332, 1, '#05040c'); const gx = (this.t * 3) % 700 - 100; if (gx < 340) { this.light(x0 + gx, y + 19, 26, '#ffffff', .7); this.R(x0 + gx - 12, y + 19, 24, 1, '#fff'); }
  }
  title(menu, input) {
    this.t++; this.backdrop('markt', this.t * .35, 0, .75); this.rain(0, 0);
    // Dachkante mit Figur
    this.R(0, 176, VIEW_W, 40, '#120a22'); this.R(0, 176, VIEW_W, 2, '#67399a'); this.R(0, 176, VIEW_W, 1, '#b48ae8'); for (let i = 0; i < VIEW_W; i += 24) { this.R(i, 182, 22, 34, '#1a1030'); this.R(i, 182, 22, 1, '#3c2163'); }
    this.R(300, 150, 40, 26, '#1a1030'); this.R(300, 150, 40, 2, '#67399a'); this.light(320, 140, 60, '#ff3d9a', .35);
    const fr = this.s.yoru.idle[Math.floor(this.t / 16) % 4]; this.drawScarf(320 - fr.neck[0], 151 + fr.neck[1], -1, null, false); this.spr(fr, 320 - 84 + ANCHOR.x, 151 - ANCHOR.y, true);
    this.logo(30); this.x.globalAlpha = .72; this.R(40, 88, 140, menu.items.length * 15 + 8, '#0a0818'); this.x.globalAlpha = 1; this.menu(menu, 56, 96, input);
    text(this.x, 'ABSCHNITT 1: DER AUFSTIEG', 14, 200, { color: '#a58ad0' }); text(this.x, 'V0.1', VIEW_W - 14, 200, { align: 'right', color: '#a58ad0' });
  }
  menu(menu, x, y) {
    menu.items.forEach((it, i) => { const on = i === menu.i, t = typeof it.label === 'function' ? it.label() : it.label, Y = y + i * 15; it.box = [x - 12, Y - 4, Math.max(130, width(t) + 24), 15]; if (on) { this.x.globalAlpha = .8; this.R(...it.box, '#1c1038'); this.x.globalAlpha = 1; this.R(it.box[0], it.box[1], 2, 15, '#ff3d9a'); } text(this.x, t, x, Y, { color: on ? '#ffffff' : '#b9b2dc' }); });
  }
  pause(menu) { this.x.globalAlpha = .72; this.R(0, 0, VIEW_W, VIEW_H, '#07060f'); this.x.globalAlpha = 1; text(this.x, menu.title, VIEW_W / 2, 34, { align: 'center', scale: 2, color: '#38e8ff' }); this.menu(menu, 132, 66); }
  help(menu, input) {
    this.x.globalAlpha = .88; this.R(0, 0, VIEW_W, VIEW_H, '#07060f'); this.x.globalAlpha = 1; text(this.x, menu.title, VIEW_W / 2, 14, { align: 'center', scale: 2, color: '#38e8ff' });
    text(this.x, 'TASTATUR', 150, 40, { color: '#ffb45a' }); text(this.x, 'GAMEPAD', 286, 40, { color: '#ffb45a' });
    [['LAUFEN', 'A D / PFEILE', 'STICK'], ['ZIELEN', 'W S / PFEILE', 'STICK'], ['SPRINGEN', 'LEERTASTE', 'A'], ['WURFSTERN', 'J ODER X', 'X ODER Y'], ['SCHATTENSCHRITT', 'K ODER SHIFT', 'B ODER RB'], ['DURCH PLATTFORM', 'S + LEERTASTE', 'UNTEN + A'], ['KARTE', 'M ODER TAB', 'ANSICHT'], ['PAUSE', 'ESC ODER P', 'MENÜ'], ['VOLLBILD', 'F', '-']].forEach((r, i) => { text(this.x, r[0], 40, 55 + i * 14, { color: '#a5abc9' }); text(this.x, r[1], 150, 55 + i * 14); text(this.x, r[2], 286, 55 + i * 14); });
    this.menu(menu, 172, 192);
  }
  lines(arr, y, t) { arr.forEach((l, i) => { const n = Math.max(0, Math.floor((t - i * 40) / 1.2)); text(this.x, l.slice(0, n), VIEW_W / 2 - width(l) / 2, y + i * 16); }); }
  intro(t, input) {
    this.t++; this.backdrop('schacht', 0, this.t * .4, Math.min(1, t / 500)); this.x.globalAlpha = .62; this.R(0, 0, VIEW_W, VIEW_H, '#05040c'); this.x.globalAlpha = 1;
    this.lines(['DER TURM HAGANE GEHÖRT DEM ONI-KERNEL.', 'ER HAT DEINEN CLAN GELÖSCHT, NAME FÜR NAME.', 'DICH HAT ER NUR IN DEN SCHACHT GEWORFEN.', '', 'SEIN FEHLER, YORU.'], 62, t); if (t > 200) text(this.x, input.label('jump') + ' ›', VIEW_W / 2, 186, { align: 'center', color: '#a5abc9' });
  }
  dead(g, menu) { this.x.globalAlpha = Math.min(.8, g.deadT / 90); this.R(0, 0, VIEW_W, VIEW_H, '#1a0410'); this.x.globalAlpha = 1; if (g.deadT > 70) { text(this.x, 'SIGNAL VERLOREN', VIEW_W / 2, 74, { align: 'center', scale: 2, color: '#ff4a6a' }); this.menu(menu, 140, 116); } }
  end(g) {
    const t = g.endT; this.x.globalAlpha = Math.min(.85, t / 80); this.R(0, 0, VIEW_W, VIEW_H, '#0a0410'); this.x.globalAlpha = 1; if (t < 70) return;
    const s = Math.floor(g.time / 60), z = n => String(n).padStart(2, '0');
    text(this.x, 'ABSCHNITT 1 GESCHAFFT', VIEW_W / 2, 42, { align: 'center', scale: 2, color: '#ffd07a' }); text(this.x, 'ÜBER DIR BRENNT DAS LICHT DER OBERSTADT.', VIEW_W / 2, 68, { align: 'center' });
    [['ZEIT', `${z(s / 3600 | 0)}:${z((s / 60 | 0) % 60)}:${z(s % 60)}`], ['UPGRADES', `${g.found}/${g.total}`], ['ERKUNDET', g.percent + '%'], ['ABSTÜRZE', g.deaths]].forEach(([a, b], i) => { text(this.x, a, 128, 98 + i * 14, { color: '#a5abc9' }); text(this.x, b, 256, 98 + i * 14, { align: 'right' }); });
    if (t > 130) text(this.x, this.input.label('jump') + ' › TITEL', VIEW_W / 2, 176, { align: 'center', color: '#a5abc9' });
  }
}
