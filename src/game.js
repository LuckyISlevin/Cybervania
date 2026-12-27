// Spielzustand und Regeln. Kein DOM, damit Node-Tests ihn direkt fahren können.
import { T, TILE, CELL_W, CELL_H, VIEW_W, VIEW_H, ABILITIES, UPGRADES } from './config.js';
import { ROOM, roomAt, TOTAL_UPGRADES } from './rooms.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Foe, Oni } from './enemies.js';

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const CHARGE = 34;

export class Game {
  constructor({ sfx = () => {}, save = null, options = {} } = {}) {
    this.sfx = sfx; this.options = options; this.onSave = () => {};
    this.flags = {}; this.abilities = {}; this.visited = {}; this.time = 0; this.deaths = 0;
    this.maxHp = 100; this.dmg = 1; this.found = 0;
    this.spawnPoint = { room: 'abwurf', x: ROOM.abwurf.spawn.x * TILE, y: ROOM.abwurf.spawn.y * TILE - 24 };
    if (save) Object.assign(this, structuredClone(save));
    this.hp = this.maxHp; this.mode = 'play'; this.frame = 0; this.fade = 30; this.message = null; this.toast = null;
    this.player = new Player(this.spawnPoint.x, this.spawnPoint.y, this.abilities);
    this.enter(ROOM[this.spawnPoint.room]);
  }
  toSave() {
    const { flags, abilities, visited, time, deaths, maxHp, dmg, found, spawnPoint } = this;
    return structuredClone({ flags, abilities, visited, time, deaths, maxHp, dmg, found, spawnPoint });
  }

  enter(def) {
    const zoneChange = !this.room || this.room.zone !== def.zone;
    this.room = def; this.level = new Level(def, this.flags);
    this.foes = def.foes.map(f => new Foe(f.type, f.x, f.y));
    this.shots = []; this.bullets = []; this.parts = []; this.orbs = []; this.boss = null; this.saving = 0;
    this.items = def.items.filter(i => !this.flags['item_' + i.id]);
    this.shakeT = 0; this.hitstop = 0; this.inv = Math.max(this.inv || 0, 20); this.charge = 0; this.cooldown = 0;
    this.safe = { x: this.player.x, y: this.player.y }; this.safeT = 0;
    this.camera(true); this.mark();
    this.banner = { text: def.name.toUpperCase(), t: 120, zone: zoneChange };
    this.dirty = true;
  }
  mark() {
    const c = this.cell = { x: this.room.cx + clamp(Math.floor(this.player.cx / TILE / CELL_W), 0, this.room.cw - 1), y: this.room.cy + clamp(Math.floor(this.player.cy / TILE / CELL_H), 0, this.room.ch - 1) };
    this.visited[`${c.x},${c.y}`] = 1;
  }
  camera(snap) {
    const p = this.player, look = this.cam && !snap ? this.look + (p.face * 26 - this.look) * .04 : p.face * 26;
    this.look = look;
    const lead = this.boss ? clamp((this.boss.cx - p.cx) * .5, -120, 120) : look;
    const x = clamp(p.cx + lead - VIEW_W / 2, 0, this.level.pw - VIEW_W), y = clamp(p.cy - VIEW_H / 2 - 6, 0, this.level.ph - VIEW_H);
    if (snap || !this.cam) this.cam = { x, y }; else { this.cam.x += (x - this.cam.x) * .14; this.cam.y += (y - this.cam.y) * .16; }
  }

  // ---- Hilfen für Gegner
  shoot(x, y, vx, vy, kind, dmg) { const s = kind === 'sichel' ? [10, 14] : kind === 'welle' ? [12, 12] : [7, 7]; this.bullets.push({ x: x - s[0] / 2, y: y - s[1] / 2, w: s[0], h: s[1], vx, vy, kind, dmg, t: 0 }); }
  hitbox(x, y, w, h, dmg, from) { if (overlap(this.player, { x, y, w, h })) this.hurt(dmg, from); }
  shake(n) { if (this.options.shake !== false) this.shakeT = Math.max(this.shakeT, n); }
  burst(x, y, n, color, v = 2, life = 24, g = .1) {
    for (let i = 0; i < n && this.parts.length < 260; i++) { const a = Math.random() * 6.28, s = Math.random() * v; this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: life * (.5 + Math.random() * .5), color, g }); }
  }
  hurt(dmg, fromX, force) {
    const p = this.player;
    if (this.mode !== 'play' || (!force && (this.inv || p.dashT))) return false;
    this.hp -= Math.round(dmg * (this.options.assist ? .5 : 1)); this.inv = 70; this.charge = 0;
    p.vx = p.cx < fromX ? -2.4 : 2.4; p.vy = -2.8; p.stun = 14; p.dashT = 0; p.ground = false;
    this.hitstop = 5; this.shake(5); this.sfx('hurt'); this.burst(p.cx, p.cy, 14, '#ff4a6a', 2.4);
    if (this.hp <= 0) { this.hp = 0; this.mode = 'dead'; this.deadT = 0; this.deaths++; this.sfx('death'); this.burst(p.cx, p.cy, 60, '#38e8ff', 3.4, 60, .03); }
    return true;
  }

  // ---- Ein Logik-Frame
  update(inp) {
    this.frame++;
    if (this.fade) this.fade--;
    if (this.shakeT) this.shakeT--;
    if (this.banner?.t) this.banner.t--;
    if (this.toast && --this.toast.t <= 0) this.toast = null;
    if (this.mode === 'dead') { this.deadT++; this.particles(); return; }
    if (this.mode === 'item') { this.message.t++; if (this.message.t > 40 && (inp.jumpP || inp.throwP || inp.okP)) { this.mode = 'play'; this.message = null; } return; }
    if (this.mode === 'end') { this.endT++; return; }
    if (this.hitstop) { this.hitstop--; return; }
    this.time++;
    const p = this.player;
    if (this.inv) this.inv--;
    p.update(inp, this.level);
    for (const e of p.events) this.playerEvent(e);
    p.events.length = 0;
    if (p.laser) { if (this.hurt(8, p.cx + p.face * 8)) this.toastText('LASER: HIER KOMMT NUR EIN SCHATTEN DURCH'); }
    if (this.hazards(p)) return;
    this.weapon(inp, p);
    this.projectiles();
    this.enemies(p);
    this.pickups(p);
    this.arena(p);
    this.particles();
    this.camera(); this.mark();
    if (this.mode === 'play') this.exits(p);
  }
  playerEvent(e) {
    const p = this.player; this.sfx(e);
    if (e === 'land' || e === 'jump') this.dust(p.cx, p.y + p.h, 4);
    if (e === 'walljump') this.dust(p.cx + -p.face * 6, p.cy, 5);
  }
  dust(x, y, n) { for (let i = 0; i < n; i++) this.parts.push({ x: x + Math.random() * 10 - 5, y: y - 1, vx: (Math.random() - .5) * 1.2, vy: -Math.random() * .5, t: 14, color: '#8a93b8', g: 0 }); }
  toastText(text) { if (this.toast?.text !== text) this.toast = { text, t: 170 }; }

  hazards(p) {
    if (p.ground && !this.inv && ++this.safeT > 6 && !this.level.overlaps({ x: p.x - 20, y: p.y + p.h - 4, w: 50, h: 12 }, T.SPIKE)) { this.safe = { x: p.x, y: p.y }; this.safeT = 0; }
    if (this.level.overlaps({ x: p.x + 2, y: p.y, w: p.w - 4, h: p.h - 6 }, T.SPIKE)) {
      this.hurt(15, p.cx, true);
      if (this.mode === 'play') { p.x = this.safe.x; p.y = this.safe.y; p.vx = p.vy = 0; p.stun = 20; this.fade = 22; this.camera(true); }
      return true;
    }
    for (const s of this.room.steam) {
      const t = (this.frame + s.phase) % 150;
      if (t > 90 && t < 140) {
        if (this.frame % 2) this.parts.push({ x: s.x * TILE + 8 + Math.random() * 6 - 3, y: s.y * TILE - 2, vx: (Math.random() - .5) * .5, vy: -2.6 - Math.random(), t: 22, color: '#cfe0ef', g: 0, big: 1 });
        if (t > 96) this.hitbox(s.x * TILE + 3, (s.y - s.h) * TILE, 10, s.h * TILE, 10, s.x * TILE + 8);
        if (t === 91) this.sfx('steam');
      }
    }
    return false;
  }

  weapon(inp, p) {
    if (this.cooldown) this.cooldown--;
    if (p.stun || p.dashT) { if (p.stun) this.charge = 0; return; }
    const fire = impulse => {
      let dx = 0, dy = 0;
      if (inp.up) dy = -1; else if (inp.down && !p.ground) dy = 1;
      if (!dy || inp.left || inp.right) dx = p.wall && !p.ground ? -p.wall : p.face;
      const l = Math.hypot(dx, dy), v = impulse ? 6 : 5.4, s = impulse ? 14 : 8;
      this.shots.push({ x: p.cx - s / 2 + dx * 6, y: p.y + 9 - s / 2 + dy * 8, w: s, h: s, vx: dx / l * v, vy: dy / l * v, t: 0, impulse, dmg: this.dmg * (impulse ? 4 : 1), hit: new Set() });
      this.cooldown = 11; this.throwT = 12; this.throwDir = dy; this.sfx(impulse ? 'impulse' : 'throw');
    };
    if (this.throwT) this.throwT--;
    if (inp.throwP && !this.cooldown) fire(false);
    else if (inp.throw && !this.abilities.impuls && !this.cooldown) fire(false);
    if (this.abilities.impuls) {
      if (inp.throw) { this.charge++; if (this.charge === CHARGE) this.sfx('ready'); }
      else { if (this.charge >= CHARGE) fire(true); this.charge = 0; }
    }
  }
  projectiles() {
    const L = this.level;
    this.shots = this.shots.filter(s => {
      if (++s.t > 60) return false;
      if (s.stuck) return ++s.stuck < 24;
      for (let k = 0; k < 2; k++) {
        s.x += s.vx / 2; s.y += s.vy / 2;
        const tx = Math.floor((s.x + s.w / 2) / TILE), ty = Math.floor((s.y + s.h / 2) / TILE), v = L.at(tx, ty);
        if (s.x < -20 || s.x > L.pw + 20) return false;
        if (v === T.CRACK) { this.crack(tx, ty); return false; }
        if (v === T.DOOR) {
          if (s.impulse) this.openDoor(tx, ty); else { this.sfx('tink'); this.toastText('SCHALTKREIS GESPERRT: ZU SCHWACHER IMPULS'); this.burst(s.x, s.y, 5, '#ffe14a', 1.5, 12); }
          return false;
        }
        if (v !== T.LASER && L.blocks(tx, ty)) {
          this.burst(s.x + s.w / 2, s.y + s.h / 2, s.impulse ? 14 : 3, s.impulse ? '#ffe14a' : '#dff', 1.6, 12); this.sfx('stick');
          if (s.impulse) return false;
          s.stuck = 1; return true;
        }
      }
      return true;
    });
    this.bullets = this.bullets.filter(b => {
      b.t++; b.x += b.vx; b.y += b.vy;
      if (b.t > 320 || b.x < -10 || b.x > L.pw + 10) return false;
      if (b.t > 3 && L.solidPx(b.x + b.w / 2, b.y + b.h / 2)) { this.burst(b.x + b.w / 2, b.y + b.h / 2, 5, '#ff8a5a', 1.4, 12); return false; }
      if (overlap(this.player, b) && this.hurt(b.dmg, b.x + b.w / 2 - b.vx * 4)) return false;
      return true;
    });
  }
  crack(tx, ty) {
    const L = this.level, todo = [[tx, ty]];
    while (todo.length) {
      const [x, y] = todo.pop(); if (L.at(x, y) !== T.CRACK) continue;
      L.t[y * L.w + x] = T.AIR; this.flags[`crack_${this.room.id}_${y * L.w + x}`] = 1;
      this.burst(x * TILE + 8, y * TILE + 8, 12, '#8a93b8', 2, 30);
      todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    this.sfx('crack'); this.shake(3); this.dirty = true;
  }
  openDoor(tx, ty) {
    const d = this.room.doors.find(d => d.x === tx && ty >= d.y && ty < d.y + d.h); if (!d) return;
    this.flags[d.id] = 1; this.level.column(d, T.AIR); this.dirty = true; this.sfx('door'); this.shake(4);
    for (let y = 0; y < d.h; y++) this.burst(d.x * TILE + 8, (d.y + y) * TILE + 8, 12, '#ffe14a', 2.4, 34);
  }

  enemies(p) {
    for (const f of this.foes) {
      f.update(this);
      if (this.mode !== 'play') return;
      if (overlap(p, { x: f.x + 2, y: f.y + 2, w: f.w - 4, h: f.h - 4 })) this.hurt(f.dmg, f.cx);
      for (const s of this.shots) if (!s.stuck && !s.hit.has(f) && f.hp > 0 && overlap(s, f)) {
        s.hit.add(f);
        const d = s.dmg * f.armor; f.hp -= d; f.flash = 5;
        this.sfx(f.armor < 1 ? 'tink' : 'hit'); this.burst(s.x + s.w / 2, s.y + s.h / 2, s.impulse ? 14 : 5, s.impulse ? '#ffe14a' : '#ffffff', 2, 14);
        if (!s.impulse) s.t = 99;
        if (f.hp <= 0) this.kill(f);
      }
    }
    this.foes = this.foes.filter(f => f.hp > 0 || f.dying);
  }
  kill(f) {
    if (f.boss) {
      this.flags['boss_' + f.type] = 1; this.bossDown = { x: f.x, y: f.y, w: f.w, h: f.h, t: 110 }; this.bullets = []; this.boss = null;
      this.hitstop = 24; this.shake(20); this.sfx('bossdown'); this.onSave(this.toSave());
      return;
    }
    this.sfx('kill'); this.burst(f.cx, f.cy, 22, '#ff9a4a', 2.6, 28); this.burst(f.cx, f.cy, 8, '#ffffff', 1.4, 18); this.hitstop = 2;
    if (Math.random() < (this.hp < this.maxHp / 2 ? .8 : .4)) this.orbs.push({ x: f.cx - 4, y: f.cy - 4, w: 8, h: 8, vx: 0, vy: -2, t: 0, heal: f.type === 'ronin' ? 20 : 10 });
  }
  pickups(p) {
    this.orbs = this.orbs.filter(o => {
      o.t++; const d = Math.hypot(p.cx - o.x, p.cy - o.y);
      if (d < 50 && o.t > 14) { o.x += (p.cx - o.x) / d * 2.6; o.y += (p.cy - o.y) / d * 2.6; } else { o.vy = Math.min(o.vy + .15, 3); if (this.level.move(o, 0, o.vy).y) o.vy = 0; }
      if (overlap(p, o)) { this.hp = Math.min(this.maxHp, this.hp + o.heal); this.sfx('heal'); return false; }
      return o.t < 480;
    });
    for (const i of this.items) if (Math.abs(p.cx - i.x * TILE - 8) < 12 && Math.abs(p.cy - i.y * TILE - 8) < 18) {
      this.items = this.items.filter(j => j !== i); this.flags['item_' + i.id] = 1;
      const kind = i.id.replace(/\d$/, '');
      if (ABILITIES[kind]) this.abilities[kind] = true;
      else { this.found++; if (kind === 'herz') { this.maxHp += 20; this.hp = this.maxHp; } else this.dmg += .5; }
      this.message = { ...(ABILITIES[kind] || UPGRADES[kind]), kind, t: 0 }; this.mode = 'item'; this.charge = 0; this.sfx('item'); this.onSave(this.toSave());
      this.burst(i.x * TILE + 8, i.y * TILE + 8, 30, '#ffffff', 2.4, 40, 0);
    }
    const s = this.room.save;
    if (s) {
      const on = p.ground && Math.abs(p.cx - s.x * TILE) < 40 && p.y + p.h <= s.y * TILE + 1;
      if (on && !this.saving) {
        this.saving = 1; this.hp = this.maxHp; this.spawnPoint = { room: this.room.id, x: s.x * TILE - 5, y: s.y * TILE - 24 };
        this.onSave(this.toSave()); this.sfx('save'); this.toastText('GEIST GESAMMELT. SPIELSTAND GESICHERT.'); this.burst(s.x * TILE, s.y * TILE - 20, 30, '#ffd07a', 2, 50, -.02);
      } else if (!on) this.saving = 0;
    }
    const e = this.room.goal;
    if (e && Math.abs(p.cx - e.x * TILE) < 12 && p.ground) { this.mode = 'end'; this.endT = 0; this.sfx('item'); this.flags.ende = 1; this.onSave(this.toSave()); }
  }
  arena(p) {
    const a = this.room.arena;
    if (a && !this.boss && !this.bossDown && !this.flags['boss_' + a.boss] && a.trigger(p.cx) && p.cx > 0) {
      for (const g of this.room.gates) this.level.column(g, T.GATE);
      this.dirty = true; this.sfx('door'); this.shake(5);
      this.boss = a.boss === 'oni' ? new Oni(a.x, a.y) : new Foe(a.boss, a.x, a.y); this.foes.push(this.boss); this.sfx('roar');
    }
    const d = this.bossDown;
    if (d) {
      if (d.t % 6 === 0) { this.burst(d.x + Math.random() * d.w, d.y + Math.random() * d.h, 18, ['#ff9a4a', '#ffffff', '#ff4a6a'][d.t / 6 % 3], 3, 34); this.sfx('kill'); this.shake(4); }
      if (--d.t <= 0) {
        this.bossDown = null; for (const g of this.room.gates) this.level.column(g, T.AIR);
        this.dirty = true; this.sfx('door'); this.orbs.push({ x: d.x + d.w / 2, y: d.y + d.h / 2, w: 8, h: 8, vx: 0, vy: -2, t: 0, heal: 60 });
      }
    }
  }
  particles() { this.parts = this.parts.filter(q => { q.x += q.vx; q.y += q.vy; q.vy += q.g; return --q.t > 0; }); }

  exits(p) {
    const right = p.cx > this.level.pw, left = p.cx < 0;
    if (!left && !right) return;
    const r = this.room, wy = r.cy * CELL_H * TILE + p.y, row = clamp(Math.floor((wy + p.h / 2) / (CELL_H * TILE)), r.cy, r.cy + r.ch - 1);
    const n = roomAt(left ? r.cx - 1 : r.cx + r.cw, row);
    if (!n) { p.x = clamp(p.x, 0, this.level.pw - p.w); return; }
    p.x = left ? n.w * TILE - p.w - 6 : 6; p.y = wy - n.cy * CELL_H * TILE;
    this.fade = 24; this.enter(n);
  }
  get total() { return TOTAL_UPGRADES; }
  get percent() { return Math.round((this.found + Object.keys(this.abilities).length + ['boss_prototyp', 'boss_oni'].filter(b => this.flags[b]).length) / (TOTAL_UPGRADES + 5) * 100); }
}
