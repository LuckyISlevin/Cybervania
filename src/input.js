// Tastatur, Gamepad und (nachrangig) Touch auf gemeinsame Aktionen abgebildet.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyJ: 'throw', KeyX: 'throw', KeyK: 'dash', KeyC: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyM: 'map', Tab: 'map', Escape: 'pause', KeyP: 'pause', Enter: 'ok', KeyF: 'full',
};
// Standard-Mapping: 0 A/Kreuz, 1 B/Kreis, 2 X/Quadrat, 3 Y/Dreieck, 5 RB, 7 RT, 8 Select, 9 Start, 12-15 Steuerkreuz
const PAD = { 0: 'jump', 1: 'dash', 2: 'throw', 3: 'throw', 5: 'dash', 7: 'dash', 8: 'map', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'throw', 'dash', 'map', 'pause', 'ok', 'full'];
const LABELS = {
  key: { jump: 'LEERTASTE', throw: 'J', dash: 'K', map: 'M', pause: 'ESC' },
  pad: { jump: 'A', throw: 'X', dash: 'B', map: 'ANSICHT', pause: 'MENÜ' },
  touch: { jump: 'SPRUNG', throw: 'STERN', dash: 'DASH', map: 'KARTE', pause: 'PAUSE' },
};

export class Input {
  constructor() {
    this.keys = new Set(); this.touch = {}; this.padDown = {}; this.device = 'key';
    this.queued = new Set(); this.prev = {}; this.state = {};
    for (const a of ACTIONS) this.state[a] = this.state[a + 'P'] = false;
  }
  attach(win, touchRoot) {
    win.addEventListener('keydown', e => {
      const a = KEYS[e.code];
      if (!a || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); this.device = 'key';
      if (!e.repeat) { this.keys.add(e.code); this.queued.add(a); }
    });
    win.addEventListener('keyup', e => this.keys.delete(e.code));
    win.addEventListener('blur', () => { this.keys.clear(); this.touch = {}; this.onBlur?.(); });
    if (touchRoot) this.attachTouch(touchRoot);
  }
  attachTouch(root) {
    const pad = root.querySelector('[data-pad]'), press = a => { this.touch[a] = true; this.queued.add(a); this.device = 'touch'; };
    const steer = e => {
      const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      const on = { left: x < -.13, right: x > .13, up: y < -.2, down: y > .2 };
      for (const a in on) if (on[a]) { if (!this.touch[a]) press(a); } else this.touch[a] = false;
    };
    const drop = () => { for (const a of ['left', 'right', 'up', 'down']) this.touch[a] = false; };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); steer(e); });
    pad.addEventListener('pointermove', e => pad.hasPointerCapture(e.pointerId) && steer(e));
    for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, drop);
    for (const b of root.querySelectorAll('[data-act]')) {
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(b.dataset.act); });
      for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { this.touch[b.dataset.act] = false; });
    }
  }
  pollPad() {
    const now = {}; let pads = [];
    try { pads = globalThis.navigator?.getGamepads?.() || []; } catch { /* im eingebetteten Rahmen gesperrt */ }
    for (const p of pads) {
      if (!p) continue;
      for (const i in PAD) if (p.buttons[i]?.pressed) now[PAD[i]] = true;
      const [x = 0, y = 0] = p.axes;
      if (x < -.4) now.left = true; if (x > .4) now.right = true; if (y < -.55) now.up = true; if (y > .55) now.down = true;
    }
    for (const a in now) if (!this.padDown[a]) { this.queued.add(a); this.device = 'pad'; if (a === 'dash') this.back = true; }
    this.padDown = now;
  }
  // Einmal pro Logik-Frame. Kurze Tastendrücke gehen durch queued nicht verloren.
  sample() {
    this.pollPad();
    const held = new Set([...this.keys].map(k => KEYS[k])), s = this.state;
    for (const a of ACTIONS) { s[a + 'P'] = this.queued.has(a); s[a] = held.has(a) || !!this.touch[a] || !!this.padDown[a] || s[a + 'P']; }
    this.queued.clear(); s.backP = !!this.back; this.back = false; // B-Taste in Menüs
    return s;
  }
  label(a) { return LABELS[this.device][a] || a.toUpperCase(); }
}
