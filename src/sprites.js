// Alle Figuren entstehen hier aus einem kleinen Pixel-Skelett bzw. Pixel-Rastern. Keine Fremdgrafiken.
import { Pix, tint } from './pix.js';

const S = 84, FX = 42, FY = 74; // Framegröße, Fußpunkt
const SETS = {
  yoru: { suit: ['#1a1d42', '#2f3a7c', '#5f78d8'], back: ['#12142e', '#1f2654', null], wrap: ['#8088b0', '#cfd6f2', '#ffffff'], skin: '#e9b48e', eye: '#4af4ff', line: '#07071a', k: 1 },
  ronin: { suit: ['#3a1526', '#6e2438', '#b8485a'], back: ['#260d1a', '#471728', null], wrap: ['#3b3d52', '#6b6f8c', '#a5abc9'], skin: '#2a2c3c', eye: '#ffb02e', line: '#0b0409', k: 1.14 },
  proto: { suit: ['#2b2d36', '#565b6c', '#a3aac0'], back: ['#1b1c23', '#33363f', null], wrap: ['#7a5a12', '#e0a820', '#ffe88a'], skin: '#16171d', eye: '#ff3a4a', line: '#060608', k: 1.6 },
};
// Winkel im Bogenmaß, 0 = nach unten, positiv = nach vorn
const reach = (x, y, a, l) => [x + Math.sin(a) * l, y + Math.cos(a) * l];

function figure(set, o) {
  const c = SETS[set], k = c.k, p = new Pix(S, S);
  const hip = [FX + (o.hx || 0) * k, FY - (o.hip ?? 10.5) * k], lean = o.lean || 0;
  const neck = [hip[0] + lean * 7 * k, hip[1] - 8.5 * k], T = Math.round(4 * k);
  const leg = ([a, b], pal, wrap) => {
    const kn = reach(hip[0], hip[1], a, 5.2 * k), ft = reach(...kn, a - b, 5 * k);
    p.limb(...hip, ...kn, T, pal); p.limb(...kn, ...ft, Math.max(3, T - 1), wrap); p.rect(ft[0] - 1 * k, ft[1], Math.round(4.5 * k), Math.round(1.6 * k), pal[0]);
  };
  const arm = ([a, b], pal, hand) => {
    const el = reach(neck[0], neck[1] + 1.5 * k, a, 4 * k), h = reach(...el, a + b, 4 * k);
    p.limb(neck[0], neck[1] + 1.5 * k, ...el, Math.max(3, T - 1), pal); p.limb(...el, ...h, Math.max(2, T - 1), hand ? c.wrap : pal); return h;
  };
  const dimWrap = [c.wrap[0], c.wrap[0], null];
  const bh = arm(o.armB, c.back);
  leg(o.legB, c.back, dimWrap);
  if (set === 'yoru') { // Klinge auf dem Rücken
    p.line(neck[0] - 7, neck[1] + 8, neck[0] + 1, neck[1] - 3, 2, '#3b4468'); p.line(neck[0] + 1, neck[1] - 3, neck[0] + 4, neck[1] - 7, 2, '#ff3d7a'); p.set(neck[0] - 7, neck[1] + 9, '#4af4ff');
  }
  // Rumpf
  p.limb(...hip, ...neck, Math.round(6.4 * k), c.suit);
  p.line(neck[0] + 1 * k, neck[1] + 1, hip[0] - 1 * k, hip[1] - 3 * k, 1, c.wrap[1]);
  p.rect(hip[0] - 3 * k, hip[1] - 1.5 * k, Math.round(6.5 * k), Math.max(2, Math.round(1.8 * k)), set === 'yoru' ? '#ff3d7a' : c.wrap[1]);
  leg(o.legA, c.suit, c.wrap);
  // Kopf
  const hx = neck[0] + lean * 3 * k + .5, hy = neck[1] - 4.2 * k, r = 4 * k;
  p.disc(hx, hy, r, r, c.suit[1]); p.disc(hx + 1, hy + 1, r - 1, r - 1, c.suit[0]); p.disc(hx - .5, hy - .8, r - 1.4, r - 1.4, c.suit[1]);
  p.line(hx - 2 * k, hy - 3 * k, hx + 1, hy - 3.6 * k, 1, c.suit[2]);
  p.rect(hx, hy - 1, Math.round(4.4 * k), Math.round(2.6 * k), c.skin); p.rect(hx + 1 * k, hy - 0, Math.round(3.4 * k), Math.max(1, Math.round(1.2 * k)), c.eye);
  if (set === 'yoru') { p.rect(hx - 3, hy - 3, 8, 1, '#cfd6f2'); p.set(hx + 3, hy - 3, '#4af4ff'); p.set(hx + 4, hy, '#ffffff'); }
  if (set === 'ronin') { p.poly([[hx - 9, hy], [hx + 1, hy - 7], [hx + 10, hy]], '#8f7340'); p.poly([[hx - 5, hy - 2], [hx + 1, hy - 7], [hx + 2, hy - 2]], '#d2b064'); p.line(hx - 9, hy, hx + 10, hy, 1, '#57431f'); }
  if (set === 'proto') { for (const s of [-1, 1]) { p.line(hx + s * 3, hy - 5, hx + s * 8, hy - 11, 3, '#e0a820'); p.line(hx + s * 8, hy - 11, hx + s * 7, hy - 15, 2, '#ffe88a'); } p.disc(neck[0] - 5, neck[1] + 1, 5, 4, c.suit[2]); p.disc(neck[0] - 4, neck[1] + 2, 4, 3, c.suit[1]); p.disc(neck[0] + 2, neck[1] + 8, 2, 2, '#ff3a4a'); }
  const fh = arm(o.armA, c.suit, true);
  if (o.blade != null) { const len = (set === 'proto' ? 22 : 17), e = reach(...fh, o.blade, len); p.line(...fh, ...e, 2, '#aeb9d6'); p.line(fh[0], fh[1] - 1, e[0], e[1] - 1, 1, '#ffffff'); const g = reach(...fh, o.blade + Math.PI, 4); p.line(...fh, ...g, 2, '#3a2230'); }
  void bh; p.outline(c.line);
  const cv = p.canvas(); cv.neck = [neck[0] - FX - 2, neck[1] - FY]; return cv;
}

function yoruFrames() {
  const f = {};
  f.idle = [0, .4, .8, .4].map(b => figure('yoru', { hip: 10.4 - b, lean: .1, legA: [.32, .3 + b * .1], legB: [-.3, .1 + b * .1], armA: [.2, .7], armB: [-.25, .7] }));
  f.run = Array.from({ length: 8 }, (_, i) => {
    const a = i / 8 * Math.PI * 2, L = q => [Math.sin(q) * .95 + .12, Math.max(0, Math.cos(q)) * 1.45 + .15];
    return figure('yoru', { hip: 10.2 + Math.abs(Math.cos(a)) * 1.1, lean: .42, legA: L(a), legB: L(a + Math.PI), armA: [-Math.sin(a) * .9 - .3, .9], armB: [Math.sin(a) * .9 - .3, .9] });
  });
  f.jump = [figure('yoru', { hip: 12, lean: .2, legA: [1.1, 1.7], legB: [-.25, .5], armA: [-.8, .5], armB: [.9, .8] })];
  f.fall = [figure('yoru', { hip: 11.5, lean: .1, legA: [.6, .9], legB: [-.55, .6], armA: [1.9, .5], armB: [-1.9, -.4] })];
  f.wall = [figure('yoru', { hip: 11, hx: 1, lean: -.05, legA: [.9, 1.5], legB: [.35, 1.1], armA: [2.5, -.3], armB: [1.7, .3] })];
  f.dash = [figure('yoru', { hip: 8.5, hx: -1, lean: .95, legA: [-.9, .4], legB: [-1.25, .2], armA: [-1.2, -.2], armB: [-1.5, -.1] })];
  f.hurt = [figure('yoru', { hip: 10, lean: -.5, legA: [.8, .4], legB: [.2, .3], armA: [1.4, .3], armB: [1.9, .2] })];
  for (const [n, a] of [['throw', 1.5], ['throwUp', 2.9], ['throwDown', .45]]) f[n] = [figure('yoru', { hip: 10.4, lean: .25, legA: [.55, .4], legB: [-.5, .15], armA: [a, .05], armB: [-.9, .6] })];
  f.kneel = [figure('yoru', { hip: 6, lean: .25, legA: [1.35, 1.6], legB: [-.1, 1.5], armA: [.7, .5], armB: [.4, .6] })];
  return f;
}
function swordsman(set) {
  const walk = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2, L = q => [Math.sin(q) * .5, Math.max(0, Math.cos(q)) * .7]; return figure(set, { lean: .1, legA: L(a), legB: L(a + Math.PI), armA: [.5, .7], armB: [-.2, .6], blade: 2.2 }); });
  return {
    walk,
    aim: [figure(set, { hip: 9, lean: .3, legA: [.8, .8], legB: [-.7, .2], armA: [-1.3, -.6], armB: [.9, .4], blade: -2.2 })],
    fire: [figure(set, { hip: 9, lean: .75, legA: [1.05, .5], legB: [-1, .1], armA: [1.5, .05], armB: [-1, .4], blade: 1.6 })],
    rest: [figure(set, { hip: 9, lean: .5, legA: [.6, .7], legB: [-.4, .4], armA: [.5, .2], armB: [.3, .4], blade: .9 })],
    leap: [figure(set, { hip: 12, lean: .3, legA: [1.1, 1.6], legB: [.1, 1.2], armA: [2.7, .1], armB: [2.4, .1], blade: -2.4 })],
  };
}

const PAL = { o: '#0a0812', d: '#2c3048', m: '#525a7e', l: '#97a2cc', w: '#ffffff', r: '#ff4a5e', R: '#a81e3c', y: '#ffd04a', Y: '#ff9a3c', p: '#7c1f3a', P: '#d8405a', q: '#ff8a78', g: '#3df0c0' };
const kumo = i => {
  const p = new Pix(24, 18);
  for (const [x, s] of [[6, -1], [9, -1], [14, 1], [17, 1]]) { const k = Math.sin(i / 4 * 6.28 + x * 1.7) * 1.6; p.line(x, 9, x + s * 4, 7 + k * .4, 1, PAL.m); p.line(x + s * 4, 7 + k * .4, x + s * 5 + k, 16, 1, PAL.l); }
  return p.art(['....mmmmmm....', '..mmlllllmdd..', '.mmllwlllmmdd.', '.mddddddddddd.', '.drrRddddrrRd.', '..ddddddddddd.', '....odddddo...'], PAL, 5, 4).outline(PAL.o).canvas();
};
const lantern = f => new Pix(20, 26).art([
  '.....dmmmmd.....', '....dmllllmd....', '..RRPPPPPPPPRR..', '.RPPqqyyyyqqPPR.', 'RPPqyyyyyyyyqPPR', 'pppppppppppppppp', 'RPqyyyyyyyyyyqPR',
  f ? 'RPqywwyyyywwyqPR' : 'RPqyooyyyyooyqPR', f ? 'RPqywwyyyywwyqPR' : 'RPqyooyyyyooyqPR', 'pppppppppppppppp', 'RPPqyyoooooyqPPR'.slice(0, 16), 'RPPqyyyyyyyyqPPR', '.RPPqqyyyyqqPPR.', '..RRPPPPPPPPRR..', '....dmllllmd....', '.....dmmmmd.....', '.......yy.......', '.......YY.......', '......Y..Y......'], PAL, 2, 3).outline(PAL.o).canvas();
const eye = () => new Pix(20, 18).art(['mmmmmmmmmmmmmmmm', 'dlllmmmmmmmmdddd', '.ddmllmmmmmmdd..', '..dmlmoooommd...', '..dmloRRRRomd...', '..dmoRrrrrRod...', '..ddoRrwwrRod...', '...doRrwwrRo....', '....oRrrrrRo....', '.....oRRRRo.....', '......oooo......'], PAL, 2, 1).outline(PAL.o).canvas();

function oniMask(open) {
  const W = 72, p = new Pix(W, 80), c = 35.5, D = '#5c0f22', M = '#a81c34', L = '#e84a52', H = '#ff9a86', B = '#1a0710', G = '#e0a820', GL = '#ffe88a';
  // Hörner
  p.poly([[20, 22], [10, 14], [3, 0], [16, 8], [28, 16]], G); p.poly([[20, 18], [11, 12], [5, 3], [15, 9], [25, 15]], GL); p.line(10, 12, 15, 9, 1, '#8a6410'); p.line(15, 16, 20, 12, 1, '#8a6410');
  // Gesicht
  p.poly([[c, 12], [18, 16], [9, 28], [8, 44], [13, 58], [24, 68], [c, 70]], M); p.poly([[c, 15], [21, 18], [13, 28], [c, 26]], L); p.poly([[10, 40], [13, 56], [24, 66], [20, 54], [14, 42]], D);
  p.line(20, 19, 14, 27, 1, H); p.line(21, 18, 34, 15, 1, H);
  // Platinen-Linien
  p.line(12, 36, 12, 48, 1, '#ffb45a'); p.line(12, 48, 17, 53, 1, '#ffb45a'); p.rect(11, 35, 3, 2, GL); p.line(30, 20, 30, 24, 1, '#ffb45a');
  // Braue und Auge
  p.poly([[11, 28], [16, 24], [32, 33], [32, 38], [14, 33]], B); p.poly([[14, 28], [17, 26], [32, 34], [30, 35]], '#3c1220');
  p.poly([[15, 35], [31, 40], [27, 43], [18, 41]], '#ffb02e'); p.poly([[21, 37], [29, 40], [25, 42]], '#fff6c8');
  // Nase, Wange
  p.poly([[c, 36], [31, 47], [30, 51], [c, 52]], D); p.poly([[c, 37], [33, 46], [c, 48]], L); p.rect(31, 49, 3, 2, B); p.disc(17, 48, 4, 3, L); p.set(15, 46, H);
  // Maul
  const m = 57, g = Math.round(open * 9);
  p.poly([[c, m - 3], [22, m - 2], [18, m + 2], [22, m + 5 + g * .6], [c, m + 6 + g]], B);
  if (open > .3) { p.disc(c, m + 3 + g * .3, 9, 1 + g * .5, '#ff6a2a'); p.disc(c, m + 3 + g * .3, 6, g * .4 + .5, '#ffe14a'); p.disc(c, m + 3 + g * .3, 3, g * .25, '#ffffff'); }
  for (let x = 24; x < 36; x += 4) { p.rect(x, m - 2, 3, 3, '#f2ead8'); p.set(x + 2, m - 2, '#b8a98c'); }
  p.poly([[19, m + 5], [23, m + 5], [21, m - 6]], '#ffffff'); p.line(19, m + 4, 21, m - 5, 1, '#d8ccb4');
  if (g > 3) for (let x = 26; x < 36; x += 4) p.rect(x, m + 3 + g, 3, 2, '#f2ead8');
  // Kinnbart aus Kabeln
  for (const x of [26, 30, 34]) p.line(x, 70 - (36 - x) * .2, x - 1, 77 - (34 - x) * .4, 2, '#3a3f5c');
  return p.mirror().outline('#080208').canvas();
}
function claw(shut) {
  const p = new Pix(34, 36), D = '#2c3048', M = '#525a7e', L = '#97a2cc';
  p.rect(12, 1, 10, 6, D); p.rect(13, 2, 3, 4, M); p.disc(17, 14, 11, 8, D); p.disc(16, 13, 10, 7, M); p.disc(13, 10, 5, 3, L); p.disc(17, 14, 4, 4, '#5c0f22'); p.disc(17, 14, 2.4, 2.4, '#ff6a2a'); p.set(16, 13, '#ffffff');
  [[7, -3], [13, -1], [20, 1], [26, 3]].forEach(([x, s]) => { const e = shut ? x - s : x + s; p.line(x, 19, x + s, 25, 3, M); p.line(x + s, 25, e, 31, 3, '#a81c34'); p.line(x + s, 25, e, 33, 1, '#ff9a86'); });
  return p.outline('#080208').canvas();
}
const star = (r, k, c1, c2) => { const n = r * 2 + 3, p = new Pix(n, n), m = r + 1; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + k; p.poly([[m + Math.cos(a) * r, m + Math.sin(a) * r], [m + Math.cos(a + .8) * r * .38, m + Math.sin(a + .8) * r * .38], [m, m], [m + Math.cos(a - .8) * r * .38, m + Math.sin(a - .8) * r * .38]], i % 2 ? c1 : c2); } p.set(m, m, '#0a0812'); return p.outline('#0a0812').canvas(); };

export const ANCHOR = { x: FX, y: FY };
export function buildSprites() {
  const s = {
    yoru: yoruFrames(), ronin: swordsman('ronin'), proto: swordsman('proto'),
    kumo: [0, 1, 2, 3].map(kumo), chochin: [lantern(0), lantern(1)], auge: [eye()],
    oni: [0, .33, .66, 1].map(oniMask), claw: [claw(false), claw(true)],
    star: [0, .26, .52, .78, 1.04, 1.3].map(k => star(5, k, '#cfe6ff', '#7fa8e8')), impulse: [0, .26, .52, .78, 1.04, 1.3].map(k => star(9, k, '#fff6c0', '#ffc93a')),
  };
  s.white = new Map(); s.shadow = new Map();
  s.flash = c => { if (!s.white.has(c)) s.white.set(c, tint(c, '#ffffff')); return s.white.get(c); };
  s.ghost = c => { if (!s.shadow.has(c)) s.shadow.set(c, tint(c, '#5a4dff')); return s.shadow.get(c); };
  return s;
}
