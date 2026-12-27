// Gegner: Verhalten ohne Zeichencode. Darstellung siehe render.js.
import { T, TILE } from './config.js';

const DEF = {
  kumo:   { w: 16, h: 12, hp: 3, dmg: 10 },
  chochin:{ w: 14, h: 18, hp: 3, dmg: 10 },
  auge:   { w: 14, h: 12, hp: 4, dmg: 8 },
  ronin:  { w: 14, h: 28, hp: 8, dmg: 15 },
  prototyp:{ w: 20, h: 40, hp: 45, dmg: 15, boss: true, name: 'RONIN-PROTOTYP 07' },
};

export class Foe {
  constructor(type, tx, ty) {
    Object.assign(this, DEF[type]); this.type = type; this.maxHp = this.hp;
    this.x = tx * TILE + 8 - this.w / 2; this.y = type === 'auge' ? ty * TILE : ty * TILE - this.h;
    this.hx = this.x; this.hy = this.y; this.vx = 0; this.vy = 0; this.face = -1; this.flash = 0;
    this.state = 'walk'; this.t = 0; this.age = (tx * 37 + ty * 11) % 100; this.aim = Math.PI / 2; this.armor = 1; this.ground = false;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  set(s) { this.state = s; this.t = 0; }

  update(g) {
    this.age++; this.t++; if (this.flash) this.flash--;
    this[this.type](g);
  }
  gravity(g) {
    this.vy = Math.min(this.vy + .28, 5);
    const h = g.level.move(this, this.vx, this.vy);
    this.ground = h.y > 0; if (h.y) this.vy = 0;
    return h;
  }
  ledge(g) {
    const px = this.face > 0 ? this.x + this.w + 2 : this.x - 2, tx = Math.floor(px / TILE), ty = Math.floor((this.y + this.h + 4) / TILE);
    return (!g.level.blocks(tx, ty) && g.level.at(tx, ty) !== T.PLAT) || px < 24 || px > g.level.pw - 24;
  }
  patrol(g, v) {
    this.vx = this.face * v;
    const h = this.gravity(g);
    if (h.x || (this.ground && this.ledge(g))) this.face *= -1;
  }
  kumo(g) { this.patrol(g, .55); }

  chochin(g) {
    const p = g.player, dx = p.cx - this.cx, dy = p.cy - this.cy, d = Math.hypot(dx, dy);
    this.face = dx < 0 ? -1 : 1;
    this.x += (this.hx + Math.sin(this.age * .021) * 22 - this.x) * .05;
    this.y += (this.hy + Math.sin(this.age * .05) * 6 - this.y) * .08;
    if (this.state === 'walk') { if (this.t > 90 && d < 150 && g.level.sight(this.cx, this.cy, p.cx, p.cy)) { this.set('aim'); g.sfx('charge'); } }
    else if (this.t > 32) { g.shoot(this.cx, this.cy + 4, dx / d * 1.6, dy / d * 1.6, 'funke', 10); g.sfx('spit'); this.set('walk'); }
  }
  auge(g) {
    const p = g.player, dx = p.cx - this.cx, dy = p.cy - this.cy, want = Math.atan2(dy, dx);
    const sees = Math.hypot(dx, dy) < 190 && dy > 0 && g.level.sight(this.cx, this.cy + 8, p.cx, p.cy);
    const turn = () => { let a = want - this.aim; a = Math.atan2(Math.sin(a), Math.cos(a)); this.aim += Math.max(-.03, Math.min(.03, a)); };
    if (this.state === 'walk') { this.aim += (Math.PI / 2 + Math.sin(this.age * .015) * .7 - this.aim) * .05; if (sees && this.t > 70) { this.set('aim'); g.sfx('charge'); } }
    else if (this.state === 'aim') { if (this.t < 45) turn(); if (this.t > 58) { this.set('fire'); g.sfx('beam'); } if (!sees && this.t < 30) this.set('walk'); }
    else {
      const c = Math.cos(this.aim), s = Math.sin(this.aim);
      let len = 8; while (len < 260 && !g.level.solidPx(this.cx + c * len, this.cy + s * len)) len += 4;
      this.len = len;
      const px = p.cx - this.cx, py = p.cy - this.cy, along = px * c + py * s, off = Math.abs(px * s - py * c);
      if (this.t < 10 && along > 0 && along < len + 6 && off < 9) g.hurt(12, this.cx);
      if (this.t > 14) this.set('walk');
    }
  }
  ronin(g) {
    const p = g.player, dx = p.cx - this.cx, near = Math.abs(dx) < 92 && Math.abs(p.cy - this.cy) < 34;
    if (this.state === 'walk') {
      this.patrol(g, .5);
      if (near && this.t > 40 && this.ground && g.level.sight(this.cx, this.cy, p.cx, p.cy)) { this.face = Math.sign(dx) || 1; this.set('aim'); g.sfx('blade'); }
    } else if (this.state === 'aim') { this.vx = 0; this.gravity(g); if (this.t > 26) { this.set('fire'); g.sfx('slash'); } }
    else if (this.state === 'fire') {
      this.vx = this.ledge(g) ? 0 : this.face * 3.7; this.gravity(g);
      g.hitbox(this.face > 0 ? this.x + this.w : this.x - 18, this.y + 6, 18, 16, 18, this.cx);
      if (this.t > 16) this.set('rest');
    } else { this.vx = 0; this.gravity(g); if (this.t > 45) this.set('walk'); }
  }
  // Zwischenboss: Klinge, Sprungattacke mit Druckwelle, Sichelwellen
  prototyp(g) {
    const p = g.player, dx = p.cx - this.cx, mad = this.hp < this.maxHp / 2;
    if (this.state === 'walk') {
      this.face = Math.sign(dx) || 1; this.vx = this.face * (mad ? 1.1 : .8); this.gravity(g);
      if (this.t > (mad ? 34 : 55)) {
        const r = Math.random();
        this.next = Math.abs(dx) < 90 && r < .5 ? 'fire' : r < .75 ? 'leap' : 'wave';
        this.set('aim'); g.sfx('blade');
      }
    } else if (this.state === 'aim') {
      this.vx = 0; this.gravity(g);
      if (this.t > (mad ? 20 : 28)) {
        this.set(this.next); this.shots = 0;
        if (this.next === 'leap') { this.vy = -6; this.vx = Math.max(-3, Math.min(3, dx / 42)); g.sfx('jump'); } else if (this.next === 'fire') g.sfx('slash');
      }
    } else if (this.state === 'fire') {
      this.vx = this.face * 4.4; this.gravity(g);
      g.hitbox(this.face > 0 ? this.x + this.w : this.x - 24, this.y + 8, 24, 24, 20, this.cx);
      if (this.t > 20) this.set('rest');
    } else if (this.state === 'leap') {
      this.gravity(g);
      if (this.ground && this.t > 4) { for (const s of [-1, 1]) g.shoot(this.cx + s * 14, this.y + this.h - 7, s * 2.4, 0, 'welle', 14); g.shake(6); g.sfx('slam'); this.vx = 0; this.set('rest'); }
    } else if (this.state === 'wave') {
      this.vx = 0; this.gravity(g); this.face = Math.sign(dx) || 1;
      if (this.t % 18 === 6 && this.shots < (mad ? 3 : 2)) { g.shoot(this.cx + this.face * 14, this.y + (this.shots % 2 ? 10 : 30), this.face * 3, 0, 'sichel', 14); this.shots++; g.sfx('slash'); }
      if (this.t > 62) this.set('rest');
    } else { this.vx = 0; this.gravity(g); if (this.t > (mad ? 28 : 44)) this.set('walk'); }
  }
}

// Endgegner des Abschnitts: schwebende Maske mit zwei Greifhänden.
// Trefferfenster: Der Kern liegt nur frei, während sie angreift oder sich erholt.
export class Oni {
  constructor(tx, ty) {
    this.type = 'oni'; this.name = 'ONI-KERNEL'; this.boss = true; this.w = 52; this.h = 56; this.hp = this.maxHp = 80; this.dmg = 15;
    this.x = tx * TILE - 26; this.y = ty * TILE - 40; this.hx = this.x; this.hy = this.y; this.flash = 0; this.age = 0; this.t = 0;
    this.state = 'idle'; this.open = 0; this.turn = 0; this.face = -1;
    this.hands = [-1, 1].map(s => ({ s, x: this.cx + s * 70, y: this.cy + 20, w: 26, h: 26, state: 'float', t: 0 }));
    this.beam = null;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get armor() { return this.open > .6 ? 1 : .35; }
  get mad() { return this.hp < this.maxHp / 2; }
  set(s) { this.state = s; this.t = 0; }
  update(g) {
    this.age++; this.t++; if (this.flash) this.flash--;
    const p = g.player, floor = 12 * TILE, wantOpen = ['fan', 'sweep', 'rest'].includes(this.state);
    this.open += ((wantOpen ? 1 : 0) - this.open) * .12;
    this.y += (this.hy + Math.sin(this.age * .03) * 6 - this.y) * .06;
    if (this.state !== 'sweep') this.x += (this.hx + Math.sin(this.age * .012) * 70 - this.x) * .03;

    if (this.state === 'idle') {
      if (this.t > (this.mad ? 35 : 60)) { this.set(['slam', 'fan', 'slam', 'sweep'][this.turn++ % 4]); this.count = 0; }
    } else if (this.state === 'slam') {
      const max = this.mad ? 4 : 3, h = this.hands[this.count % 2];
      if (h.state === 'float' && this.count < max && this.t > 8) { h.state = 'hover'; h.t = 0; }
      if (h.state === 'back') { this.count++; this.t = 0; }
      if (this.count >= max) this.set('rest');
    } else if (this.state === 'fan') {
      if (this.t === 1) g.sfx('charge');
      const n = this.mad ? 7 : 5;
      if (this.t === 40 || this.t === 75 || (this.mad && this.t === 110)) {
        const a = Math.atan2(p.cy - this.cy - 14, p.cx - this.cx);
        for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .26; g.shoot(this.cx, this.cy + 14, Math.cos(b) * 1.9, Math.sin(b) * 1.9, 'glut', 12); }
        g.sfx('spit');
      }
      if (this.t > 135) this.set('idle');
    } else if (this.state === 'sweep') { // Laserwand quert die Halle: mit Schattenschritt hindurch
      if (this.t === 1) { this.dir = p.cx > g.level.pw / 2 ? 1 : -1; g.sfx('charge'); }
      const start = this.dir > 0 ? 5 * TILE : g.level.pw - 5 * TILE;
      if (this.t < 55) this.beam = { x: start, on: false };
      else {
        if (this.t === 55) g.sfx('beam');
        const x = start + this.dir * (this.t - 55) * (this.mad ? 2.7 : 2.1);
        this.beam = { x, on: true };
        if (Math.abs(p.cx - x) < 9) g.hurt(20, x - this.dir * 10);
        if (x < 4 * TILE || x > g.level.pw - 4 * TILE) { this.beam = null; this.set('rest'); }
      }
    } else if (this.t > (this.mad ? 60 : 90)) this.set('idle');

    for (const h of this.hands) {
      h.t++;
      const to = (x, y, k) => { h.x += (x - h.x) * k; h.y += (y - h.y) * k; };
      if (h.state === 'float') to(this.cx + h.s * 62 - 13, this.cy + 14 + Math.sin(this.age * .05 + h.s) * 8, .08);
      else if (h.state === 'hover') { to(p.cx - 13, 3 * TILE, .1); if (h.t > (this.mad ? 34 : 46)) { h.state = 'fall'; h.t = 0; h.vy = 1; } }
      else if (h.state === 'fall') {
        if (h.t > 10) { h.vy = Math.min(h.vy + .8, 9); h.y += h.vy; }
        if (h.y + h.h >= floor) { h.y = floor - h.h; h.state = 'stuck'; h.t = 0; g.shake(7); g.sfx('slam'); for (const s of [-1, 1]) g.shoot(h.x + 13 + s * 14, floor - 7, s * 2.2, 0, 'welle', 14); }
      } else if (h.state === 'stuck') { if (h.t > 26) { h.state = 'back'; h.t = 0; } }
      else { to(this.cx + h.s * 62 - 13, this.cy + 14, .1); if (h.t > 20) h.state = 'float'; }
      if (h.state === 'fall' || h.state === 'hover' || h.state === 'float') { if (h.state === 'fall') g.hitbox(h.x + 3, h.y, 20, 26, 18, h.x + 13); }
    }
  }
}
