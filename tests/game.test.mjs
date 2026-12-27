// Regeln im Zusammenspiel: Tore, Risse, Laser, Speichern, Bosskämpfe, Abschluss.
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { ROOM } from '../src/rooms.js';
import { T } from '../src/config.js';

const ALL = { krallen: true, dash: true, impuls: true };
const at = (room, x, y, extra = {}) => new Game({ save: { flags: {}, abilities: { ...ALL }, visited: {}, time: 0, deaths: 0, maxHp: 140, dmg: 1.5, found: 3, ...extra, spawnPoint: { room, x: x * 16, y: y * 16 - 24 } } });
const run = (g, n, inp = {}) => { for (let i = 0; i < n; i++) g.update(typeof inp === 'function' ? inp(i) : inp); return g; };
const quiet = g => { g.foes = []; return g; };

{ // Impulsstern öffnet Schaltkreis-Tor, normaler Stern nicht
  const g = quiet(at('schacht', 20, 26)); // rechts Reihe 3: Archiv
  run(g, 90, { right: true }); assert.equal(g.room.id, 'archiv'); assert.equal(g.level.at(4, 10), T.DOOR);
  run(g, 60, i => ({ throwP: i === 5, throw: i === 5 })); assert.equal(g.level.at(4, 10), T.DOOR, 'normaler Stern darf nicht öffnen');
  run(g, 90, i => ({ throw: i < 50 })); assert.equal(g.level.at(4, 10), T.AIR, 'Impulsstern muss öffnen'); assert(g.flags.tor_archiv);
}
{ // Laser: Laufen schadet, Schattenschritt passiert
  const g = quiet(at('abwurf', 7, 12)); run(g, 60); const hp = g.hp;
  run(g, 60, { left: true }); assert(g.hp < hp && g.room.id === 'abwurf' && g.player.x > 5 * 16 - 1);
  run(g, 90); g.player.x = 6 * 16; const h2 = g.hp; g.player.face = -1;
  run(g, 40, i => ({ left: true, dashP: i === 2 })); assert.equal(g.hp, h2); assert(g.room.id === 'kanal' || g.player.x < 4 * 16);
}
{ // Rissige Decke bricht dauerhaft
  const g = quiet(at('kanal', 19, 12)); run(g, 60, i => ({ up: true, throwP: i === 5, throw: i === 5 }));
  assert.equal(g.level.at(19, 8), T.AIR); assert.equal(g.level.at(20, 8), T.AIR); assert(Object.keys(g.flags).some(k => k.startsWith('crack_kanal')));
}
{ // Speichern heilt und lässt sich laden
  const g = at('stille', 20, 12); let saved; g.onSave = s => { saved = s; }; g.hp = 20;
  run(g, 200, i => ({ left: g.player.cx > 12 * 16, jump: i % 40 > 29, jumpP: i % 40 === 30 && i < 160 }));
  assert.equal(g.hp, g.maxHp); assert.equal(saved.spawnPoint.room, 'stille');
  const h = new Game({ save: JSON.parse(JSON.stringify(saved)) }); assert.equal(h.room.id, 'stille'); assert(h.abilities.dash);
}
{ // Stacheln setzen auf sicheren Boden zurück
  const g = quiet(at('abwurf', 25, 12)); run(g, 60); run(g, 60, { right: true }); assert(g.hp < g.maxHp); assert(g.player.x < 28 * 16, 'zurückgesetzt');
}
// Einfacher Bot: Abstand halten, springen, Wellen ausweichen. Prüft, dass Kämpfe enden und Tore öffnen.
function fight(room, x, seedInput) {
  const g = at(room, x, 12); let lost = 0, last = g.hp, f = 0;
  for (; f < 60 * 240 && !(g.flags['boss_' + ROOM[room].arena.boss] && !g.bossDown); f++) {
    g.hp = Math.max(g.hp, 60); last = g.hp;
    g.update(seedInput(g, f)); if (g.hp < last) lost += last - g.hp;
  }
  return { g, f, lost };
}
const bot = (g, f) => {
  const p = g.player, b = g.boss; if (!b) return { [g.room.id === 'arena' ? 'right' : 'left']: true };
  const dx = b.cx - p.cx, away = Math.abs(dx) < 80, danger = g.bullets.some(q => Math.abs(q.x - p.cx) < 46 && q.y > p.y - 10) || (b.beam?.on && Math.abs(b.beam.x - p.cx) < 40);
  if (b.type === 'oni' && !b.beam) return { up: true, throwP: f % 13 === 0, right: dx > 60, left: dx < -60, jumpP: danger && p.ground, jump: !p.ground };
  const dash = !!b.beam?.on && Math.abs(b.beam.x - p.cx) < 26;
  return { right: dash ? b.beam.x > p.cx : away ? dx < 0 : dx > 0 && p.face < 0, left: dash ? b.beam.x < p.cx : away ? dx > 0 : dx < 0 && p.face > 0, up: b.type === 'oni', throwP: f % 13 === 0, throw: false, jumpP: danger && p.ground, jump: !p.ground, dashP: dash };
};
for (const [room, x] of [['archiv', 41], ['arena', 6]]) {
  const { g, f, lost } = fight(room, x, bot);
  assert(g.flags['boss_' + ROOM[room].arena.boss], room + ': Boss nicht besiegbar');
  for (const q of g.room.gates) assert.equal(g.level.at(q.x, q.y), T.AIR, room + ': Gitter bleibt zu');
  console.log(`   ${room}: ${(f / 60).toFixed(0)} s, Bot verliert ${lost} Integrität`);
}
{ // Aufzug beendet den Abschnitt
  const g = quiet(at('aufzug', 8, 12)); run(g, 120, { right: true }); assert.equal(g.mode, 'end');
}
console.log('ok  Spielregeln');
