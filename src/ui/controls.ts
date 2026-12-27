import { toggleFill } from './fullscreen';
import type { Form, Input } from '../core/sim';

export type Command = 'interact' | 'menu' | 'well' | 'confirm' | 'up' | 'downNav' | 'map';

const FORMS: Form[] = ['water', 'ice', 'steam'];
const HELD: Record<string, 'left' | 'right' | 'jump' | 'down'> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
};
const FORM_KEYS: Record<string, Form> = {
  Digit1: 'water', Digit2: 'ice', Digit3: 'steam', Numpad1: 'water', Numpad2: 'ice', Numpad3: 'steam',
  KeyJ: 'water', KeyK: 'ice', KeyL: 'steam',
};

/** Merges keyboard, touch and gamepad into one Input. */
export class Controls {
  private keys = new Set<string>();
  /** Touch buttons: pointerId -> name of the held control. */
  private pointers = new Map<number, string>();
  private form?: Form;
  private pad: boolean[] = [];
  private padHeld = { left: false, right: false, jump: false, down: false };
  onCommand: (c: Command) => void = () => {};
  /** While a dialog is open, keys belong to the dialog. */
  enabled = false;

  constructor(touchRoot: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return void toggleFill();
      if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return this.onCommand('map');
      if (e.code === 'Escape' && !e.repeat) return this.onCommand('menu');
      if (!this.enabled) {
        const dir = { ArrowUp: 'up', ArrowLeft: 'up', ArrowDown: 'downNav', ArrowRight: 'downNav' }[e.code] as Command | undefined;
        if (dir) { e.preventDefault(); this.onCommand(dir); }
        return;
      }
      if (HELD[e.code] || e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;
      if (HELD[e.code]) this.keys.add(e.code);
      if (FORM_KEYS[e.code]) this.form = FORM_KEYS[e.code];
      if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); this.onCommand('interact'); }
      if (e.code === 'KeyR') this.onCommand('well');
      if (e.code === 'Tab') this.onCommand('menu');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());

    const update = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-hold]');
      if (el) this.pointers.set(e.pointerId, el.dataset.hold!);
      // Keep the last button while the thumb slips slightly off it.
      this.paint(touchRoot);
    };
    touchRoot.addEventListener('pointerdown', (e) => {
      const target = e.target as HTMLElement;
      const form = target.closest<HTMLElement>('[data-form]')?.dataset.form as Form | undefined;
      const cmd = target.closest<HTMLElement>('[data-cmd]')?.dataset.cmd as Command | undefined;
      if (!form && !cmd && !target.closest('[data-hold]')) return;
      e.preventDefault();
      if (form) this.form = form;
      else if (cmd) this.onCommand(cmd);
      else {
        touchRoot.setPointerCapture(e.pointerId);
        update(e);
      }
    });
    touchRoot.addEventListener('pointermove', (e) => { if (this.pointers.has(e.pointerId)) update(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      touchRoot.addEventListener(type, (e) => { this.pointers.delete(e.pointerId); this.paint(touchRoot); });
    touchRoot.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private paint(root: HTMLElement) {
    const held = new Set(this.pointers.values());
    root.querySelectorAll<HTMLElement>('[data-hold]').forEach((b) => b.classList.toggle('held', held.has(b.dataset.hold!)));
  }

  release() {
    this.keys.clear();
    this.pointers.clear();
    this.form = undefined;
  }

  /** Call once per frame, also while a dialog is open. */
  pollGamepad() {
    const g = navigator.getGamepads?.().find((p) => p?.connected);
    if (!g) { // pulled out while a button was held: let go of it
      if (this.pad.length) { this.pad = []; this.padHeld = { left: false, right: false, jump: false, down: false }; }
      return;
    }
    const now = g.buttons.map((b) => b.pressed), x = g.axes[0] ?? 0, y = g.axes[1] ?? 0;
    const pressed = (i: number) => now[i] && !this.pad[i];
    this.padHeld = { left: x < -0.35 || now[14], right: x > 0.35 || now[15], down: y > 0.6 || now[13], jump: now[0] };
    if (this.enabled) {
      if (pressed(2)) this.form = 'water';
      if (pressed(1)) this.form = 'ice';
      if (pressed(3)) this.form = 'steam';
      if (pressed(5) || pressed(12)) this.onCommand('interact');
      if (pressed(8)) this.onCommand('well');
      if (pressed(0)) this.onCommand('confirm'); // also jumps; only used to skip Maddler
    } else {
      if (pressed(0)) this.onCommand('confirm');
      if (pressed(12) || pressed(14)) this.onCommand('up');
      if (pressed(13) || pressed(15)) this.onCommand('downNav');
      if (pressed(1)) this.onCommand('menu');
    }
    if (pressed(9)) this.onCommand('menu');
    this.pad = now;
  }

  /** Forgets a form chosen while nothing could be done. Held buttons stay held. */
  drop() { this.form = undefined; }

  read(): Input {
    const on = (name: 'left' | 'right' | 'jump' | 'down') =>
      this.padHeld[name] || [...this.keys].some((k) => HELD[k] === name) || [...this.pointers.values()].includes(name);
    const form = this.form;
    this.form = undefined;
    return { x: (on('right') ? 1 : 0) - (on('left') ? 1 : 0), jump: on('jump'), down: on('down'), form };
  }
}

export { FORMS };
