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
  { id: 'sea', theme: 'sea', rooms: ['strand', 'mole', 'hafen', 'wrack', 'zisterne', 'strahl', 'garten', 'pumpwerk', 'leuchtturm', 'riff', 'grotte', 'erinnerung'], goal: 'sea:end' },
  { id: 'glacier', theme: 'glacier', rooms: ['moraene', 'see', 'stollen', 'kluft', 'rutsche', 'gipfel', 'spiegel', 'kammer', 'tiefeis', 'schmelze', 'lichtspiel', 'herz'], goal: 'glacier:end' },
  { id: 'clouds', theme: 'sky', rooms: ['aufstieg', 'warte', 'windkanal', 'rohre', 'nest', 'insel', 'gewitter', 'amboss', 'lichtweg', 'auge', 'wort'], goal: 'clouds:end' },
  { id: 'question', theme: 'question', rooms: ['tiefgang', 'stufen', 'kreuzweg', 'becken', 'esse', 'firn', 'frage'], goal: 'question:end' },
];
