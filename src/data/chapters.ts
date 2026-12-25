/** The five chapters of the story. `rooms` is empty for chapters that are not built yet. */
export interface Chapter {
  id: 'ring' | 'sea' | 'glacier' | 'clouds' | 'question';
  /** Colour theme of its picture, see game/paint.ts. */
  theme: string;
  rooms: string[];
  /** Entry in `Progress.done` that marks the chapter as finished. */
  goal: string;
}

export const CHAPTERS: Chapter[] = [
  { id: 'ring', theme: 'spring', rooms: ['quelle', 'frost', 'nebel', 'markt', 'schmiede', 'kaelte', 'tiefe', 'tor'], goal: 'tor:boss' },
  { id: 'sea', theme: 'deep', rooms: [], goal: '' },
  { id: 'glacier', theme: 'frost', rooms: [], goal: '' },
  { id: 'clouds', theme: 'mist', rooms: [], goal: '' },
  { id: 'question', theme: 'ember', rooms: [], goal: '' },
];
