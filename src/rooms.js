// Weltaufbau. Jeder Raum belegt ganze Zellen (24x14 Tiles) auf der Weltkarte.
// Alle Durchgänge sind seitlich: je Zellenreihe Tiles 9-11, Boden ab Tile 12.
import { T, CELL_W, CELL_H } from './config.js';

class Builder {
  constructor(w, h) {
    this.w = w * CELL_W; this.h = h * CELL_H;
    this.t = new Uint8Array(this.w * this.h);
    this.doors = []; this.gates = []; this.items = []; this.foes = []; this.steam = [];
    this.save = null; this.goal = null; this.arena = null; this.spawn = null;
    this.fill(0, 0, this.w, 2); this.fill(0, this.h - 2, this.w, 2);
    this.fill(0, 0, 2, this.h); this.fill(this.w - 2, 0, 2, this.h);
  }
  put(x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.t[j * this.w + i] = v; }
  fill(x, y, w, h) { this.put(x, y, w, h, T.SOLID); }
  clear(x, y, w, h) { this.put(x, y, w, h, T.AIR); }
  plat(x, y, w) { this.put(x, y, w, 1, T.PLAT); }
  spikes(x, y, w) { this.put(x, y, w, 1, T.SPIKE); }
  crack(x, y, w, h = 1) { this.put(x, y, w, h, T.CRACK); }
  laser(x, y, h) { this.put(x, y, 1, h, T.LASER); }
  door(id, x, y, h) { this.put(x, y, 1, h, T.DOOR); this.doors.push({ id, x, y, h }); }
  gate(x, y, h, closed = false) { this.gates.push({ x, y, h, closed }); }
  item(id, x, y) { this.items.push({ id, x, y }); }
  foe(type, x, y) { this.foes.push({ type, x, y }); }
}

const R = [];
function room(id, name, zone, cx, cy, w, h, exits, build, opt = {}) {
  const b = new Builder(w, h);
  build(b);
  for (const e of exits) { // 'L5' = links in Weltreihe 5
    const y = (Number(e[1]) - cy) * CELL_H + 9;
    const xs = e[0] === 'L' ? [0, 1] : [b.w - 2, b.w - 1];
    for (const x of xs) b.clear(x, y, 1, 3);
  }
  R.push({ id, name, zone, cx, cy, cw: w, ch: h, exits, ...opt, ...b });
}

// ---------------------------------------------------------------- Unterwerk
room('abwurf', 'Abwurfschacht', 'schacht', 2, 5, 2, 1, ['L5', 'R5'], b => {
  b.fill(0, 0, 8, 9); b.laser(4, 9, 3);          // sieht man sofort, öffnet sich erst später
  b.spawn = { x: 13, y: 12 };
  b.fill(18, 10, 4, 2); b.fill(20, 8, 4, 4);
  b.spikes(28, 12, 4); b.plat(34, 9, 5);
  b.foe('kumo', 38, 12);
});
room('schacht', 'Zentralschacht', 'schacht', 4, 2, 1, 4, ['L5', 'R5', 'L4', 'R4', 'L3', 'R3', 'L2', 'R2'], b => {
  b.plat(9, 51, 5); b.plat(14, 48, 4); b.plat(8, 45, 5); b.plat(10, 42, 4);
  b.fill(0, 40, 6, 2); b.fill(18, 40, 6, 2);
  b.fill(11, 29, 2, 9);                          // Pfeiler: ohne Krallen unerreichbar
  b.fill(0, 26, 8, 2); b.fill(16, 26, 8, 2);
  b.plat(10, 24, 4); b.fill(8, 14, 2, 9); b.fill(14, 14, 2, 9); // Kamin
  b.fill(0, 12, 6, 2); b.fill(18, 12, 6, 2);
  b.fill(9, 6, 6, 1); b.item('schliff1', 12, 5);
  b.foe('chochin', 17, 45); b.foe('chochin', 5, 33); b.foe('chochin', 12, 9);
});
room('dampf', 'Dampfgasse', 'schacht', 5, 5, 2, 1, ['L5', 'R5'], b => {
  b.fill(12, 10, 4, 2); b.fill(16, 8, 4, 4);
  b.spikes(22, 12, 8); b.plat(23, 8, 4);
  b.fill(34, 0, 10, 6); b.clear(37, 2, 4, 3); b.crack(38, 5, 2);
  b.fill(40, 6, 2, 4); b.item('herz1', 37, 4);
  b.steam.push({ x: 8, y: 12, h: 4, phase: 0 }, { x: 33, y: 12, h: 4, phase: 70 });
  b.foe('kumo', 6, 12); b.foe('kumo', 18, 8); b.foe('kumo', 36, 12);
});
room('kranhof', 'Kranhof', 'schacht', 7, 4, 1, 2, ['L5', 'L4'], b => {
  b.plat(14, 23, 5); b.plat(7, 20, 5); b.plat(14, 17, 5); b.plat(8, 14, 5);
  b.fill(0, 12, 7, 2); b.fill(12, 3, 1, 7);
  b.fill(17, 6, 5, 1); b.item('schliff2', 20, 5);
  b.foe('chochin', 17, 20); b.foe('chochin', 5, 17); b.foe('kumo', 12, 26);
});
room('werkstatt', 'Alte Werkstatt', 'schacht', 5, 4, 2, 1, ['L4', 'R4'], b => {
  b.fill(20, 5, 3, 7);                           // Rückweg = erste Kletterübung
  b.fill(33, 11, 3, 1); b.item('krallen', 34, 10);
  b.foe('kumo', 41, 12); b.foe('kumo', 12, 12);
});
room('stille', 'Schrein der Stille', 'schrein', 3, 4, 1, 1, ['R4'], b => {
  b.fill(0, 0, 6, 12); b.fill(9, 11, 6, 1); b.save = { x: 12, y: 11 };
});

// ---------------------------------------------------------------- Neonmarkt
room('markt', 'Neonmarkt', 'markt', 1, 3, 3, 1, ['L3', 'R3'], b => {
  b.plat(60, 9, 5); b.plat(52, 7, 6);
  b.fill(44, 9, 5, 3); b.fill(38, 7, 6, 5);
  b.plat(32, 5, 4); b.plat(24, 5, 6); b.item('herz2', 25, 4);
  b.spikes(28, 12, 8); b.plat(30, 9, 4);
  b.fill(20, 10, 6, 2); b.plat(10, 8, 6);
  b.foe('ronin', 56, 12); b.foe('chochin', 50, 5); b.foe('chochin', 31, 6);
  b.foe('ronin', 13, 12); b.foe('kumo', 41, 7);
}, { rain: true });
room('dojo', 'Verlassenes Dojo', 'markt', 1, 4, 2, 1, ['L4'], b => {
  b.fill(16, 6, 3, 4); b.fill(16, 10, 3, 2); b.clear(16, 10, 3, 2); b.laser(17, 10, 2);
  b.plat(25, 8, 6);
  b.fill(39, 11, 3, 1); b.item('dash', 40, 10);
  b.foe('ronin', 11, 12); b.foe('ronin', 29, 12); b.foe('auge', 34, 2);
});

// ---------------------------------------------------------------- Kühlwerk
room('kuehlturm', 'Kühlturm', 'kuehl', 0, 3, 1, 3, ['R3', 'R4', 'R5'], b => {
  b.fill(16, 12, 8, 2);
  b.plat(9, 15, 5); b.plat(3, 18, 5); b.plat(10, 21, 5); b.plat(12, 24, 4);
  b.fill(17, 26, 7, 2);
  b.fill(2, 22, 6, 1); b.fill(2, 26, 9, 2); b.laser(7, 23, 3); b.item('herz3', 3, 25);
  b.plat(9, 29, 5); b.plat(3, 32, 5); b.plat(10, 35, 5); b.plat(4, 37, 5);
  b.foe('auge', 8, 2); b.foe('kumo', 19, 26); b.foe('chochin', 15, 32); b.foe('chochin', 6, 15);
});
room('kanal', 'Laserkanal', 'kuehl', 1, 5, 1, 1, ['L5', 'R5'], b => {
  b.fill(0, 0, 24, 9);
  b.laser(8, 9, 3); b.spikes(10, 12, 3); b.laser(15, 9, 3);
  b.clear(18, 4, 4, 4); b.crack(19, 8, 2); b.item('schliff3', 21, 7);
});

// ---------------------------------------------------------------- Umspannwerk
room('kabel', 'Kabelkanal', 'strom', 5, 2, 2, 1, ['L2', 'R2'], b => {
  b.fill(0, 0, 8, 9); b.laser(4, 9, 3);
  b.spikes(14, 12, 8);
  b.fill(29, 9, 4, 3); b.spikes(33, 12, 6); b.fill(39, 10, 3, 2);
  b.foe('auge', 25, 2); b.foe('kumo', 10, 12); b.foe('chochin', 36, 7);
});
room('trafo', 'Trafoturm', 'strom', 7, 2, 1, 2, ['L2', 'L3'], b => {
  b.fill(0, 12, 8, 2);
  b.plat(9, 14, 4); b.plat(10, 17, 5); b.plat(4, 20, 5); b.plat(8, 23, 5);
  b.fill(16, 18, 6, 1); b.fill(14, 22, 8, 2); b.laser(17, 19, 3); b.item('herz4', 20, 21);
  b.foe('auge', 16, 2); b.foe('chochin', 5, 16); b.foe('ronin', 17, 26);
});
room('archiv', 'Prototypen-Archiv', 'strom', 5, 3, 2, 1, ['L3', 'R3'], b => {
  b.fill(0, 0, 6, 9); b.door('tor_archiv', 4, 9, 3);
  b.fill(8, 11, 3, 1); b.item('impuls', 9, 10);
  b.plat(19, 8, 5); b.plat(33, 8, 5);
  b.gate(13, 2, 10, true); b.gate(43, 2, 10);
  b.arena = { boss: 'prototyp', x: 22, y: 12, trigger: x => x < 40 * 16 };
});

// ---------------------------------------------------------------- Serverschrein
room('aufgang', 'Tor der Prozesse', 'schrein', 2, 2, 2, 1, ['L2', 'R2'], b => {
  b.fill(40, 0, 8, 9); b.door('tor_schrein', 43, 9, 3);
  b.fill(27, 8, 5, 4); b.fill(28, 2, 3, 3); b.laser(29, 5, 3);
  b.fill(13, 6, 3, 6); b.plat(19, 9, 5);
  b.foe('ronin', 35, 12); b.foe('auge', 23, 2); b.foe('ronin', 8, 12);
});
room('andacht', 'Schrein der Asche', 'schrein', 0, 2, 1, 1, ['R2'], b => {
  b.fill(0, 0, 6, 12); b.fill(9, 11, 6, 1); b.save = { x: 12, y: 11 };
});
room('treppe', 'Himmelsleiter', 'schrein', 1, 1, 1, 2, ['L2', 'R2', 'R1'], b => {
  b.fill(6, 15, 2, 8); b.fill(12, 13, 2, 10); b.fill(17, 12, 7, 2);
  b.foe('chochin', 4, 12); b.foe('chochin', 18, 18);
});
room('arena', 'Halle des Oni-Kernels', 'schrein', 2, 1, 2, 1, ['L1', 'R1'], b => {
  b.plat(8, 8, 5); b.plat(35, 8, 5);
  b.gate(3, 2, 10); b.gate(44, 2, 10, true);
  b.arena = { boss: 'oni', x: 24, y: 6, trigger: x => x > 9 * 16 };
});
room('aufzug', 'Aufzug zur Oberstadt', 'schrein', 4, 1, 1, 1, ['L1'], b => {
  b.goal = { x: 16, y: 12 };
}, { rain: true });

export const ROOMS = R;
export const ROOM = Object.fromEntries(R.map(r => [r.id, r]));
export const TOTAL_UPGRADES = R.flatMap(r => r.items).filter(i => /\d$/.test(i.id)).length;

const cells = new Map();
for (const r of R) for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) cells.set(`${r.cx + x},${r.cy + y}`, r);
export const roomAt = (cx, cy) => cells.get(`${cx},${cy}`);
