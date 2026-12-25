import { TILE } from './tuning';

/** Tile ids match src/rooms/tiles.png (first tile = 1, 0 = empty). */
export const T = { empty: 0, solid: 1, grate: 2, thorn: 3, brittle: 4, cracked: 5, pool: 6, rubble: 7, cloud: 8, vent: 9 } as const;

export interface RoomObject {
  id: number;
  type: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  props: Record<string, string | number | boolean>;
}

export interface Room {
  id: string;
  /** Position in the world, in px. */
  wx: number;
  wy: number;
  cols: number;
  rows: number;
  w: number;
  h: number;
  theme: string;
  tiles: number[];
  objects: RoomObject[];
}

interface TiledMap {
  width: number;
  height: number;
  properties?: { name: string; value: string | number | boolean }[];
  layers: {
    type: string;
    data?: number[];
    objects?: {
      id: number; type?: string; class?: string; name: string;
      x: number; y: number; width: number; height: number;
      properties?: { name: string; value: string | number | boolean }[];
    }[];
  }[];
}

const toProps = (list: { name: string; value: string | number | boolean }[] = []) =>
  Object.fromEntries(list.map((p) => [p.name, p.value]));

export function parseRoom(id: string, map: TiledMap, wx: number, wy: number): Room {
  const tiles = map.layers.find((l) => l.type === 'tilelayer')?.data;
  if (!tiles) throw new Error(`Room ${id}: no tile layer (save with CSV/uncompressed encoding)`);
  const objects = map.layers
    .filter((l) => l.type === 'objectgroup')
    .flatMap((l) => l.objects ?? [])
    .map((o) => ({
      id: o.id, type: o.type || o.class || '', name: o.name,
      x: o.x, y: o.y, w: o.width, h: o.height, props: toProps(o.properties),
    }));
  return {
    id, wx, wy, tiles, objects,
    cols: map.width, rows: map.height, w: map.width * TILE, h: map.height * TILE,
    theme: String(toProps(map.properties).theme ?? 'spring'),
  };
}

export class World {
  constructor(readonly rooms: Map<string, Room>) {}

  static parse(worldJson: string, files: Record<string, string>): World {
    const world = JSON.parse(worldJson) as { maps: { fileName: string; x: number; y: number }[] };
    const rooms = new Map<string, Room>();
    for (const m of world.maps) {
      const raw = files[m.fileName];
      if (!raw) throw new Error(`Missing room file ${m.fileName}`);
      const id = m.fileName.replace(/\.tmj$/, '');
      rooms.set(id, parseRoom(id, JSON.parse(raw) as TiledMap, m.x, m.y));
    }
    return new World(rooms);
  }

  get(id: string): Room {
    const r = this.rooms.get(id);
    if (!r) throw new Error(`Unknown room ${id}`);
    return r;
  }

  at(wx: number, wy: number): Room | undefined {
    for (const r of this.rooms.values())
      if (wx >= r.wx && wx < r.wx + r.w && wy >= r.wy && wy < r.wy + r.h) return r;
    return undefined;
  }
}
