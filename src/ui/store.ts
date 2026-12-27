import { Vault, type Account, type Shelf, type Slot } from '../core/vault';
import type { Lang } from '../data/text';
import { desktop } from './app';

const KEYS: Record<Slot, string> = { save: 'maddler.save', before: 'maddler.before' }, SETTINGS = 'maddler.settings';

/** Storage can be blocked (private mode, embedded page). The game then simply runs without saving. */
/** The app for computers keeps files instead, which Steam can carry to another computer. */
const read = (k: string) => { if (desktop) return desktop.read(k); try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { if (desktop) { desktop.write(k, v); return; } try { localStorage.setItem(k, v); } catch { /* see above */ } };

/** Written and read again: some embedded pages take everything and keep nothing. */
const shelf: Shelf = {
  read: (slot) => read(KEYS[slot]),
  write: (slot, raw) => { write(KEYS[slot], raw); return read(KEYS[slot]) === raw; },
  works: () => { write('maddler.probe', '1'); return read('maddler.probe') === '1'; },
};
export const vault = new Vault(shelf);

interface Doc { get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean } }>; set(data: Record<string, unknown>): Promise<void> }
interface Host { use(name: 'db'): Promise<{ doc(path: string): Doc } | null>; use(name: 'user'): Promise<{ id(): Promise<string | null> } | null> }
const host = (window as { claude?: Partial<Host> }).claude;
/** Whether the page is shown by Claude, where progress can be kept in the account of the player. */
export const hasAccount = typeof host?.use === 'function';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** On a bad connection the store may never answer at all. */
const within = <T>(ms: number, work: Promise<T>): Promise<T> => Promise.race([work, wait(ms).then(() => { throw new Error('no answer'); })]);
let account: Promise<Account | undefined> | undefined;
/** The part of the store that only this player can see. Undefined if there is none here. */
export const openAccount = () => (account ??= (async (): Promise<Account | undefined> => {
  if (!hasAccount) return undefined;
  const [db, user] = await Promise.all([(host as Host).use('db'), (host as Host).use('user')]), id = await user?.id();
  if (!db || !id) { account = undefined; return undefined; }
  const doc = (slot: Slot) => db.doc(`data/users/${id}/${slot}`);
  return {
    async read(slot) {
      for (let n = 0; ; n++) {
        const last = n === 3;
        try {
          const s = await within(15_000, doc(slot).get()), save = s.data()?.save;
          // "Nothing there" from a copy is no answer yet.
          if (s.exists && (last || !s.metadata.fromCache)) return typeof save === 'string' ? save : undefined;
          if (!s.exists && !s.metadata.fromCache) return undefined;
          if (last) throw new Error('no answer');
        } catch (err) { if (last) throw err; }
        await wait(400 * 2 ** n);
      }
    },
    write: (slot, raw) => within(20_000, doc(slot).set({ save: raw })),
  };
})().catch(() => { account = undefined; return undefined; }));

export interface Settings { lang: Lang; sound: boolean; music: boolean; speech: boolean; guideSeen: boolean }

export const settings: Settings = (() => {
  const fallback: Settings = { lang: navigator.language.startsWith('de') ? 'de' : 'en', sound: true, music: true, speech: true, guideSeen: false };
  try {
    const s = JSON.parse(read(SETTINGS) ?? '{}');
    return { lang: s.lang === 'de' || s.lang === 'en' ? s.lang : fallback.lang, sound: s.sound !== false, music: s.music !== false, speech: s.speech !== false, guideSeen: s.guideSeen === true };
  } catch { return fallback; }
})();
export const saveSettings = () => write(SETTINGS, JSON.stringify(settings));
