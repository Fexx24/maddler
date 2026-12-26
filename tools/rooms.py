"""Builds the rooms of chapters 2 to 5 as Tiled maps. Usage: python3 tools/rooms.py [--show room ...]

Every chapter has its own file next to this one. All coordinates are tiles, (0, 0) is the top left of a room.
Rooms edited by hand in Tiled would be overwritten: change them here, or remove them from here first.
"""
import importlib, json, re, sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'src' / 'rooms'
S = 32
TILES = {'#': 1, '=': 2, '^': 3, 'B': 4, 'X': 5, '~': 6, '%': 7, '-': 8, '|': 9, '?': 10}
NAMES = ['solid', 'grate', 'thorn', 'brittle', 'cracked', 'pool', 'rubble', 'cloud', 'vent', 'veil']


class Room:
    all = {}

    def __init__(self, name, wx, wy, cols, rows, theme):
        self.name, self.wx, self.wy, self.cols, self.rows, self.theme = name, wx, wy, cols, rows, theme
        self.t = [['#'] * cols for _ in range(rows)]
        self.objs = []
        assert name not in Room.all, name
        Room.all[name] = self

    # --- tiles
    def fill(self, ch, x, y, w=1, h=1):
        for r in range(y, y + h):
            for c in range(x, x + w):
                assert 0 <= c < self.cols and 0 <= r < self.rows, (self.name, 'outside', c, r)
                self.t[r][c] = ch
        return self
    def air(self, *a): return self.fill('.', *a)
    def rock(self, *a): return self.fill('#', *a)
    def grate(self, *a): return self.fill('=', *a)
    def thorn(self, *a): return self.fill('^', *a)
    def brittle(self, *a): return self.fill('B', *a)
    def cracked(self, *a): return self.fill('X', *a)
    def pool(self, *a): return self.fill('~', *a)
    def rubble(self, *a): return self.fill('%', *a)
    def cloud(self, *a): return self.fill('-', *a)
    def vent(self, *a): return self.fill('|', *a)
    def veil(self, *a): return self.fill('?', *a)

    # --- objects
    def obj(self, type, x, y, w=1, h=1, name='', /, **p):
        self.objs.append(dict(type=type, name=name, x=x * S, y=y * S, width=w * S, height=h * S, p={k: v for k, v in p.items() if v is not None}))
        return self
    def start(self, x, y): return self.obj('start', x, y)
    def well(self, x, y): return self.obj('well', x, y)
    def coins(self, *at):
        for x, y in at: self.obj('coin', x + .25, y + .25, .5, .5)
        return self
    def chest(self, x, y, **p): return self.obj('chest', x, y, **p)
    def tablet(self, key, x, y): return self.obj('tablet', x, y - .5, 1, 1.5, key=key)
    def shop(self, x, y): return self.obj('shop', x - .5, y - 1, 2, 2)
    def voice(self, key, x, y, w, h, **p): return self.obj('voice', x, y, w, h, key=key, **p)
    def ability(self, a, x, y): return self.obj('ability', x, y, ability=a)
    def fire(self, x, y, h=1): return self.obj('fire', x, y, 1, h)
    def door(self, needs, x, y, h=2, w=1): return self.obj('door', x, y, w, h, needs=needs)
    def plate(self, name, x, y, w=1, **p): return self.obj('plate', x, y + .75, w, .25, name, **p)
    def wheel(self, name, x, y, form='any', **p): return self.obj('wheel', x, y, 1, 1, name, form=form, **p)
    def latch(self, name, x, y, h=1): return self.obj('latch', x, y, 1, h, name)
    def nimling(self, x, y): return self.obj('nimling', x, y)
    def lever(self, flag, x, y, **p): return self.obj('lever', x, y, 1, 1, flag=flag, **p)
    def heat(self, x, y, w, h, **p): return self.obj('zone', x, y, w, h, kind='heat', **p)
    def cold(self, x, y, w, h, **p): return self.obj('zone', x, y, w, h, kind='cold', **p)
    def wind(self, x, y, w, h, wx, wy, **p): return self.obj('wind', x, y, w, h, x=wx, y=wy, **p)
    def current(self, x, y, w, h, wx, wy, **p): return self.obj('current', x, y, w, h, x=wx, y=wy, **p)
    def tide(self, x, y, w, h, low, high, full): return self.obj('tide', x, y, w, h, low=low, high=high, full=full)
    def lake(self, needs, x, y, w, h): return self.obj('lake', x, y, w, h, needs=needs)
    def crate(self, x, y, **p): return self.obj('crate', x, y, **p)
    def stone(self, x, y, **p): return self.obj('stone', x, y, **p)
    def block(self, x, y, **p): return self.obj('block', x, y, **p)
    def mirror(self, turn, x, y, **p): return self.obj('mirror', x, y, turn=turn, **p)
    def sponge(self, x, y, w=1, tall=3, **p): return self.obj('sponge', x, y, w, 1, tall=tall, **p)
    def lift(self, needs, x, y, w, h, dx, dy, speed=60, **p): return self.obj('lift', x, y, w, h, needs=needs, dx=dx, dy=dy, speed=speed, **p)
    def sun(self, dir, x, y, **p): return self.obj('sun', x, y, dir=dir, **p)
    def glass(self, turn, x, y, **p): return self.obj('glass', x, y, turn=turn, **p)
    def lens(self, name, x, y, **p): return self.obj('lens', x, y, 1, 1, name, **p)
    def bolt(self, x, y, w, h, period, on=.6, offset=0, **p): return self.obj('bolt', x, y, w, h, period=period, on=on, offset=offset, **p)
    def drifter(self, x, y, dx, dy, period, offset=0, **p): return self.obj('drifter', x, y, 1, 1, dx=dx, dy=dy, period=period, offset=offset, **p)

    MARK = dict(start='s', well='W', coin='o', chest='c', tablet='t', shop='M', ability='A', fire='F', door='D', plate='_', wheel='w', lever='L', crate='K',
                stone='Q', block='I', mirror='/', sponge='S', lift='T', sun='*', glass='\\', lens='O', orb='@', drifter='z', nimling='N')

    def show(self):
        g = [row[:] for row in self.t]
        for o in self.objs:
            m = Room.MARK.get(o['type'])
            if not m: continue
            for r in range(int(o['y'] // S), int(-(-(o['y'] + o['height']) // S))):
                for c in range(int(o['x'] // S), int(-(-(o['x'] + o['width']) // S))):
                    if 0 <= r < self.rows and 0 <= c < self.cols: g[r][c] = m
        print(f'{self.name}  {self.cols}x{self.rows} at {self.wx},{self.wy}')
        print('    ' + ''.join(str(c // 10) if c % 10 == 0 else ' ' for c in range(self.cols)))
        print('    ' + ''.join(str(c % 10) for c in range(self.cols)))
        for i, row in enumerate(g): print(f'{i:3} ' + ''.join(row))

    # --- output
    def save(self):
        path = OUT / f'{self.name}.tmj'
        known = {}
        if path.exists():  # saves refer to object ids, so an object keeps its id as long as it stays where it is
            for o in json.loads(path.read_text())['layers'][1]['objects']: known.setdefault((o['type'], o['x'], o['y']), []).append(o['id'])
        top = max([0] + [i for v in known.values() for i in v])
        objects = []
        for o in self.objs:
            ids = known.get((o['type'], o['x'], o['y']))
            if ids: i = ids.pop(0)
            else: top += 1; i = top
            objects.append(dict(id=i, name=o['name'], type=o['type'], x=o['x'], y=o['y'], width=o['width'], height=o['height'], rotation=0, visible=True, properties=props(o['p'])))
        data = [TILES.get(c, 0) for row in self.t for c in row]
        m = dict(type='map', version='1.10', tiledversion='1.11.0', orientation='orthogonal', renderorder='right-down', infinite=False, compressionlevel=-1,
                 width=self.cols, height=self.rows, tilewidth=S, tileheight=S, nextlayerid=3, nextobjectid=top + 1, properties=props({'theme': self.theme}),
                 tilesets=[{'firstgid': 1, 'source': 'tiles.tsj'}],
                 layers=[dict(id=1, name='tiles', type='tilelayer', x=0, y=0, width=self.cols, height=self.rows, opacity=1, visible=True, data=data),
                         dict(id=2, name='objects', type='objectgroup', draworder='topdown', x=0, y=0, opacity=1, visible=True, objects=objects)])
        text = json.dumps(m)
        W = self.cols
        text = re.sub(r'"data": \[[\s\d,]*\]', lambda _: '"data": [\n' + ',\n'.join(','.join(map(str, data[i * W:(i + 1) * W])) for i in range(self.rows)) + '\n]', text)
        text = text.replace('{"id": ', '\n{"id": ')
        path.write_text(text + '\n')


def props(d):
    return [{'name': k, 'type': 'bool' if isinstance(v, bool) else 'string' if isinstance(v, str) else 'float' if isinstance(v, float) else 'int', 'value': v} for k, v in d.items()]


def world():
    path = OUT / 'maddler.world'
    keep = [m for m in json.loads(path.read_text())['maps'] if m['fileName'][:-4] in CHAPTER1]
    maps = keep + [dict(fileName=f'{r.name}.tmj', x=r.wx * S, y=r.wy * S, width=r.cols * S, height=r.rows * S) for r in Room.all.values()]
    path.write_text(json.dumps(dict(type='world', onlyShowAdjacentMaps=False, maps=maps), indent=1))


def seal():
    """Closes every opening that leads against the wall of the next room. Only the bottom may open into nothing."""
    def solid(wx, wy):
        for r in Room.all.values():
            if 0 <= wx - r.wx < r.cols and 0 <= wy - r.wy < r.rows: return r.t[wy - r.wy][wx - r.wx] == '#'
        return None  # no room
    for r in Room.all.values():
        for y in range(r.rows):
            for x, dx in ((0, -1), (r.cols - 1, 1)):
                if r.t[y][x] != '#' and solid(r.wx + x + dx, r.wy + y) in (True, None): r.t[y][x] = '#'
        for x in range(r.cols):
            if r.t[0][x] != '#' and solid(r.wx + x, r.wy - 1) in (True, None): r.t[0][x] = '#'
            if r.t[-1][x] != '#' and solid(r.wx + x, r.wy + r.rows) is True: r.t[-1][x] = '#'


CHAPTER1 = ['quelle', 'frost', 'nebel', 'markt', 'schmiede', 'kaelte', 'tiefe', 'tor']

if __name__ == '__main__':
    sys.modules['rooms'] = sys.modules['__main__']
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    for name in ['sea', 'glacier', 'clouds', 'question']:
        if (Path(__file__).resolve().parent / f'{name}.py').exists(): importlib.import_module(name)
    seal()
    for r in Room.all.values(): r.save()
    world()
    if '--show' in sys.argv:
        for n in sys.argv[sys.argv.index('--show') + 1:] or Room.all: Room.all[n].show()
