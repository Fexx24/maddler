import { TEXT, type Lang } from './text';

/**
 * Everything Maddler says aloud, by the name of its recording: public/voice/<language>/<name>.mp3
 * tools/voice.py records whatever is new or has changed.
 */
export function lines(lang: Lang): Record<string, string> {
  const t = TEXT[lang], d = t.duel, out: Record<string, string> = { ...t.voices, ...t.spoken, wrong: t.wrong, heat: d.heat, wind: d.wind, flood: d.flood, hunt: d.hunt, storm: d.storm, storm2: d.storm2, lost: d.lost };
  t.riddles.forEach((text, i) => { out[`riddle${i}`] = text; });
  d.ask.forEach((text, i) => { out[`ask${i}`] = text; });
  d.answer.forEach((text, i) => { out[`answer${i}`] = text; });
  return out;
}
