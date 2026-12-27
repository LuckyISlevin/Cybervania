// Spielfigur: nur Zustand und Bewegung, kein DOM. Wird so auch in den Tests simuliert.
import { PHYS as P, T, TILE } from './config.js';

export class Player {
  constructor(x, y, abilities = {}) {
    this.w = 10; this.h = 24; this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.face = 1; this.ground = false; this.wall = 0;
    this.coyote = 0; this.buffer = 0; this.lock = 0; this.dashT = 0; this.dashCd = 0; this.airDash = true; this.drop = 0;
    this.abilities = abilities; this.laser = false; this.stun = 0;
    this.events = [];
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  update(inp, lvl) {
    const ab = this.abilities, dir = this.stun ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    this.laser = false;
    if (this.stun) this.stun--;
    if (this.dashCd) this.dashCd--;
    if (this.lock) this.lock--;
    if (this.drop) this.drop--;
    this.buffer = inp.jumpP ? P.buffer : Math.max(0, this.buffer - 1);
    this.coyote = this.ground ? P.coyote : Math.max(0, this.coyote - 1);
    if (this.ground || this.wall) this.airDash = true;

    if (inp.dashP && ab.dash && !this.dashCd && !this.stun && (this.ground || this.airDash)) {
      if (this.wall && !this.ground) this.face = -this.wall; else if (dir) this.face = dir;
      this.dashT = P.dashTime; this.dashCd = P.dashTime + P.dashCooldown; this.airDash = false; this.vy = 0;
      this.events.push('dash');
    }
    if (this.dashT) {
      this.vx = this.face * P.dashSpeed; this.vy = 0;
      const hit = lvl.move(this, this.vx, 0, true);
      this.dashT--;
      // Nie in einem Laser enden
      if (this.dashT === 0 && !hit.x && lvl.overlaps(this, T.LASER)) this.dashT = 1;
      if (this.dashT === 0) this.vx = this.face * P.run;
      this.wall = 0; this.ground = this.grounded(lvl);
      if (this.buffer && this.ground && !lvl.overlaps(this, T.LASER)) this.dashT = 0; else return;
    }

    if (!this.lock) {
      if (dir) {
        this.face = dir;
        const a = this.ground ? P.accel : P.airAccel;
        this.vx += dir * a * (this.vx * dir < 0 ? 2 : 1);
        if (Math.abs(this.vx) > P.run && this.vx * dir > 0) this.vx = dir * Math.max(P.run, Math.abs(this.vx) - 0.3);
      } else {
        const f = this.ground ? P.friction : 0.1;
        this.vx = Math.abs(this.vx) <= f ? 0 : this.vx - Math.sign(this.vx) * f;
      }
    }

    // Wandkontakt
    this.wall = 0;
    if (ab.krallen && !this.ground && dir && this.vy > -2 && this.touches(lvl, dir)) this.wall = dir;

    if (this.buffer && !this.stun) {
      if (inp.down && this.ground && this.onPlatform(lvl)) { this.drop = 8; this.buffer = 0; this.ground = false; this.coyote = 0; }
      else if (this.coyote) { this.vy = -P.jump; this.buffer = this.coyote = 0; this.ground = false; this.events.push('jump'); }
      else if (ab.krallen) {
        const side = this.touches(lvl, this.face) ? this.face : this.touches(lvl, -this.face) ? -this.face : 0;
        if (side) {
          this.vx = -side * P.wallJumpX; this.vy = -P.wallJumpY; this.lock = P.wallLock; this.face = -side;
          this.buffer = 0; this.wall = 0; this.airDash = true; this.events.push('walljump');
        }
      }
    }
    if (!inp.jump && this.vy < -1.5 && !this.lock) this.vy *= P.jumpCut + 0.35;
    this.vy = Math.min(this.vy + P.gravity, this.wall && this.vy > 0 ? P.wallSlide : P.maxFall);

    const fall = this.vy, was = this.ground;
    const hit = lvl.move(this, this.vx, this.vy, false, this.drop > 0);
    this.laser = hit.laser;
    if (hit.x) this.vx = 0;
    this.ground = hit.y > 0;
    if (hit.y) this.vy = 0;
    if (this.ground && !was && fall > 2) this.events.push('land');
  }
  touches(lvl, side) {
    const tx = Math.floor((side > 0 ? this.x + this.w + 1.5 : this.x - 1.5) / TILE);
    const at = py => { const v = lvl.at(tx, Math.floor(py / TILE)); return v === T.SOLID || v === T.CRACK || v === T.GATE || v === T.DOOR; };
    return at(this.y + 6) || at(this.y + this.h - 6);
  }
  grounded(lvl) {
    const ty = Math.floor((this.y + this.h + 0.5) / TILE);
    if (Math.abs(this.y + this.h - ty * TILE) > 0.6) return false;
    for (const px of [this.x, this.x + this.w - 0.01]) {
      const tx = Math.floor(px / TILE);
      if (lvl.blocks(tx, ty, false) || lvl.at(tx, ty) === T.PLAT) return true;
    }
    return false;
  }
  onPlatform(lvl) {
    const ty = Math.floor((this.y + this.h + 1) / TILE);
    let plat = false;
    for (const px of [this.x, this.x + this.w - 0.01]) {
      const tx = Math.floor(px / TILE);
      if (lvl.blocks(tx, ty, false)) return false;
      if (lvl.at(tx, ty) === T.PLAT) plat = true;
    }
    return plat;
  }
}
