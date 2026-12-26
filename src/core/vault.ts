import { deserialize, serialize, type Progress } from './progress';

/** Two saves are kept: the one that is played, and an earlier one that was replaced, in case that was a mistake. */
export type Slot = 'save' | 'before';
/** The device. `write` tells whether it really worked. */
export interface Shelf { read(slot: Slot): string | null; write(slot: Slot, raw: string): boolean; works(): boolean }
/** A store that belongs to the player's account. `read` fails unless the store has really answered. */
export interface Account { read(slot: Slot): Promise<string | undefined>; write(slot: Slot, raw: string): Promise<void> }

const PAUSE = 4000;
const timeOf = (raw?: string | null) => { try { return Number(JSON.parse(raw ?? '{}').at) || 0; } catch { return 0; } };
/** How far a save has come. Only used to decide which of two is worth more. */
const weight = (p?: Progress) => (p ? p.finished.length * 1000 + p.done.size : -1);

/**
 * Keeps the progress on the device and in the account. A page can be open twice, and a device can lose what it has
 * stored: the newer save always counts, and none is overwritten without a look at what it replaces.
 */
export class Vault {
  /** Time of the save this page has loaded or written last. */
  private at = 0;
  /** What it said, to write only changes. */
  private said = '';
  private account?: Account;
  private connected = false;
  /** Time of the last save the account has taken from this page. */
  private taken = -1;
  private waiting = new Map<Slot, string>();
  private busy = false;
  private hurry = false;
  private timer?: ReturnType<typeof setTimeout>;
  private onShelf: boolean;

  constructor(private shelf: Shelf, private now = () => Date.now()) { this.onShelf = shelf.works(); }

  /** Where the progress is safe right now. */
  get place(): 'account' | 'device' | 'nowhere' { return this.connected ? 'account' : this.onShelf ? 'device' : 'nowhere'; }

  load(): Progress | undefined {
    const raw = this.shelf.read('save'), p = deserialize(raw);
    // Something that cannot be read is not lost: a later version may understand it.
    if (raw && !p && !this.shelf.read('before')) this.shelf.write('before', raw);
    if (p) this.took(p, timeOf(raw));
    return p;
  }

  /** `idle`: nobody plays here at the moment. Then a page left open somewhere must not replace what was played elsewhere. */
  save(p: Progress, idle = false) {
    const text = serialize(p);
    if (text === this.said) { if (idle && this.waiting.size) void this.flush(); return; }
    const there = this.shelf.read('save');
    if (timeOf(there) > this.at) {
      if (idle) return;
      this.setAside(deserialize(there));
    }
    this.at = Math.max(this.now(), this.at + 1);
    this.said = text;
    const raw = JSON.stringify({ ...JSON.parse(text), at: this.at });
    this.onShelf = this.shelf.write('save', raw);
    this.send('save', raw, idle);
  }

  /** Keeps a save that is about to be replaced, unless the one kept so far is worth more. */
  setAside(p?: Progress, always = false) {
    if (!p || (!always && (weight(p) <= 0 || weight(p) < weight(this.earlier())))) return;
    const raw = JSON.stringify({ ...JSON.parse(serialize(p)), at: this.now() });
    this.before = raw;
    this.shelf.write('before', raw);
    this.send('before', raw);
  }
  private before?: string;
  earlier() { return deserialize(this.before ?? this.shelf.read('before')); }

  /** Whether this page has loaded or written anything yet. */
  get current() { return !!this.said; }

  /** A newer save from another page on this device, if there is one. */
  newer(): Progress | undefined {
    const raw = this.shelf.read('save');
    return timeOf(raw) > this.at ? this.took(deserialize(raw), timeOf(raw)) : undefined;
  }

  /**
   * Compares with the account. Returns the progress to go on with if it is not the one this page has.
   * `playing`: the player has already begun, so what is found is only set aside. The same goes for an older save that had come further.
   */
  async connect(account: Account, playing: () => boolean): Promise<{ take?: Progress; found?: boolean }> {
    this.account = account;
    const [raw, before] = await Promise.all([account.read('save'), account.read('before')]);
    this.connected = true;
    const theirs = deserialize(raw ?? null), old = deserialize(before ?? null);
    if (old && weight(old) > weight(this.earlier())) { this.before = before; this.shelf.write('before', before!); }
    else if (weight(this.earlier()) > weight(old)) this.send('before', this.before ?? this.shelf.read('before')!);
    const mine = this.said ? deserialize(this.said) : undefined;
    // Newer, or further than what is played here although this page has never seen it.
    const newer = !mine || timeOf(raw) > this.at;
    if (theirs && serialize(theirs) !== this.said && (newer || (timeOf(raw) !== this.taken && weight(theirs) > weight(mine)))) {
      if (!newer || playing()) { this.setAside(theirs); this.resend(); return { found: true }; }
      this.setAside(mine);
      this.took(theirs, timeOf(raw));
      this.taken = this.at;
      this.onShelf = this.shelf.write('save', raw!);
      return { take: theirs };
    }
    this.taken = timeOf(raw);
    if (mine && (!theirs || this.at > timeOf(raw) || !timeOf(raw))) this.resend();
    return {};
  }
  private resend() { if (this.said) this.send('save', JSON.stringify({ ...JSON.parse(this.said), at: this.at }), true); }

  private took(p: Progress | undefined, at: number) {
    if (p) { this.at = at; this.said = serialize(p); }
    return p;
  }

  /** Writes to the account, one at a time and not for every coin. */
  private send(slot: Slot, raw: string, soon = false) {
    this.waiting.set(slot, raw);
    if (soon) { clearTimeout(this.timer); this.timer = undefined; void this.flush(); } else this.timer ??= setTimeout(() => { this.timer = undefined; void this.flush(); }, PAUSE);
  }
  private async flush() {
    if (this.busy) { this.hurry = true; return; } // the page may be about to close: right after the write that is under way
    if (!this.connected || !this.account) return;
    this.busy = true;
    try {
      for (const [slot, raw] of this.waiting) {
        await this.account.write(slot, raw);
        if (slot === 'save') this.taken = timeOf(raw);
        if (this.waiting.get(slot) === raw) this.waiting.delete(slot);
      }
    } catch {
      this.connected = false; // the page asks again before it writes the next time
    } finally {
      this.busy = false;
      const now = this.hurry;
      this.hurry = false;
      if (now && this.connected && this.waiting.size) void this.flush();
      else if (this.connected && this.waiting.size) this.timer ??= setTimeout(() => { this.timer = undefined; void this.flush(); }, PAUSE);
    }
  }
}
