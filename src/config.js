// Zentrale Konstanten. Einheiten: Pixel und Frames bei 60 Hz.
export const VIEW_W = 384, VIEW_H = 216, TILE = 16;
export const CELL_W = 24, CELL_H = 14; // eine Kartenzelle in Tiles

export const T = { AIR: 0, SOLID: 1, PLAT: 2, SPIKE: 3, CRACK: 4, LASER: 5, DOOR: 6, GATE: 7 };

export const PHYS = {
  run: 1.9, accel: 0.26, airAccel: 0.2, friction: 0.3,
  gravity: 0.28, maxFall: 5.4, jump: 6.1, jumpCut: 0.45,
  coyote: 6, buffer: 7,
  wallSlide: 0.9, wallJumpX: 2.4, wallJumpY: 5.4, wallLock: 8,
  dashSpeed: 4.6, dashTime: 14, dashCooldown: 22,
};

export const ZONES = {
  schacht: { name: 'UNTERWERK',      base: ['#0b0c1a', '#161930', '#262b4a', '#414a78'], trim: '#ff7a3c', glow: '#ffb45a', sky: ['#07060f', '#1d1430', '#3a1c3c'] },
  markt:   { name: 'NEONMARKT',      base: ['#120a22', '#23133f', '#3c2163', '#67399a'], trim: '#ff3d9a', glow: '#38e8ff', sky: ['#0a0720', '#2c0f4a', '#7a1c66'] },
  kuehl:   { name: 'KÜHLWERK',       base: ['#06161e', '#0c2935', '#164654', '#2b7486'], trim: '#52ffd0', glow: '#6fe9ff', sky: ['#031018', '#08303c', '#0f5660'] },
  strom:   { name: 'UMSPANNWERK',    base: ['#101118', '#1e212d', '#353b4d', '#5d6780'], trim: '#ffe14a', glow: '#fff2a0', sky: ['#08090f', '#1c1d2c', '#46402c'] },
  schrein: { name: 'SERVERSCHREIN',  base: ['#17080f', '#2d0f1d', '#4c1a2b', '#823043'], trim: '#ff4a4a', glow: '#ffd07a', sky: ['#0d0309', '#360a1c', '#7c1c28'] },
};

export const ABILITIES = {
  krallen: { name: 'WANDKRALLEN', text: 'Halte im Sprung gegen eine Wand, um zu gleiten. Springe von dort erneut ab.' },
  dash:    { name: 'SCHATTENSCHRITT', text: 'Husche durch Laser und Angriffe. In der Luft einmal pro Sprung.', key: 'dash' },
  impuls:  { name: 'IMPULSSTERN', text: 'Stern-Taste halten und loslassen. Öffnet Schaltkreis-Tore und durchschlägt Gegner.', key: 'throw' },
};
export const UPGRADES = {
  herz:   { name: 'HERZMODUL', text: 'Maximale Integrität +20.' },
  schliff:{ name: 'KLINGENSCHLIFF', text: 'Deine Wurfsterne richten mehr Schaden an.' },
};
