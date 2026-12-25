import { deserialize, serialize, type Progress } from '../core/progress';
import type { Lang } from '../data/text';

const SAVE = 'maddler.save', SETTINGS = 'maddler.settings';

/** Storage can be blocked (private mode, embedded page). The game then simply runs without saving. */
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* see above */ } };

export const loadSave = () => deserialize(read(SAVE));
export const save = (p: Progress) => write(SAVE, serialize(p));

export interface Settings { lang: Lang; sound: boolean; music: boolean; speech: boolean; guideSeen: boolean }

export const settings: Settings = (() => {
  const fallback: Settings = { lang: navigator.language.startsWith('de') ? 'de' : 'en', sound: true, music: true, speech: true, guideSeen: false };
  try {
    const s = JSON.parse(read(SETTINGS) ?? '{}');
    return { lang: s.lang === 'de' || s.lang === 'en' ? s.lang : fallback.lang, sound: s.sound !== false, music: s.music !== false, speech: s.speech !== false, guideSeen: s.guideSeen === true };
  } catch { return fallback; }
})();
export const saveSettings = () => write(SETTINGS, JSON.stringify(settings));
