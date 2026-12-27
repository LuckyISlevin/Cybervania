// Strukturtest: Überlappungen, passende Durchgänge, Objekte nicht in Wänden, IDs eindeutig.
import assert from 'node:assert/strict';
import { ROOMS, roomAt, TOTAL_UPGRADES } from '../src/rooms.js';
import { Level } from '../src/level.js';
import { T, TILE } from '../src/config.js';

const seen = new Map(), ids = new Set();
for (const r of ROOMS) {
  for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) {
    const k = `${r.cx + x},${r.cy + y}`;
    assert(!seen.has(k), `${r.id} überlappt ${seen.get(k)} bei ${k}`); seen.set(k, r.id);
  }
  for (const e of r.exits) {
    const n = roomAt(e[0] === 'L' ? r.cx - 1 : r.cx + r.cw, Number(e[1]));
    assert(n, `${r.id} ${e}: kein Nachbarraum`);
    assert(n.exits.includes((e[0] === 'L' ? 'R' : 'L') + e[1]), `${r.id} ${e}: ${n.id} hat keinen Gegen-Durchgang`);
  }
  const lvl = new Level(r);
  for (const i of r.items) {
    assert(!ids.has(i.id), `Item ${i.id} doppelt`); ids.add(i.id);
    assert.equal(lvl.at(i.x, i.y), T.AIR, `${r.id}: Item ${i.id} steckt fest`);
    assert(lvl.blocks(i.x, i.y + 1) || lvl.at(i.x, i.y + 1) === T.PLAT, `${r.id}: Item ${i.id} schwebt`);
  }
  for (const f of r.foes) {
    const y = f.type === 'auge' ? f.y : f.y - 1;
    assert(!lvl.solidPx(f.x * TILE, y * TILE + 8), `${r.id}: ${f.type} bei ${f.x},${f.y} steckt fest`);
    if (f.type === 'auge') assert(lvl.blocks(f.x, f.y - 1), `${r.id}: auge ohne Decke`);
    if (f.type === 'kumo' || f.type === 'ronin') assert(lvl.blocks(f.x, f.y), `${r.id}: ${f.type} bei ${f.x},${f.y} ohne Boden`);
  }
}
console.log(`ok  ${ROOMS.length} Räume, ${seen.size} Zellen, ${TOTAL_UPGRADES} Upgrades`);
