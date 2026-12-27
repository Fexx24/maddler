import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/alegreya/latin-500.css';
import Phaser from 'phaser';
import { currentChapter, mend, replay, nimlings } from './core/chapters';
import { attackOf, questionOf } from './core/duel';
import { CHAPTERS, type Chapter } from './data/chapters';
import { gainSkin, newProgress, type Checkpoint, type Progress } from './core/progress';
import { captions, frames, inView, propped, shots, type Shot } from './core/reveal';
import { Sim, type SimEvent } from './core/sim';
import { HALF } from './core/tuning';
import { themeOf } from './game/paint';
import { savedZoom, VIEW, WorldScene, type Hooks } from './game/WorldScene';
import { loadWorld } from './rooms';
import './style.css';
import { Controls } from './ui/controls';
import { loudness, prepare, setMusic, sfx, unlockAudio } from './ui/sfx';
import { onBackGesture } from './ui/app';
import { hasAccount, openAccount, settings, vault } from './ui/store';
import { UI, type MenuActions } from './ui/ui';

const world = loadWorld();
/** Beginning of a chapter: the start object in one of its rooms. */
const startPoint = (c: Chapter = CHAPTERS[0]): Checkpoint => {
  for (const r of c.rooms.map((id) => world.get(id))) {
    const s = r.objects.find((o) => o.type === 'start');
    if (s) return { room: r.id, x: s.x + s.w / 2, y: s.y + s.h - HALF };
  }
  throw new Error(`No start object in chapter ${c.id}`);
};

const ui = new UI();
const controls = new Controls(ui.touch);
const stored = vault.load();
/** A save may point to a room that no longer exists after an update: then Nim begins where the story does, with all he has. */
const fit = (p: Progress) => { if (!world.rooms.has(p.checkpoint.room)) { p.checkpoint = startPoint(); p.well = undefined; } return mend(p, world); };
const sim = new Sim(world, stored ? fit(stored) : newProgress(startPoint()));
const persist = (idle = false) => { sim.keep(); vault.save(sim.progress, idle); };
const scene = new WorldScene();

ui.onPause = (paused) => {
  controls.enabled = !paused;
  controls.release();
  document.body.classList.toggle('paused', paused);
};

function interact() {
  const o = sim.nearby();
  if (!o || ui.open) return;
  if (o.type === 'shop') ui.shop(sim.progress, () => { if (scene.wears !== sim.progress.skin) scene.dress(); persist(); });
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

const showGuide = (button: string, done?: () => void) => ui.guide(sim.progress.abilities, { button, done });

function backToWell() {
  const hadThings = Object.keys(sim.bodies.positions()).length > 0;
  sim.reset();
  const events = sim.events;
  sim.events = [];
  if (events.some((e) => e.type === 'room')) scene.showRoom();
  events.forEach(onEvent);
  if (hadThings) ui.toast(ui.t.ui.thingsBack);
}

/** Changes to another chapter: from its beginning, or to the last well Nim used there. */
function enterChapter(c: Chapter, again: boolean) {
  const p = sim.progress, here = CHAPTERS[currentChapter(p)].id;
  sim.keep();
  p.places = { ...p.places, [here]: p.checkpoint };
  if (again) replay(p, world, c, startPoint(c));
  else p.checkpoint = p.places[c.id] ?? startPoint(c);
  p.well = undefined;
  sim.respawn();
  sim.events = [];
  ui.hush();
  document.body.style.background = themeOf(sim.room).ink;
  scene.showRoom();
  persist();
}

const actions: MenuActions = { world, nim: () => ({ room: sim.room.id, x: sim.room.wx + sim.player.x, y: sim.room.wy + sim.player.y }), well: backToWell, changed: () => persist(), dressed: () => { scene.dress(); persist(); }, guide: (back) => ui.guide(sim.progress.abilities, { back }), enter: enterChapter };

controls.onCommand = (c) => {
  if (ui.scene) {
    if (c === 'interact' || c === 'menu' || c === 'confirm') ui.skip();
    return;
  }
  if (ui.open) {
    if (c === 'confirm') ui.confirm();
    else if (c === 'up') ui.moveFocus(-1);
    else if (c === 'downNav') ui.moveFocus(1);
    else if (c === 'menu' && !ui.back() && started) ui.close();
    else if (c === 'map' && ui.mapOpen) ui.close();
  } else if (c === 'interact') interact();
  else if (c === 'map') ui.map(sim.progress, actions, () => ui.close());
  else if (c === 'well') backToWell();
  else if (c === 'menu') ui.menu(sim.progress, actions);
};
onBackGesture(() => {
  if (!started && !ui.canGoBack) return false;
  controls.onCommand('menu');
  return true;
});

/** The end of a chapter: what is told, then the overview with the next one chosen. */
function finish(c: Chapter) {
  const p = sim.progress, next = Math.min(CHAPTERS.length - 1, CHAPTERS.indexOf(c) + 1);
  p.finished = [...new Set([...p.finished, c.id])];
  ui.hush();
  persist();
  prepare(Object.keys(ui.t.spoken).filter((k) => k.startsWith(c.id)));
  const overview = () => ui.chapters(p, next, actions, () => ui.close()), present = c.id === 'question' && !p.skins.includes('smoke');
  if (present) { gainSkin(p, 'smoke'); scene.dress(); persist(); }
  ui.story(ui.t.endings[c.id], () => { if (present) ui.reward(ui.t.ui.gotSkin, ...ui.t.skins.smoke, 'skin smoke', overview); else overview(); }, c.id);
}

/** The last ending waits for the light to fade, and for a menu that was opened meanwhile. */
function theEnd() { if (ui.open) setTimeout(theEnd, 300); else finish(CHAPTERS[CHAPTERS.length - 1]); }

/** Maddler announces what comes next in the last fight. It never stops the game. */
function announce(at: 'next' | 'begin' | 'phase') {
  const d = sim.duel;
  if (!d) return;
  const now = attackOf(d), t = ui.t.duel;
  if (at === 'phase') { // the new round starts with a pause of its own
    if (now.kind === 'answer') void ui.voice(t.answer[d.step], { clip: `answer${d.step}`, sticky: true });
    else { const clip = d.phase === 1 ? 'storm' : 'storm2'; void ui.voice(t[clip], { clip, sticky: true }); }
  } else if (now.kind === 'ask' && at === 'next') { const n = questionOf(d); void ui.voice(t.ask[n], { clip: `ask${n}`, sticky: true }); }
  else if (now.kind === 'answer' && at === 'next') void ui.voice(t.answer[d.step], { clip: `answer${d.step}`, sticky: true });
  else if (at === 'begin' && now.kind !== 'ask' && now.kind !== 'answer') void ui.voice(t[now.kind], { clip: now.kind, sticky: true });
}

document.getElementById('prompt')!.addEventListener('click', interact);
document.getElementById('skip')!.addEventListener('click', () => ui.skip(true));
document.getElementById('menuButton')!.addEventListener('click', () => controls.onCommand('menu'));
// Phones count only the end of a touch as permission to play sound.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, unlockAudio);

/** How often Nim took hold of something. After a few times nobody needs the hint any more. */
let grabbed = 0;
// Phones close pages without asking: remember where the crates are.
addEventListener('visibilitychange', () => { if (document.hidden) leave(); else lookForNewer(); });
addEventListener('pagehide', () => leave());
function leave() { if (started) persist(true); }

/** Goes on with another save: a newer one from elsewhere, or an earlier one the player wants back. */
function adopt(p: Progress) {
  sim.progress = fit(p);
  sim.respawn();
  sim.events = [];
  looks = [];
  flips = new Map();
  saved = false;
  lesson = -1;
  ui.hush();
  document.body.style.background = themeOf(sim.room).ink;
  if (scene.sys?.isActive()) { scene.hold(); scene.showRoom(); } // before that it will paint this room by itself
}
/** Nim cannot be moved to another save while something is open. */
const occupied = () => started && (ui.open || ui.scene);
let asking = false;
/** Compares with what the account has. False if it did not answer. */
async function compare(): Promise<boolean> {
  if (asking) return true;
  asking = true;
  try {
    const account = await openAccount();
    if (!account) return false;
    const { take, found } = await vault.connect(account, () => (started && fresh) || occupied());
    fresh = false;
    if (take) adopt(take);
    if (found && started) ui.toast(ui.t.ui.foundEarlier);
    return true;
  } catch { return false; } finally { asking = false; }
}
function lookForNewer() {
  if (occupied()) return;
  const p = vault.newer();
  if (p) { adopt(p); if (!started) title(); }
  if (hasAccount && started) void compare();
}
// The account did not answer or was lost on the way: ask again from time to time.
if (hasAccount) setInterval(() => { if (started && vault.place !== 'account') void compare(); }, 30_000);

ui.saves = {
  place: () => vault.place,
  earlier: () => { const p = vault.earlier(); return p && { chapter: CHAPTERS[currentChapter(p)].id, coins: p.coins }; },
  restore: () => {
    const p = vault.earlier();
    if (!p) return;
    if (started || known) { sim.keep(); vault.setAside(sim.progress, true); }
    adopt(p);
    persist();
    known = true;
    if (started) ui.close(); else title();
  },
};


/** What is still to be shown. It waits until no dialog is open and Maddler is silent, and a moment longer, so that switches side by side share one look. */
let looks: Shot[] = [], flips = new Map<string, boolean>(), lookAt = 0;
let saved = false;
/** Plates that need a weight show what they do only once something rests on them, not when a block slides across. When each was pressed, in seconds of play. */
const pressed = new Map<string, { since: number; door?: number }>(), RESTS = 0.8;
function showPressed() {
  for (const [flag, { since, door }] of pressed) {
    if (sim.isOn(flag) && sim.clock - since < RESTS) continue;
    pressed.delete(flag);
    if (!sim.isOn(flag)) continue;
    const stays = door !== undefined && propped(sim, door) === flag && !sim.isDone(`seen${door}`);
    if (stays) sim.markDone(`seen${door}`);
    reveal(flag, stays);
  }
}
/** Shows what a switch changes: always if it lasts, otherwise only the first time. */
function reveal(flag: string, lasting: boolean) {
  const known = `${flag}~`;
  if ((!lasting && sim.isDone(known)) || sim.duel || sim.chase !== undefined) return;
  sim.markDone(known);
  // Lenses that share a door light up one after the other: one look is enough for all of them.
  if (!lasting && sim.of('lens').some((o) => o.name === flag)) for (const o of sim.of('lens')) if (o.props.time) sim.markDone(`${o.name}~`);
  const found = shots(world, sim, flag, lasting);
  flips.set(sim.key(flag), sim.isOn(flag));
  looks = [...looks.filter((s) => s.key !== sim.key(flag) && !found.some((q) => q.id === s.id)), ...found];
  lookAt = performance.now() + 160;
  scene.hold(flips);
  if (!lasting) return;
  persist();
  saved = true;
}
/** Only says so if it is true. */
const toastSaved = () => ui.toast(vault.place === 'nowhere' ? ui.t.ui.notSaved : ui.t.ui.saved);
function showLooks() {
  if ((!looks.length && !saved && !flips.size) || ui.open || ui.scene || !started || performance.now() < lookAt) return;
  const phone = document.body.classList.contains('touch'), nim = { room: sim.room.id, x: sim.player.x, y: sim.player.y };
  const list = looks, changed = flips, near = new Set(list.filter((s) => inView(s, nim.room, scene.view, phone, nim)));
  // One real change before his eyes explains the switch: the camera does not leave for the others in this room.
  if ([...near].some((s) => s.says !== 'part' && s.says !== 'shut')) for (const s of list) if (s.room === nim.room) near.add(s);
  // A door that still waits for other switches is shown once. After that a light that flies there is enough.
  for (const s of list) if (s.says === 'part' && s.room === nim.room) { const id = `part${s.id}`; if (sim.isDone(id)) near.add(s); else sim.markDone(id); }
  const away = list.filter((s) => !near.has(s)), film = frames(world, [...away, ...[...near].filter((s) => away.some((q) => q.room === s.room))], VIEW, phone ? 120 : 84, nim);
  looks = [];
  flips = new Map();
  scene.hold();
  const filmed = new Set(film.flatMap((f) => f.shots));
  scene.mark([...near].filter((s) => !filmed.has(s)));
  if (!film.length) { // everything happened before his eyes: the sound is enough
    if (saved) { sfx.solved(!list.length || list.some((s) => s.whole)); toastSaved(); }
    saved = false;
    return;
  }
  ui.stage(true);
  scene.show(world, film, changed, (f) => ui.caption(f && captions(f), f && f.room !== nim.room ? f.room : undefined), (whole) => sfx.solved(whole), () => { ui.stage(false); if (saved) toastSaved(); saved = false; });
}

function onEvent(e: SimEvent) {
  const t = ui.t;
  if (e.type === 'grab') grabbed++;
  if (e.type === 'jump' || e.type === 'well') learn(e.type);
  if (e.type === 'form' && !e.forced && e.form !== 'water') learn(e.form);
  if (e.type === 'room') { lesson = -1; pressed.clear(); prepareRoom(); }
  if (e.type === 'switch' && sim.of('plate').some((o) => o.name === e.flag && o.props.hold)) pressed.set(e.flag!, { since: sim.clock });
  else if ((e.type === 'switch' || e.type === 'lever') && e.flag) reveal(e.flag, false);
  switch (e.type) {
    case 'form': sfx[e.form](); break;
    case 'denied': sfx.denied(); ui.toast(t.denied[e.reason]); break;
    case 'jump': case 'land': case 'die': case 'coin': case 'break': case 'switch': case 'door': sfx[e.type](); break;
    case 'stomp': sfx.land(); break;
    case 'splash': sfx.water(); break;
    case 'extinguish': sfx.steam(); break;
    case 'well': sfx.well(); break;
    case 'jet': case 'ram': case 'hover': case 'kick': case 'grab': case 'bump': case 'thud': case 'soak': case 'squeeze': case 'melt': case 'burn': case 'lever': case 'guard': case 'zap': sfx[e.type](); break;
    case 'voice': ui.speech(t.voices[e.key], e.key); break;
    case 'solved': reveal(e.flag, true); break;
    case 'nimling': {
      const n = nimlings(sim.progress, world);
      sfx.nimling();
      scene.cheer(e.x, e.y);
      ui.toast(`${t.ui.nimlingFound}: ${n.have}/${n.all}`);
      persist();
      if (n.have === n.all && !sim.progress.skins.includes('source')) {
        gainSkin(sim.progress, 'source');
        scene.dress();
        persist();
        setTimeout(() => ui.reward(t.ui.gotSkin, ...t.skins.source, 'skin source'), 1100);
      }
      break;
    }
    case 'latched': persist(); break; // the open door just stays open
    case 'opened': {
      const flag = propped(sim, e.id);
      if (flag) pressed.set(flag, { since: pressed.get(flag)?.since ?? sim.clock, door: e.id });
      break;
    }
    case 'stuck': if (grabbed < 3) ui.toast(t.ui.pull); break;
    case 'chase': sfx.wave(); sfx.thud(); break;
    case 'wrong': void ui.voice(t.wrong, { clip: 'wrong', sticky: true }); break;
    case 'riddle': void ui.voice(t.riddles[e.index], { clip: `riddle${e.index}`, sticky: true }); break; // the riddles never stop the game
    case 'memory': finish(CHAPTERS[currentChapter(sim.progress)]); break;
    case 'duel':
      if (e.what === 'next' || e.what === 'begin' || e.what === 'phase') announce(e.what);
      if (e.what === 'hurt' || e.what === 'lost') sfx.hurt();
      if (e.what === 'strike') sfx.strike();
      if (e.what === 'round' || e.what === 'piece') sfx.switch();
      if (e.what === 'douse' || e.what === 'catch' || e.what === 'pop') sfx.steam();
      if (e.what === 'flare') sfx.burn();
      if (e.what === 'crash') sfx.break();
      if (e.what === 'guard') sfx.guard();
      if (e.what === 'over') setTimeout(theEnd, 1600);
      break;
    case 'room': document.body.style.background = themeOf(sim.room).ink; ui.hush(); break;
    case 'ability': ui.reward(t.ui.gotAbility, ...t.abilities[e.ability]); break;
    case 'chest':
      if (e.slot) { ui.reward(t.ui.gotSlot, ...t.slot, 'slot'); break; }
      if (e.card) ui.reward(t.ui.gotCard, ...t.cards[e.card], e.card);
      else { sfx.reward(); ui.toast(`${t.ui.gotCoins}: ${e.coins}`); }
      break;
    case 'won': finish(CHAPTERS[currentChapter(sim.progress)]); break;
  }
  if (e.type === 'die' && ui.speaking) ui.hush();
  if (sim.duel && e.type === 'die') announce('next'); // he waits and asks again
  if (['room', 'well', 'coin', 'break', 'switch', 'extinguish', 'chest', 'ability', 'voice', 'memory', 'won', 'lever', 'duel', 'die'].includes(e.type)) persist();
}

/** A Nimling nearby is hardly to be heard, now and then. */
let peepAt = 0;
function listen() {
  if (!started || ui.open || ui.scene || ui.speaking || performance.now() < peepAt) return;
  const p = sim.player;
  if (!sim.of('nimling').some((o) => !sim.isDone(o.id) && Math.hypot(o.x + 16 - p.x, o.y + 16 - p.y) < 210)) return;
  peepAt = performance.now() + 4200;
  sfx.peep();
}

/** Loads what Maddler may say in this room, so that he does not hesitate. */
function prepareRoom() {
  const t = ui.t, names = sim.of('voice').map((o) => String(o.props.key));
  if (sim.riddles.length) names.push('wrong', ...t.riddles.map((_, i) => `riddle${i}`));
  if (sim.of('duel').length) names.push('heat', 'wind', 'flood', 'hunt', 'storm', 'storm2', ...t.duel.ask.map((_, i) => `ask${i}`), ...t.duel.answer.map((_, i) => `answer${i}`));
  prepare(names);
}

/** Is there a save to go on with? And has this one been begun just now? */
let started = false, known = !!stored, fresh = false;
function start(anew: boolean) {
  started = true;
  fresh = anew;
  prepareRoom();
  if (vault.place === 'nowhere' && !asking) ui.toast(ui.t.ui.notSaved);
  if (!anew) {
    if (!settings.guideSeen) showGuide(ui.t.ui.close);
    return;
  }
  if (known) vault.setAside(sim.progress);
  known = true;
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
  loudness,
  scene: () => ui.scene && !scene.showing,
  watching: () => ui.scene,
  frame: () => {
    controls.pollGamepad();
    if (ui.scene) controls.drop();
    document.body.classList.toggle('gripping', sim.player.grip >= 0);
    const riddles = !!sim.duel || (sim.boss.index >= 0 && !sim.isDone('boss'));
    setMusic({ theme: sim.room.theme, grip: started && (ui.speaking || riddles || sim.chase !== undefined) });
    showPressed();
    listen();
    showLooks();
    if (lesson === 0 && Math.abs(sim.player.vx) > 100) learn('move');
    ui.hint(ui.open || ui.scene || ui.speaking ? undefined : LESSON[lesson]);
    const near = started && !ui.open && !ui.scene ? sim.nearby() : undefined;
    ui.hud(sim.progress.coins, sim.player.form, near && (near.type === 'shop' ? 'trade' : 'read'), sim.progress.abilities, sim.duel?.lives, sim.duel?.full);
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

const title = (state?: 'searching' | 'silent') => ui.title(known, start, state);
// The device may have lost what the account still has, so the account is asked first. It does not get for ever to answer.
if (hasAccount) {
  title('searching');
  let shown = false;
  const show = (state?: 'silent') => { if (!started && !shown) { shown = true; title(state); } };
  setTimeout(() => show(known ? undefined : 'silent'), known ? 3500 : 12_000);
  void compare().then((answered) => {
    if (vault.current) known = true;
    if (started) return;
    shown = false;
    show(answered || known ? undefined : 'silent');
  });
} else title();

// Lets automated tests and curious people look inside.
Object.assign(window, { maddler: { sim, scene, ui } });
