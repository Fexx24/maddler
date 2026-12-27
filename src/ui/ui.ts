import { desktop } from './app';
import { canFill, filled, onFill, toggleFill, viaHome } from './fullscreen';
import { buy, moreToCome, priceOf, slots, toggleCard, type Progress } from '../core/progress';
import type { Form } from '../core/sim';
import { chapterState, currentChapter, nimlings, tally } from '../core/chapters';
import { chart } from '../core/map';
import type { World } from '../core/room';
import type { Says } from '../core/reveal';
import { CHAPTERS, type Chapter } from '../data/chapters';
import { cardPicture, chapterPicture, chartPicture, formPicture, nimlingPicture, ringPicture, type Picture } from './art';
import { CARDS } from '../data/cards';
import { SHOP } from '../data/shop';
import { SKINS, type SkinId } from '../data/skins';
import { TEXT } from '../data/text';
import { FORMS } from './controls';
import { BURST } from '../core/sim';
import { applyMusicSetting, quiet, say, sfx } from './sfx';
import { saveSettings, settings } from './store';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

const ICONS: Record<Form | 'left' | 'right' | 'down' | 'jump' | 'fill' | 'unfill' | 'plus' | 'minus', string> = {
  fill: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', unfill: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
  water: '<path d="M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3Z"/>',
  ice: '<path d="M12 2.5 20 7v10l-8 4.5L4 17V7Z"/><path d="m4 7 8 4.5L20 7M12 11.5v10"/>',
  steam: '<path d="M7 20c-3-3 3-5 0-8s2-5 1-8M13 20c-3-3 3-5 0-8s2-5 1-8M19 20c-3-3 3-5 0-8s2-5 1-8"/>',
  plus: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M8 10.5h5M10.5 8v5"/>', minus: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M8 10.5h5"/>',
  left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m5 9 7 7 7-7"/>', jump: '<path d="m5 15 7-7 7 7"/>',
};
/** Signs of the abilities. They replace the sign of a form while pressing it again does something. */
const SKILLS: Record<Form, string> = {
  water: '<path d="M3 8h9M3 12h13M3 16h9"/><path d="m14 6 6 6-6 6"/>',
  ice: '<path d="m4 5 7 7-7 7M11 5l7 7-7 7"/><path d="M21 5v14"/>',
  steam: '<path d="M12 4a8 8 0 1 0 8 8"/><path d="M10 9v6M14 9v6"/>',
};
const DROP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c4 5 6.5 8 6.5 11.8a6.5 6.5 0 0 1-13 0c0-3.8 2.5-6.8 6.5-11.8Z"/></svg>';
const icon = (n: keyof typeof ICONS) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

/** All text and menus are HTML on top of the canvas: sharp, translatable, usable with screen readers. */
export class UI {
  readonly touch = $('touch');
  private panel = $('panel');
  private onClose?: () => void;
  private voiceTimer = 0;
  private toastTimer = 0;
  private shown = '';
  private hinted = '';
  onPause: (paused: boolean) => void = () => {};

  constructor() {
    const hold = (n: 'left' | 'right' | 'down' | 'jump') => `<button data-hold="${n}" class="${n}" tabindex="-1">${icon(n)}</button>`;
    this.touch.innerHTML =
      `<div class="pad">${hold('left')}${hold('down')}${hold('right')}</div>` +
      `<div class="acts"><div class="forms">${FORMS.map((f) => `<button data-form="${f}" class="${f}" tabindex="-1">${icon(f)}</button>`).join('')}</div>${hold('jump')}</div>`;
    const touchMode = (on: boolean) => {
      if (document.body.classList.contains('touch') === on) return;
      document.body.classList.toggle('touch', on);
      dispatchEvent(new Event('resize')); // the picture makes room for the buttons
    };
    touchMode(matchMedia('(pointer: coarse)').matches);
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchMode(true); });
    addEventListener('keydown', () => touchMode(false));
    // it can also end with a key or a gesture of the device
    onFill(() => {
      const corner = this.panel.querySelector<HTMLElement>('.fill'), state = this.panel.querySelector('[data-key=fill] em');
      if (corner) this.markFill(corner);
      if (state) state.textContent = filled() ? this.t.ui.on : this.t.ui.off;
    });
    this.translate();
  }

  get t() { return TEXT[settings.lang]; }
  get open() { return !this.panel.hidden; }

  translate() {
    document.documentElement.lang = settings.lang;
    const u = this.t.ui;
    $('rotate').textContent = u.rotate;
    $('skip').innerHTML = `${u.skip} <kbd>E</kbd>`;
    $('menuButton').setAttribute('aria-label', u.menu);
    this.touch.querySelectorAll<HTMLElement>('[data-form]').forEach((b) => b.setAttribute('aria-label', this.t.forms[b.dataset.form as Form]));
    this.touch.querySelectorAll<HTMLElement>('[data-hold]').forEach((b) =>
      b.setAttribute('aria-label', u[b.dataset.hold as 'left' | 'right' | 'down' | 'jump']));
  }

  /** `lives`: only during the last fight. */
  hud(coins: number, form: Form, prompt: 'read' | 'trade' | undefined, abilities: readonly string[] = [], lives?: number, full = 3) {
    const skilled = abilities.includes(BURST[form]);
    const state = `${coins}|${form}|${prompt}|${settings.lang}|${skilled}|${lives}|${full}`;
    if (state === this.shown) return;
    this.shown = state;
    $('coins').textContent = String(coins);
    this.touch.querySelectorAll<HTMLElement>('[data-form]').forEach((b) => {
      const now = b.dataset.form === form, sign = now && skilled ? 'skill' : 'form';
      b.classList.toggle('current', now);
      b.classList.toggle('skill', now && skilled);
      if (b.dataset.sign !== sign) { b.dataset.sign = sign; b.innerHTML = sign === 'skill' ? `<svg viewBox="0 0 24 24" aria-hidden="true">${SKILLS[form]}</svg>` : icon(b.dataset.form as Form); }
    });
    const l = $('lives');
    l.hidden = lives === undefined;
    l.innerHTML = Array.from({ length: full }, (_, i) => `<i class="${i < (lives ?? 0) ? 'full' : ''}">${DROP}</i>`).join('');
    l.setAttribute('aria-label', `${this.t.ui.lives}: ${lives ?? 0}/${full}`);
    const k = $('skill');
    k.hidden = !skilled;
    if (skilled) k.innerHTML = `<kbd>${FORMS.indexOf(form) + 1}</kbd> ${this.t.abilities[BURST[form]][0]}`;
    const p = $('prompt');
    p.hidden = !prompt;
    if (prompt) p.innerHTML = `<kbd>E</kbd> ${this.t.ui[prompt]}`;
  }

  // --- small messages --------------------------------------------------------

  private sceneTimer = 0;
  private sceneStart = 0;
  /** True while Maddler has the stage: the game stands still until he is done or the player skips. */
  get scene() { return !$('skip').hidden; }
  stage(on: boolean) {
    this.sceneStart = performance.now();
    clearTimeout(this.sceneTimer);
    $('skip').hidden = !on;
    document.body.classList.toggle('scene', on);
  }

  /** What the camera shows, in a few words, and where if it is another room. Nothing hides the line. */
  caption(list?: { says: Says; count?: [number, number] }[], room?: string) {
    const c = $('caption');
    c.classList.toggle('on', !!list?.length);
    if (!list?.length) return;
    const line = document.createElement('span'), where = document.createElement('small');
    line.textContent = list.map(({ says, count }) => this.t.looks[says].replace('{n}', String(count?.[0] ?? 0)).replace('{m}', String(count?.[1] ?? 0))).join(' · ');
    where.textContent = (room && this.t.places[room]) ?? '';
    c.replaceChildren(...(where.textContent ? [where] : []), line);
  }

  /** Maddler takes the stage. With a voice the scene lasts as long as he speaks, without one as long as reading takes. */
  speech(text: string, clip: string) {
    const length = this.voice(text, { clip, sticky: true });
    this.stage(true);
    this.sceneTimer = window.setTimeout(() => this.hush(), 2200 + text.length * 50);
    void length.then((s) => {
      if (s === undefined) return;
      clearTimeout(this.sceneTimer);
      this.sceneTimer = window.setTimeout(() => this.hush(), s * 1000 + 700);
    });
  }

  /** `sure`: a button that only means skip. Others are ignored at first, they may still belong to the game. */
  skip(sure = false) {
    if (!sure && performance.now() - this.sceneStart < 600) return;
    this.hush();
  }

  /** Maddler speaking without stopping the game. */
  voice(text: string, how: { clip?: string; sticky?: boolean } = {}): Promise<number | undefined> {
    const v = $('voice');
    clearTimeout(this.voiceTimer);
    v.textContent = text;
    v.classList.add('on');
    if (!settings.speech) sfx.voice();
    if (!how.sticky) this.voiceTimer = window.setTimeout(() => this.hush(), 3500 + text.length * 55);
    return how.clip ? say(how.clip) : Promise.resolve(undefined);
  }
  hush() { this.stage(false); clearTimeout(this.voiceTimer); if (this.speaking) quiet(); $('voice').classList.remove('on'); }
  get speaking() { return $('voice').classList.contains('on'); }

  /** One line of guidance at the bottom of the picture. Empty text hides it. */
  hint(step?: keyof typeof TEXT.de.steps) {
    const text = step ? this.t.steps[step][document.body.classList.contains('touch') ? 1 : 0] : '';
    if (text === this.hinted) return; // called every frame, the page should only change when needed
    this.hinted = text;
    if (text) $('hint').textContent = text;
    $('hint').classList.toggle('on', !!text);
  }

  toast(text: string) {
    const t = $('toast');
    clearTimeout(this.toastTimer);
    t.textContent = text;
    t.classList.add('on');
    this.toastTimer = window.setTimeout(() => t.classList.remove('on'), 2600);
  }

  // --- panels ----------------------------------------------------------------

  private show(cls: string, children: (Node | string)[], onClose?: () => void, onBack?: () => void) {
    this.panel.className = cls;
    this.onBack = onBack;
    this.panel.replaceChildren(...children);
    this.panel.hidden = false;
    this.onClose = onClose;
    this.onPause(true);
    this.panel.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
  }

  private onBack?: () => void;
  get canGoBack() { return !!this.onBack; }
  /** Leaves a sub-page. False if there is nothing to go back to. */
  back() {
    const run = this.onBack;
    run?.();
    return !!run;
  }

  close() {
    if (!this.open) return;
    const then = this.onClose;
    this.onClose = undefined;
    this.onBack = undefined;
    this.panel.hidden = true;
    this.onPause(false);
    then?.();
  }

  private button(text: string, run: () => void, cls = '') {
    const b = el('button', cls, text);
    b.addEventListener('click', run);
    return b;
  }

  moveFocus(dir: number) {
    const all = [...this.panel.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')].filter((b) => getComputedStyle(b).visibility !== 'hidden');
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + dir + all.length) % all.length]?.focus();
  }
  confirm() { if (document.activeElement instanceof HTMLButtonElement) document.activeElement.click(); }

  /** Where the progress is kept, and an earlier save that can be brought back. */
  saves?: { place(): 'account' | 'device' | 'nowhere'; earlier(): { chapter: Chapter['id']; coins: number } | undefined; restore(): void };

  /** `searching`: the account is being asked for a save. `silent`: it did not answer. */
  title(hasSave: boolean, start: (fresh: boolean) => void, state?: 'searching' | 'silent') {
    const u = this.t.ui;
    const nav = el('div', 'stack');
    const first = this.button(state === 'searching' ? u.searching : hasSave ? u.resume : u.play, () => { this.close(); start(!hasSave); }, 'primary');
    first.disabled = state === 'searching';
    first.dataset.focus = '';
    nav.append(first);
    if (hasSave && state !== 'searching') {
      const again = this.button(u.newGame, () => {
        if (again.dataset.sure) { this.close(); start(true); }
        else { again.dataset.sure = '1'; again.textContent = u.confirmNew; }
      });
      nav.append(again);
    }
    if (state !== 'searching') nav.append(this.button(u.settings, () => this.settings(() => this.title(hasSave, start, state))));
    if (desktop) nav.append(this.button(u.quit, () => desktop!.quit()));
    this.show('title', [...(canFill() ? [this.fillButton()] : []), el('h1', '', 'maddler'), el('p', 'sub', u.subtitle), nav, ...(state === 'silent' ? [el('p', 'note', u.silent)] : [])]);
  }

  /** Stands in the corner of the title. */
  private fillButton() {
    const b = this.button('', () => void toggleFill(), 'fill');
    this.markFill(b);
    return b;
  }
  private markFill(b: HTMLElement) {
    b.innerHTML = icon(filled() ? 'unfill' : 'fill');
    b.setAttribute('aria-label', filled() ? this.t.ui.unfill : this.t.ui.fill);
  }

  /** Sub-page with a heading, its content and the way back. */
  private page(cls: string, title: string, content: (Node | string)[], back: () => void, beside: Node[] = []) {
    const head = el('header'), b = this.button('', back, 'back');
    b.innerHTML = icon('left');
    b.setAttribute('aria-label', this.t.ui.goBack);
    head.append(b, el('h2', '', title), ...beside);
    this.show(`page ${cls}`, [head, ...content], undefined, back);
    if (!this.panel.contains(document.activeElement)) b.focus({ preventScroll: true });
  }

  settings(back: () => void) {
    const u = this.t.ui, list = el('div', 'options');
    const option = (key: string, name: string, value: string, run: () => void) => {
      const b = this.button('', () => {
        run();
        saveSettings();
        this.settings(back);
        this.panel.querySelector<HTMLElement>(`[data-key=${key}]`)?.focus({ preventScroll: true });
      });
      b.dataset.key = key;
      b.append(el('span', '', name), el('em', '', value));
      list.append(b);
    };
    option('sound', u.sound, settings.sound ? u.on : u.off, () => { settings.sound = !settings.sound; });
    option('music', u.music, settings.music ? u.on : u.off, () => { settings.music = !settings.music; applyMusicSetting(); });
    option('speech', u.speech, settings.speech ? u.on : u.off, () => { settings.speech = !settings.speech; if (!settings.speech) quiet(); });
    option('lang', u.language, settings.lang === 'de' ? 'Deutsch' : 'English', () => { settings.lang = settings.lang === 'de' ? 'en' : 'de'; this.translate(); });
    if (canFill()) option('fill', u.fill, filled() ? u.on : u.off, () => void toggleFill());
    const kept: HTMLElement[] = viaHome() ? [el('p', 'note', u.fillHome)] : [];
    if (this.saves) {
      const old = this.saves.earlier(), place = this.saves.place();
      if (old) {
        const b = this.button('', () => {
          if (b.dataset.sure) this.saves!.restore();
          else { b.dataset.sure = '1'; b.lastElementChild!.textContent = u.swapSure; }
        });
        b.append(el('span', '', u.earlier), el('em', '', `${this.t.chapters[old.chapter][0]}, ${u.coins}: ${old.coins}`));
        list.append(b);
      }
      kept.push(el('p', 'note', { account: u.inAccount, device: u.onDevice, nowhere: u.notSaved }[place]));
    }
    const keys = el('dl', 'keys');
    for (const line of u.keys.split(' · ')) { const [key, what] = line.split(': '); keys.append(el('dt', '', key), el('dd', '', what)); }
    this.page('settings', u.settings, [list, ...kept, keys], back);
  }

  /** Story text, one page at a time. */
  story(pages: string[], done?: () => void, voiced?: string, at = 0) {
    const [page, ...rest] = pages, line = voiced && this.t.spoken[`${voiced}${at}`];
    const next = this.button(rest.length ? this.t.ui.next : this.t.ui.close, () => { quiet(); if (rest.length) this.story(rest, done, voiced, at + 1); else this.close(); }, 'primary');
    if (line) void say(`${voiced}${at}`);
    next.dataset.focus = '';
    this.show('story', [el('p', '', page), next], voiced ? () => { quiet(); done?.(); } : done); // also when it is closed with a key
  }

  /** What the three forms can do and where Nim starts again: once at the beginning with a button, later as a page of the menu. */
  guide(abilities: readonly string[], leave: { button: string; done?: () => void } | { back: () => void }) {
    settings.guideSeen = true;
    saveSettings();
    const g = this.t.guide, list = el('div', 'three');
    for (const f of FORMS) {
      const item = el('div', `form ${f}`);
      item.append(formPicture(f), el('strong', '', this.t.forms[f]), el('span', '', g.forms[f]));
      const known = [...(f === 'ice' ? ['stomp' as const] : []), BURST[f]].filter((a) => abilities.includes(a));
      for (const a of known) item.append(el('span', 'skill', `${this.t.abilities[a][0]}: ${g.skills[a]}`));
      list.append(item);
    }
    if ('back' in leave) return this.page('guide', g.title, [list], leave.back);
    const b = this.button(leave.button, () => this.close(), 'primary');
    b.dataset.focus = '';
    this.show('page guide', [el('h2', '', g.title), list, b], leave.done);
  }

  /** The lost little drops, one row for each chapter. */
  private nimlings(p: Progress) {
    const u = this.t.ui, list = el('div', 'flock'), world = this.act!.world, { have, all } = nimlings(p, world);
    for (const c of CHAPTERS) {
      const n = tally(p, world, c).nimlings, row = el('p', 'row'), drops = el('span');
      for (let i = 0; i < n.all; i++) drops.append(nimlingPicture(i < n.have));
      drops.setAttribute('role', 'img');
      drops.setAttribute('aria-label', `${n.have} ${u.of} ${n.all}`);
      row.append(el('span', '', this.t.chapters[c.id][0]), drops);
      list.append(row);
    }
    this.page('nimlings', `${u.nimlings} ${have}/${all}`, [el('p', 'about', have === all ? u.nimlingsAll : u.nimlingsAbout), list], () => this.menu(p, this.act!));
  }

  reward(label: string, name: string, effect: string, picture?: Picture, then?: () => void) {
    sfx.reward();
    const b = this.button(this.t.ui.close, () => this.close(), 'primary');
    b.dataset.focus = '';
    this.show('story reward', picture ? [el('p', 'label', label), this.card(picture, name, effect), b] : [el('p', 'label', label), el('h2', '', name), el('p', '', effect), b], then);
  }

  /** A painted card. Becomes a button as soon as something happens on a tap. */
  private card(picture: Picture, name: string, text: string, run?: () => void) {
    const c = el(run ? 'button' : 'div', 'card');
    c.append(cardPicture(picture), el('strong', '', name), el('span', '', text));
    if (run) c.addEventListener('click', run);
    return c;
  }

  private act?: MenuActions;
  /** The pause menu: a short list, everything else is a page of its own. */
  menu(p: Progress, act: MenuActions) {
    this.act = act;
    const u = this.t.ui, list = el('nav', 'list'), here = () => this.menu(p, act);
    const go = (text: string, run: () => void) => { const b = this.button(text, run); list.append(b); return b; };
    go(u.back, () => this.close()).dataset.focus = '';
    go(u.map, () => this.map(p));
    go(u.cards, () => this.cards(p));
    go(u.skins, () => this.skins(p));
    go(u.chapters, () => this.chapters(p));
    const n = nimlings(p, act.world);
    go(`${u.nimlings} ${n.have}/${n.all}`, () => this.nimlings(p));
    go(u.guide, () => act.guide(here));
    go(u.toWell, () => { this.close(); act.well(); });
    go(u.settings, () => this.settings(here));
    if (desktop) go(u.quit, () => desktop!.quit());
    this.show('pause', [list]);
  }

  get mapOpen() { return this.open && this.panel.classList.contains('map'); }

  /** The rooms Nim has been to, one chapter at a time. Switches, abilities and goals are not on it: finding them is the game. */
  map(p: Progress, act = this.act!, back: () => void = () => this.menu(p, act), chosen = currentChapter(p)) {
    this.act = act;
    const u = this.t.ui, nim = act.nim(), known = CHAPTERS.map((_, i) => i).filter((i) => CHAPTERS[i].rooms.some((r) => p.seen.includes(r)));
    const c = CHAPTERS[chosen], m = chart(act.world, c, p), land = el('div', 'land'), frame = el('div', 'frame'), name = el('strong');
    const put = (e: HTMLElement, x: number, y: number) => { e.style.left = `${((x - m.x) / m.w) * 100}%`; e.style.top = `${((y - m.y) / m.h) * 100}%`; land.append(e); return e; };
    land.style.setProperty('--ratio', String(m.w / m.h));
    land.style.setProperty('--wide', `${m.w}px`);
    land.append(chartPicture(m, nim.room, p.done));
    const rooms = m.rooms.map((r) => {
      const b = put(el('button', 'room'), r.wx, r.wy), says = this.t.rooms[r.id];
      b.style.width = `${(r.w / m.w) * 100}%`;
      b.style.height = `${(r.h / m.h) * 100}%`;
      b.setAttribute('aria-label', says);
      b.addEventListener('click', () => (b.getAttribute('aria-pressed') === 'true' ? zoom(b) : choose(b, says)));
      return { b, says, here: r.id === nim.room };
    });
    const choose = (b: HTMLElement, says: string) => { for (const r of rooms) r.b.setAttribute('aria-pressed', String(r.b === b)); name.textContent = says; };
    for (const w of m.ways) put(el('i', `way ${w.dir}`), w.x, w.y);
    let shop = false;
    for (const r of m.rooms) for (const o of r.objects) if (o.type === 'shop') { shop = true; put(el('i', 'pin trader'), r.wx + o.x + o.w / 2, r.wy + o.y + o.h / 2); }
    const at = rooms.find((r) => r.here), first = at ?? rooms[0];
    if (at) put(el('i', 'pin nim'), nim.x, nim.y);
    choose(first.b, first.says);
    first.b.dataset.focus = '';
    frame.append(land);
    // closer or the whole map again, with the chosen room in the middle
    const lens = this.button('', () => zoom(land.querySelector<HTMLElement>('[aria-pressed=true]')!), 'lens');
    const zoom = (to: HTMLElement) => {
      const near = frame.classList.toggle('near');
      lens.innerHTML = icon(near ? 'minus' : 'plus');
      lens.setAttribute('aria-label', near ? u.farther : u.closer);
      if (near) frame.scrollTo(to.offsetLeft + land.offsetLeft + (to.offsetWidth - frame.clientWidth) / 2, to.offsetTop + land.offsetTop + (to.offsetHeight - frame.clientHeight) / 2);
    };
    lens.innerHTML = icon('plus');
    lens.setAttribute('aria-label', u.closer);
    // fingers can push the map anyway, the mouse gets it here
    frame.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && e.buttons & 1) frame.scrollBy(-e.movementX, -e.movementY); });
    const legend = el('p', 'legend'), key = (cls: string, text: string) => { const s = el('span'); s.append(el('i', cls), text); legend.append(s); };
    legend.append(name);
    if (at) key('pin nim', 'Nim');
    if (shop) key('pin trader', u.shop);
    if (m.ways.length) key('way right', u.unknown);
    const turn = el('div', 'turn'), step = (by: number, picture: 'left' | 'right') => {
      const to = known[known.indexOf(chosen) + by], b = this.button('', () => this.map(p, act, back, to));
      b.innerHTML = icon(picture);
      (b as HTMLButtonElement).disabled = to === undefined;
      if (to !== undefined) b.setAttribute('aria-label', this.t.chapters[CHAPTERS[to].id][0]);
      return b;
    };
    turn.append(lens, ...(known.length > 1 ? [step(-1, 'left')] : []), el('span', '', this.t.chapters[c.id][0]), ...(known.length > 1 ? [step(1, 'right')] : []));
    this.page('map', u.map, [frame, legend], back, [turn]);
  }

  /** Cards that can be put on and off. A tap only changes the cards that are touched by it, everything else stays where it is. */
  private deck<Id extends string>(ids: Id[], picture: (id: Id) => Picture, words: (id: Id) => [string, string], worn: (id: Id) => boolean, tap: (id: Id) => void) {
    const list = el('div', 'cards'), all = ids.map((id) => {
      const c = this.card(picture(id), ...words(id), () => { tap(id); mark(); });
      c.dataset.card = id;
      list.append(c);
      return c;
    });
    const mark = () => all.forEach((c, i) => {
      const on = worn(ids[i]);
      c.classList.toggle('on', on);
      c.classList.toggle('off', !on);
      c.setAttribute('aria-pressed', String(on));
    });
    mark();
    return list;
  }

  /** The cards that are still out there, as a small stack of backs. */
  private hidden(n: number) {
    if (!n) return [];
    const rest = el('div', 'rest');
    for (let i = 0; i < n; i++) rest.append(cardPicture('back'));
    rest.append(el('p', 'note', `${this.t.ui.hidden}: ${n}`));
    return [rest];
  }

  private cards(p: Progress) {
    const u = this.t.ui, sockets = el('p', 'sockets'), say = el('p', 'say');
    const count = (note = p.cards.length ? u.pick : u.noCards, full = false) => {
      const n = slots(p);
      sockets.replaceChildren(...Array.from({ length: n }, (_, i) => el('i', i < p.equipped.length ? 'full' : '')), `${p.equipped.length} ${u.of} ${n} ${u.slots}`);
      say.textContent = note;
      say.classList.toggle('full', full);
    };
    count();
    // worn cards lie in front when the page opens and keep their place while it is open
    const order = [...p.equipped, ...p.cards.filter((c) => !p.equipped.includes(c))];
    const list = this.deck(order, (id) => id, (id) => this.t.cards[id], (id) => p.equipped.includes(id), (id) => {
      if (!toggleCard(p, id)) { sfx.denied(); return count(u.full, true); }
      sfx.coin();
      this.act!.changed();
      count();
    });
    this.page('deck', u.cards, [...(order.length ? [list] : []), ...this.hidden(Object.keys(CARDS).length - p.cards.length)], () => this.menu(p, this.act!), [say, sockets]);
  }

  /** What Nim wears. Exactly one look at a time. */
  private skins(p: Progress) {
    const u = this.t.ui, own: SkinId[] = ['dew', ...p.skins];
    const list = this.deck(own, (id) => `skin ${id}`, (id) => this.t.skins[id], (id) => p.skin === id, (id) => {
      p.skin = id;
      sfx.coin();
      this.act!.dressed();
    });
    this.page('deck', u.skins, [list, ...this.hidden(Object.keys(SKINS).length - own.length)], () => this.menu(p, this.act!), [el('p', 'say', u.pickSkin)]);
  }

  /**
   * Maddler's ring: one station per chapter, every finished one closes a part of the circle.
   * The words of all chapters lie on top of each other and only the chosen ones show. So the page is always as big as the longest needs and nothing moves.
   */
  chapters(p: Progress, chosen = currentChapter(p), act = this.act!, back: () => void = () => this.menu(p, act)) {
    this.act = act;
    const u = this.t.ui, states = CHAPTERS.map((_, i) => chapterState(p, i));
    const ring = el('div', 'ring'), infos = el('div', 'infos'), places: HTMLElement[] = [];
    const choose = (n: number) => {
      places.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
      [...infos.children].forEach((e, i) => e.classList.toggle('on', i === n));
    };
    ring.append(ringPicture(states.map((s) => s === 'finished')));
    CHAPTERS.forEach((c, i) => {
      const a = (i / CHAPTERS.length) * Math.PI * 2 - Math.PI / 2, b = el('button', `place ${states[i]}`);
      b.style.left = `${50 + Math.cos(a) * 37.6}%`;
      b.style.top = `${50 + Math.sin(a) * 37.6}%`;
      b.append(chapterPicture(c));
      b.setAttribute('aria-label', `${u.chapter} ${i + 1}: ${this.t.chapters[c.id][0]}`);
      b.addEventListener('click', () => choose(i));
      if (i === chosen) b.dataset.focus = '';
      ring.append(b);
      places.push(b);
      infos.append(this.chapter(p, i, act));
    });
    choose(chosen);
    const both = el('div', 'atlas');
    both.append(ring, infos);
    this.page('chapters', u.chapters, [both], back);
  }

  /** What there is to say about one chapter. */
  private chapter(p: Progress, chosen: number, act: MenuActions) {
    const u = this.t.ui, here = currentChapter(p), c = CHAPTERS[chosen], state = chapterState(p, chosen), [name, about] = this.t.chapters[c.id], info = el('div', 'info');
    const status = state === 'finished' ? u.finished : state === 'locked' ? u.locked : state === 'soon' ? u.soon : chosen === here ? u.here : '';
    info.append(el('p', 'number', `${u.chapter} ${chosen + 1}`), el('h3', '', name), el('p', 'about', about));
    if (c.rooms.length) {
      const { coins, chests } = tally(p, act.world, c);
      info.append(el('p', 'found', `${u.coins} ${coins.have}/${coins.all}   ${u.chests} ${chests.have}/${chests.all}`));
    }
    if (status) info.append(el('p', `status ${state}`, status));
    if (c.rooms.length && state !== 'locked') {
      const row = el('div', 'row');
      row.append(this.button(chosen === here ? u.back : u.enter, () => { this.close(); if (chosen !== here) act.enter(c, false); }, 'primary'));
      if (state === 'finished') row.append(this.button(u.replay, () => { this.close(); act.enter(c, true); }));
      info.append(row);
      if (state === 'finished') info.append(el('p', 'note', u.replayNote));
    }
    return info;
  }

  shop(p: Progress, changed: () => void) {
    const u = this.t.ui, list = el('div', 'cards');
    // what is sold makes room, what cannot be paid yet stays visible as something to save for
    const wares = SHOP.filter((i) => priceOf(p, i) !== undefined).sort((a, b) => priceOf(p, a)! - priceOf(p, b)!);
    for (const item of wares) {
      const price = priceOf(p, item)!, look: [Picture, [string, string]] = item.kind === 'card' ? [item.card, this.t.cards[item.card]] : item.kind === 'skin' ? [`skin ${item.skin}`, this.t.skins[item.skin]] : ['slot', this.t.slot];
      const b = this.card(look[0], ...look[1], () => {
        if (buy(p, item)) { sfx.coin(); changed(); this.shop(p, changed); } else sfx.denied();
      }) as HTMLButtonElement;
      b.disabled = p.coins < price;
      b.append(el('em', 'price', String(price)));
      list.append(b);
    }
    const note = moreToCome(p, SHOP) ? u.moreLater : wares.length ? '' : u.allSold;
    const at = this.panel.classList.contains('shop') ? this.panel.scrollTop : 0;
    this.page('deck shop', u.shop, [...(wares.length ? [list] : []), ...(note ? [el('p', 'note', note)] : [])], () => this.close(), [el('p', 'sockets price', String(p.coins))]);
    this.panel.scrollTop = at;
  }
}

/** What the menus can do to the running game. */
export interface MenuActions {
  world: World;
  /** Where Nim is in the world. */
  nim: () => { room: string; x: number; y: number };
  well: () => void;
  changed: () => void;
  /** Nim wears something else. */
  dressed: () => void;
  guide: (back: () => void) => void;
  enter: (c: Chapter, again: boolean) => void;
}
