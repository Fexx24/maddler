import { World } from '../core/room';
import worldJson from './maddler.world?raw';

const raw = import.meta.glob<string>('./*.tmj', { query: '?raw', import: 'default', eager: true });
const files = Object.fromEntries(Object.entries(raw).map(([path, text]) => [path.slice(2), text]));

export const loadWorld = () => World.parse(worldJson, files);
