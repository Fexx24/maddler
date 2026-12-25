import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/alegreya/latin-500.css';
import Phaser from 'phaser';
import { newProgress, type Checkpoint } from './core/progress';
import { Sim, type SimEvent } from './core/sim';
import { HALF } from './core/tuning';
import { themeOf } from './game/paint';
import { savedZoom, VIEW, WorldScene, type Hooks } from './game/WorldScene';
import { loadWorld } from './rooms';
import './style.css';
import { Controls } from './ui/controls';
import { setMusic, sfx, unlockAudio } from './ui/sfx';
import { loadSave, save, settings } from './ui/store';
import { UI } from './ui/ui';

const world = loadWorld();
const startPoint = (): Checkpoint => {
  for (const r of world.rooms.values()) {
    const s = r.objects.find((o) => o.type === 'start');
    if (s) return { room: r.id, x: s.x + s.w / 2, y: s.y + s.h - HALF };
  }
  throw new Error('No start object in any room');
};

const ui = new UI();
const controls = new Controls(ui.touch);
const stored = loadSave();
// A save may point to a room that no longer exists after an update.
const sim = new Sim(world, stored && world.rooms.has(stored.checkpoint.room) ? stored : newProgress(startPoint()));
const persist = () => save(sim.progress);
const scene = new WorldScene();

ui.onPause = (paused) => {
  controls.enabled = !paused;
  controls.release();
  document.body.classList.toggle('paused', paused);
};

let sparksBefore = 0;
function interact() {
  const o = sim.nearby();
  if (!o || ui.open) return;
  sparksBefore = sim.maxEnergy; // a bought spark is lit at once
  if (o.type === 'shop') ui.shop(sim.progress, () => { sim.player.energy = Math.min(sim.maxEnergy, sim.player.energy + sim.maxEnergy - sparksBefore); sparksBefore = sim.maxEnergy; persist(); });
  else ui.story([ui.t.tablets[String(o.props.key)]]);
}

/** Hands-on lesson at the very beginning: one instruction at a time, done when the player has done it. */
const LESSON = ['move', 'jump', 'ice', 'steam', 'well', 'done'] as const;
let lesson = -1;
function learn(done: (typeof LESSON)[number]) {
  if (LESSON[lesson] !== done) return;
  lesson = done === 'done' ? -1 : lesson + 1;
  if (LESSON[lesson] === 'done') setTimeout(() => learn('done'), 5000);
}

const showGuide = (button: string, done?: () => void) => ui.guide(sim.maxEnergy, button, done);

function backToWell() {
  sim.die();
  const events = sim.events;
  sim.events = [];
  if (events.some((e) => e.type === 'room')) scene.showRoom();
  events.forEach(onEvent);
}

controls.onCommand = (c) => {
  if (ui.scene) {
    if (c === 'interact' || c === 'menu' || c === 'confirm') ui.skip();
    return;
  }
  if (ui.open) {
    if (c === 'confirm') ui.confirm();
    else if (c === 'up') ui.moveFocus(-1);
    else if (c === 'downNav') ui.moveFocus(1);
    else if (c === 'menu' && started) ui.close();
  } else if (c === 'interact') interact();
  else if (c === 'well') backToWell();
  else if (c === 'menu') ui.menu(sim.progress, { well: backToWell, changed: persist, guide: () => showGuide(ui.t.ui.close) });
};
document.getElementById('prompt')!.addEventListener('click', interact);
document.getElementById('skip')!.addEventListener('click', () => ui.skip(true));
document.getElementById('menuButton')!.addEventListener('click', () => controls.onCommand('menu'));
// Phones count only the end of a touch as permission to play sound.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, unlockAudio);

const asked = new Set<number>();
function onEvent(e: SimEvent) {
  const t = ui.t;
  if (e.type === 'jump' || e.type === 'well') learn(e.type);
  if (e.type === 'form' && !e.forced && e.form !== 'water') learn(e.form);
  if (e.type === 'room') lesson = -1;
  switch (e.type) {
    case 'form': sfx[e.form](); break;
    case 'denied': sfx.denied(); ui.toast(t.denied[e.reason]); if (e.reason === 'energy') ui.noSparks(); break;
    case 'jump': case 'land': case 'die': case 'coin': case 'break': case 'switch': case 'door': sfx[e.type](); break;
    case 'stomp': sfx.land(); break;
    case 'splash': sfx.water(); break;
    case 'extinguish': sfx.steam(); break;
    case 'well': sfx.well(); break;
    case 'voice': ui.speech(t.voices[e.key]); break;
    case 'wrong': ui.voice(t.wrong, true); break;
    case 'riddle':
      // Each riddle gets its scene once. After a wrong answer the question returns without a wait.
      if (asked.has(e.index)) ui.voice(t.riddles[e.index], true);
      else ui.speech(t.riddles[e.index], true);
      asked.add(e.index);
      break;
    case 'room': document.body.style.background = themeOf(sim.room).ink; ui.hush(); break;
    case 'ability': ui.reward(t.ui.gotAbility, ...t.abilities[e.ability]); break;
    case 'chest':
      if (e.spark) { ui.reward(t.ui.gotSpark, ...t.shop.energy); break; }
      if (e.card) ui.reward(t.ui.gotCard, ...t.cards[e.card]);
      else { sfx.reward(); ui.toast(`${t.ui.gotCoins}: ${e.coins}`); }
      break;
    case 'won': ui.hush(); ui.story(t.ending); break;
  }
  if (e.type === 'die' && ui.speaking) ui.hush();
  if (!['form', 'denied', 'jump', 'land', 'splash', 'stomp', 'riddle', 'wrong'].includes(e.type)) persist();
}

let started = false;
function start(fresh: boolean) {
  started = true;
  if (!fresh) {
    if (!settings.guideSeen) showGuide(ui.t.ui.close);
    return;
  }
  asked.clear();
  sim.progress = newProgress(startPoint());
  sim.respawn();
  sim.events = [];
  scene.showRoom();
  persist();
  ui.story(ui.t.intro, () => showGuide(ui.t.ui.try, () => { lesson = 0; }));
}

const hooks: Hooks = {
  sim,
  input: () => controls.read(),
  running: () => started && !ui.open && !ui.scene,
  event: onEvent,
  speaking: () => ui.speaking,
  scene: () => ui.scene,
  frame: () => {
    controls.pollGamepad();
    if (ui.scene) controls.drop();
    const riddles = sim.boss.index >= 0 && !sim.isDone('boss');
    setMusic({ theme: sim.room.theme, grip: started && (ui.speaking || riddles) });
    if (lesson === 0 && Math.abs(sim.player.vx) > 100) learn('move');
    ui.hint(ui.open || ui.speaking ? undefined : LESSON[lesson]);
    const near = started && !ui.open && !ui.scene ? sim.nearby() : undefined;
    ui.hud(sim.progress.coins, sim.player.form, sim.player.energy, sim.maxEnergy, near && (near.type === 'shop' ? 'trade' : 'read'));
  },
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.w * savedZoom(),
  height: VIEW.h * savedZoom(),
  backgroundColor: themeOf(sim.room).ink,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  audio: { noAudio: true },
  banner: false,
  powerPreference: 'high-performance',
});
game.scene.add('world', scene, true, hooks);
document.body.style.background = themeOf(sim.room).ink;
ui.title(!!stored, start);

// Lets automated tests and curious people look inside.
Object.assign(window, { maddler: { sim, scene, ui } });
