// Durchspielbarkeit: sucht mit der echten Spielphysik Wege zwischen Durchgängen und Items.
// Danach wird die Welt mit den jeweils vorhandenen Fähigkeiten durchlaufen.
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ROOMS, ROOM, roomAt } from '../src/rooms.js';
import { Level } from '../src/level.js';
import { Player } from '../src/player.js';
import { T, TILE, CELL_H } from '../src/config.js';

const STEP = 4;
const ACTIONS = [];
for (const d of [-1, 0, 1]) for (const j of [0, 1, 2]) ACTIONS.push({ d, j, dash: 0 }); // j: 0 aus, 1 halten, 2 neu drücken
ACTIONS.push({ d: -1, j: 0, dash: 1 }, { d: 1, j: 0, dash: 1 }, { d: 0, j: 2, down: 1, dash: 0 });
const F = ['x', 'y', 'vx', 'vy', 'face', 'ground', 'wall', 'coyote', 'buffer', 'lock', 'dashT', 'dashCd', 'airDash', 'drop'];

function flagsFor(room, ab) {
  const f = {};
  for (let i = 0; i < room.t.length; i++) if (room.t[i] === T.CRACK) f[`crack_${room.id}_${i}`] = 1; // Wurfstern reicht
  if (ab.impuls) for (const d of room.doors) f[d.id] = 1;
  if (room.arena) f[`boss_${room.arena.boss}`] = 1;
  return f;
}
function exitPos(room, e) {
  const y = ((Number(e[1]) - room.cy) * CELL_H + 12) * TILE - 24;
  return { x: e[0] === 'L' ? 4 : room.w * TILE - 14, y };
}
// Liefert die Menge erreichbarer Ziele ab Start.
function explore(room, start, ab) {
  const lvl = new Level(room, flagsFor(room, ab));
  const goals = new Set([...room.exits, ...room.items.map(i => i.id), ...(room.goal ? ['ZIEL'] : []), ...(room.save ? ['SAVE'] : [])]);
  const found = new Set(), p = new Player(start.x, start.y, ab); p.ground = true;
  const N = F.length, snap = () => F.map(k => +p[k]), load = s => { for (let i = 0; i < N; i++) p[F[i]] = s[i]; };
  const key = () => {
    let k = (p.x / 4 | 0) + 4;
    k = k * 512 + (p.y / 4 | 0); k = k * 16 + Math.round(p.vy) + 8; k = k * 16 + Math.round(p.vx) + 8;
    return k * 128 + (p.ground ? 1 : 0) + (p.wall + 1) * 2 + (p.dashT > 0 ? 8 : 0) + (p.airDash ? 16 : 0) + (p.dashCd > 0 ? 32 : 0) + (p.lock > 0 ? 64 : 0);
  };
  const seen = new Set([key()]), queue = [snap()], inp = {};
  for (let qi = 0; qi < queue.length && found.size < goals.size; qi++) {
    for (const a of ACTIONS) {
      if (a.dash && !ab.dash) continue;
      load(queue[qi]);
      let dead = false;
      for (let f = 0; f < STEP && !dead; f++) {
        inp.left = a.d < 0; inp.right = a.d > 0; inp.down = !!a.down; inp.jump = a.j > 0; inp.jumpP = a.j === 2 && f === 0; inp.dashP = !!a.dash && f === 0;
        p.update(inp, lvl); p.events.length = 0;
        if (lvl.overlaps({ x: p.x + 2, y: p.y, w: 6, h: 18 }, T.SPIKE)) dead = true;
        const row = room.cy + Math.floor(p.cy / TILE / CELL_H);
        if (p.cx < 4) { found.add('L' + row); dead = true; }
        if (p.cx > lvl.pw - 4) { found.add('R' + row); dead = true; }
        for (const i of room.items) if (Math.abs(p.cx - i.x * 16 - 8) < 12 && Math.abs(p.cy - i.y * 16 - 8) < 18) found.add(i.id);
        if (room.goal && Math.abs(p.cx - room.goal.x * 16) < 12) found.add('ZIEL');
        if (room.save && p.ground && Math.abs(p.cx - room.save.x * 16) < 20) found.add('SAVE');
      }
      if (dead) continue;
      const k = key();
      if (!seen.has(k)) { seen.add(k); queue.push(snap()); }
    }
  }
  return found;
}

const SETS = [{}, { krallen: true }, { krallen: true, dash: true }, { krallen: true, dash: true, impuls: true }];
const startOf = (room, entry) => entry === 'SPAWN' ? { x: room.spawn.x * 16, y: room.spawn.y * 16 - 24 } : exitPos(room, entry);

if (!isMainThread) {
  parentPort.on('message', ([id, entry, s]) => parentPort.postMessage([...explore(ROOM[id], startOf(ROOM[id], entry), SETS[s])]));
} else {
  const t0 = Date.now(), result = new Map();
  const tasks = ROOMS.flatMap(r => [...r.exits, ...(r.spawn ? ['SPAWN'] : [])].flatMap(e => SETS.map((_, s) => [r.id, e, s])))
    .sort((a, b) => ROOM[b[0]].t.length - ROOM[a[0]].t.length);
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), 8) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url)); let cur;
    const next = () => { cur = tasks.shift(); if (cur) w.postMessage(cur); else { w.terminate(); done(); } };
    w.on('message', r => { result.set(cur.join('|'), r); next(); }); w.on('error', fail); next();
  })));

  // Weltdurchlauf mit festen Fähigkeiten.
  const flood = s => {
    const got = new Set(), done = new Map(), stack = [['abwurf', 'SPAWN']], rooms = new Set();
    while (stack.length) {
      const [id, entry] = stack.pop(), k = [id, entry, s].join('|');
      if (done.has(k)) continue;
      const room = ROOM[id], found = result.get(k); done.set(k, found); rooms.add(id);
      for (const g of found) {
        if (/^[LR]\d$/.test(g)) stack.push([roomAt(g[0] === 'L' ? room.cx - 1 : room.cx + room.cw, Number(g[1])).id, (g[0] === 'L' ? 'R' : 'L') + g[1]]);
        else got.add(g);
      }
    }
    return { got, rooms, done };
  };
  const errors = [];
  const check = (label, s, need, forbid) => {
    const r = flood(s);
    for (const n of need) if (!r.got.has(n)) errors.push(`${label}: ${n} nicht erreichbar`);
    for (const n of forbid) if (r.got.has(n)) errors.push(`${label}: ${n} zu früh erreichbar`);
    for (const [k, found] of r.done) if (!found.some(g => /^[LR]\d$/.test(g))) errors.push(`Sackgasse: ${k}`);
    console.log(`${label}: ${r.rooms.size} Räume, ${[...r.got].join(' ')}`);
    return r;
  };
  check('Start', 0, ['krallen', 'SAVE'], ['dash', 'impuls', 'ZIEL', 'herz1', 'schliff1', 'schliff2']);
  check('Wandkrallen', 1, ['dash', 'herz1', 'herz2', 'schliff1', 'schliff2'], ['impuls', 'ZIEL', 'herz3', 'schliff3']);
  check('Schattenschritt', 2, ['impuls', 'herz3', 'herz4', 'schliff3'], ['ZIEL']);
  const end = check('Impulsstern', 3, ['ZIEL', 'herz1', 'herz2', 'herz3', 'herz4', 'schliff1', 'schliff2', 'schliff3'], []);
  if (end.rooms.size !== ROOMS.length) errors.push('Räume fehlen: ' + ROOMS.filter(r => !end.rooms.has(r.id)).map(r => r.id));
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
  assert.deepEqual(errors, []);
  console.log('ok  durchspielbar, Sperren halten, keine Sackgassen');
}
