// Everything Maddler says, for tools/voice.py: node tools/play.mjs lines
import { lines } from '../src/data/lines';

export const main = () => console.log(JSON.stringify({ de: lines('de'), en: lines('en') }));
