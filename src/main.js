import { VIEW_W, VIEW_H } from './config.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Audio } from './audio.js';

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('cybervania.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('cybervania.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const options = { music: 6, sfx: 7, shake: !calm, assist: false, ...store.get('optionen') };
const canvas = document.getElementById('spiel'), stage = document.getElementById('buehne'), touch = document.getElementById('touch');
const input = new Input(), audio = new Audio(options), view = new Renderer(canvas);
view.input = input; input.attach(window, touch);

let mode = 'title', game = null, introT = 0, save = store.get('stand');
const setMode = m => { mode = m; };
const persist = s => { save = s; store.set('stand', s); };
const begin = s => { game = new Game({ save: s, sfx: n => audio.sfx(n), options }); game.onSave = persist; if (!s) persist(game.toSave()); setMode('play'); };
const saveOptions = () => { audio.volumes(); store.set('optionen', options); };
const desktop = window.desktop; // nur in der Windows-Version vorhanden, siehe desktop/preload.cjs
const fullscreen = () => desktop ? desktop.fullscreen() : (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen?.())?.catch?.(() => {});

const cycle = k => () => { options[k] = (options[k] + 2) % 12; if (options[k] > 10) options[k] = 0; saveOptions(); };
const optionItems = () => [
  { label: () => `MUSIK        ${options.music}`, act: cycle('music'), side: d => { options.music = Math.max(0, Math.min(10, options.music + d)); saveOptions(); } },
  { label: () => `EFFEKTE      ${options.sfx}`, act: cycle('sfx'), side: d => { options.sfx = Math.max(0, Math.min(10, options.sfx + d)); saveOptions(); } },
  { label: () => `WACKELN      ${options.shake ? 'AN' : 'AUS'}`, act: () => { options.shake = !options.shake; saveOptions(); } },
  { label: () => `SCHONMODUS   ${options.assist ? 'AN' : 'AUS'}`, act: () => { options.assist = !options.assist; saveOptions(); } },
  { label: 'VOLLBILD', act: fullscreen },
];
const menus = {
  title: { i: 0, items: [] },
  pause: { i: 0, title: 'PAUSE', items: [{ label: 'WEITERSPIELEN', act: () => setMode('play') }, { label: 'STEUERUNG', act: () => setMode('help') }, ...optionItems(), { label: 'ZUM TITEL', act: toTitle }] },
  options: { i: 0, title: 'OPTIONEN', items: [...optionItems(), { label: 'ZURÜCK', act: () => setMode('title') }] },
  dead: { i: 0, items: [{ label: 'ZURÜCK ZUM SCHREIN', act: retry }, { label: 'ZUM TITEL', act: toTitle }] },
  confirm: { i: 1, title: 'SPIELSTAND LÖSCHEN?', items: [{ label: 'JA, NEU BEGINNEN', act: () => { introT = 0; setMode('intro'); } }, { label: 'NEIN, ZURÜCK', act: () => setMode('title') }] },
  help: { i: 0, title: 'STEUERUNG', items: [{ label: 'ZURÜCK', act: () => setMode(game ? 'pause' : 'title') }] },
};
// Funde und Bosssiege sind sofort gesichert, der Rückkehrpunkt ist der zuletzt besuchte Schrein.
function retry() { const { deaths, time, visited } = game; persist({ ...save, deaths, time, visited: { ...visited } }); begin(save); }
function toTitle() {
  game = null; setMode('title');
  menus.title.items = [
    ...(save ? [{ label: 'WEITER', act: () => begin(save) }] : []),
    { label: 'NEUES SPIEL', act: () => { if (save) { menus.confirm.i = 1; setMode('confirm'); } else { introT = 0; setMode('intro'); } } },
    { label: 'STEUERUNG', act: () => setMode('help') }, { label: 'OPTIONEN', act: () => setMode('options') }, { label: 'VOLLBILD', act: fullscreen },
    ...(desktop ? [{ label: 'BEENDEN', act: () => desktop.quit() }] : []),
  ]; menus.title.i = 0;
}
toTitle();

function navigate(menu, inp) {
  const n = menu.items.length;
  if (inp.upP) { menu.i = (menu.i + n - 1) % n; audio.sfx('menu'); } if (inp.downP) { menu.i = (menu.i + 1) % n; audio.sfx('menu'); }
  const it = menu.items[menu.i];
  if (it.side && (inp.leftP || inp.rightP)) { it.side(inp.rightP ? 1 : -1); audio.sfx('menu'); } else if (inp.okP || inp.jumpP || inp.throwP) { audio.sfx('ok'); it.act(); }
}
const activeMenu = () => mode === 'play' ? (game?.mode === 'dead' && game.deadT > 70 ? menus.dead : null) : menus[mode] || null;

function step() {
  const inp = input.sample();
  if (input.device === 'pad' && (inp.okP || inp.jumpP)) audio.start();
  if (inp.fullP) fullscreen();
  if (mode === 'play') {
    if (game.mode === 'dead') { if (game.deadT > 70) navigate(menus.dead, inp); game?.update(inp); }
    else if (game.mode === 'end' && game.endT > 130 && (inp.jumpP || inp.okP)) toTitle();
    else if (inp.pauseP && game.mode === 'play') { menus.pause.i = 0; setMode('pause'); audio.sfx('menu'); }
    else if (inp.mapP && game.mode === 'play') { setMode('map'); audio.sfx('menu'); }
    else game.update(inp);
  } else if (mode === 'map') { if (inp.mapP || inp.pauseP || inp.backP) setMode('play'); }
  else if (mode === 'intro') { introT++; if (introT > 30 && (inp.jumpP || inp.okP || inp.throwP || inp.pauseP)) begin(null); }
  else if ((inp.pauseP || inp.backP) && mode !== 'title') setMode(mode === 'pause' ? 'play' : mode === 'help' && game ? 'pause' : 'title');
  else navigate(menus[mode], inp);
  audio.play(mode === 'play' || mode === 'map' || mode === 'pause' ? (game?.boss ? 'boss' : game?.room.zone) : mode === 'help' && game ? game.room.zone : 'title');
}
function draw() {
  if (mode === 'title') return view.title(menus.title, input);
  if (mode === 'intro') return view.intro(introT, input);
  if (game) { view.game(game); if (game.mode === 'dead') view.dead(game, menus.dead); if (game.mode === 'end') view.end(game); } else view.title({ i: -1, items: [] }, input);
  if (mode === 'map') view.map(game, input);
  if (['pause', 'options', 'confirm'].includes(mode)) view.pause(menus[mode]);
  if (mode === 'help') view.help(menus.help, input);
}

let last = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  acc = Math.min(acc + now - last, 100); last = now;
  let stepped = false; while (acc >= 1000 / 60 - .5) { step(); acc = Math.max(0, acc - 1000 / 60); stepped = true; }
  audio.tick(); if (stepped) draw();
}
requestAnimationFrame(t => { last = t; frame(t); });

// Größte Darstellung mit festem Seitenverhältnis; ganzzahlig, wenn dabei kaum Fläche verloren geht
function fit() {
  const d = devicePixelRatio || 1, w = stage.clientWidth * d, h = stage.clientHeight * d, s = Math.min(w / VIEW_W, h / VIEW_H), k = Math.floor(s) / s > .88 ? Math.floor(s) : s;
  canvas.style.width = VIEW_W * k / d + 'px'; canvas.style.height = VIEW_H * k / d + 'px';
}
new ResizeObserver(fit).observe(stage); fit();

const showTouch = () => { touch.hidden = false; stage.classList.add('mit-touch'); };
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) showTouch();
addEventListener('touchstart', showTouch, { once: true, passive: true });
for (const e of ['keydown', 'pointerdown', 'pointerup']) addEventListener(e, () => audio.start());
canvas.addEventListener('pointerdown', e => {
  const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VIEW_W, y = (e.clientY - r.top) / r.height * VIEW_H, m = activeMenu(); canvas.focus();
  const i = m ? m.items.findIndex(({ box: b }) => b && x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3]) : -1;
  if (i >= 0) { m.i = i; audio.start(); audio.sfx('ok'); m.items[i].act(); } else if (mode === 'intro' || (mode === 'play' && ['item', 'end'].includes(game.mode))) input.queued.add('ok');
});
input.onBlur = () => { if (mode === 'play' && game.mode === 'play') { menus.pause.i = 0; setMode('pause'); } };
if (new URLSearchParams(location.search).has('debug')) window.cybervania = { get game() { return game; }, get mode() { return mode; }, begin, setMode, view, step, draw };
