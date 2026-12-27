"""Chapter 2: The Standing Sea. Crates, tides, currents, sponges. Ability: jet."""
from rooms import Room

# The gate on the left needs all three seals of the chapter. Crate: get up without it, then send it down to the plate.
r = Room('strand', 0, 100, 36, 17, 'sea')
r.air(1, 3, 35, 12).rock(16, 12, 20, 5).air(0, 12, 4, 3).rock(0, 1, 4, 11).rock(28, 1, 8, 6)
r.door('sea:moon,sea:flow,sea:light', 3, 12, 3).start(8, 14).well(6, 14).tablet('gate2', 9, 14)
r.crate(20, 11).plate('a', 11, 14, hold=True).door('a', 25, 7, 5).latch('a', 26, 7, 5).rock(25, 1, 1, 6)
r.air(28, 12, 6, 3).thorn(28, 14, 6, 1).rock(34, 12, 2, 5)
r.coins((13, 8), (18, 9), (30, 10), (31, 10)).tablet('crate', 13, 14)
r.voice('sea1', 9, 12, 2, 3)
r.veil(34, 14).nimling(34, 14)

# The crate at hand is needed on the plate. The step onto the quay is another one, stuck under a shelf in the water.
r = Room('mole', 36, 100, 40, 20, 'sea')
r.air(0, 4, 40, 8).air(10, 12, 20, 1).pool(10, 13, 20, 6).rock(0, 12, 10, 8).rock(30, 10, 10, 10)
r.rock(12, 15, 7, 1).rock(12, 15, 1, 4).rock(37, 1, 3, 6).air(32, 0, 3, 4).tide(32, 0, 3, 10, 0, 10, 'sea:flow')
r.well(2, 11).crate(5, 11).plate('a', 8, 11, hold=True).door('a', 36, 7, 3).latch('a', 37, 7, 3).rock(36, 1, 1, 6)
r.crate(14, 16).wind(22, 4, 8, 9, 0, 260).coins((13, 17), (15, 17), (24, 17), (25, 17))
r.rock(18, 18, 1, 1)

# Hub. At low tide the crate fits under the dividing wall, at high tide it reaches the quay on the right. One needs both.
r = Room('hafen', 76, 100, 36, 26, 'sea')
r.voice('sea2', 2, 7, 1, 3)
r.air(0, 3, 36, 7).air(10, 10, 22, 14).rock(20, 1, 2, 19).rock(32, 9, 4, 17).rock(0, 1, 36, 2)
r.tide(10, 10, 22, 14, 3, 12, 'sea:tide').lever('sea:tide', 8, 7).well(1, 9).shop(5, 9)
for x, y, w in [(10, 19, 2), (14, 17, 2), (10, 15, 2), (14, 13, 2), (10, 11, 1)]: r.rock(x, y, w, 1)
r.crate(17, 23).wind(22, 3, 10, 9, 0, 260).wheel('quay', 34, 7).lift('quay', 30, 20, 2, 1, 0, -9, 90)
r.air(11, 24, 3, 2).pool(11, 25, 3, 1).door('sea:hatch', 11, 24, 1, 3)
r.coins((24, 22), (25, 22), (30, 14)).tablet('tide', 3, 9)
# Up to the lighthouse: too far for a jump without the jet, and the wind presses steam down.
r.rock(15, 8, 4, 1).rock(7, 6, 3, 1).pool(13, 0, 3, 4).wind(10, 3, 10, 7, 0, 260)
r.veil(32, 22, 3).nimling(34, 22)

# Two plates, one crate on each. The upper one can only be reached by a floating crate, the lower one only by a dry one.
r = Room('wrack', 112, 100, 40, 20, 'wreck')
r.voice('sea3', 1, 6, 1, 3)
r.air(0, 3, 40, 15).rock(0, 9, 6, 9).rock(0, 3, 3, 3).rock(0, 1, 40, 2)
r.tide(6, 3, 27, 15, 0, 8, 'sea:tide').lever('sea:tide', 4, 6)
for x, y, w in [(6, 16, 1), (9, 14, 2), (6, 12, 1), (9, 10, 1)]: r.rock(x, y, w, 1)
r.rock(22, 11, 11, 1).rock(31, 3, 2, 8).plate('b', 29, 10, 2, hold=True)
r.crate(12, 17).crate(27, 17).plate('a', 16, 17, hold=True)
r.door('a,b', 32, 12, 6).air(34, 18, 3, 2).rock(38, 6, 2, 12)
r.coins((24, 17), (25, 17), (26, 7))
# Up to the garden, again only with the jet.
r.rock(25, 8, 3, 1).rock(15, 7, 3, 1).rock(21, 6, 2, 1).pool(13, 0, 4, 4).wind(13, 3, 12, 6, 0, 260)
r.rock(37, 11).nimling(38, 5)

# Three flooded channels. The first current can be stopped for a moment, the second does not touch steam, the third is full of lights that sting.
r = Room('zisterne', 112, 120, 40, 22, 'deep')
r.air(34, 0, 3, 5).air(37, 2, 2, 3)
r.pool(2, 5, 35, 4).pool(2, 9, 2, 2).pool(2, 11, 36, 3).pool(36, 14, 2, 2).pool(37, 7, 2, 2)
# Thorns along the floor and grates across: neither sinking nor sliding through as ice. The water is a tide that never changes, so that thorns can grow in it.
r.air(0, 16, 38, 3).tide(0, 16, 38, 3, 3, 3, 'never').thorn(3, 18, 29).grate(32, 16, 1, 3).grate(20, 16, 1, 3).grate(8, 16, 1, 3)
r.current(4, 5, 30, 4, 260, 0, when='!calm').wheel('calm', 38, 8, 'any', time=7).well(2, 13)
r.current(5, 11, 7, 3, -260, 0).current(14, 11, 7, 3, -260, 0).current(23, 11, 7, 3, -260, 0)
r.current(1, 16, 34, 3, -200, 0)
for i, x in enumerate([29, 23, 17, 11, 5]): r.drifter(x, 16, 0, 2, 2.4, i * .9)
r.coins((3, 6), (20, 7), (12, 13), (21, 13), (33, 11), (14, 17), (8, 17)).tablet('flow', 4, 13)

# The jet, and the first gap that needs it. Standing water leads back up into the harbour.
r = Room('strahl', 76, 126, 36, 17, 'deep')
r.air(14, 3, 22, 10).rock(34, 3, 2, 7).air(18, 13, 8, 3).rock(24, 14, 2, 2).rock(23, 15, 1, 1).ability('jet', 29, 12).wind(18, 3, 8, 10, 0, 260)
r.pool(11, 0, 3, 13).door('sea:hatch', 11, 0, 1, 3).air(3, 5, 8, 4).wheel('sea:hatch', 12, 2).coins((21, 9), (22, 9), (12, 6), (7, 8)).chest(4, 8, card='fin')

# Sponges: wet ones have to be squeezed by ice, dry ones grow when the jet hits them and lift what stands on them.
r = Room('garten', 112, 76, 44, 24, 'coral')
r.air(1, 4, 43, 9).air(11, 13, 17, 8).air(1, 17, 10, 3).air(10, 20, 1, 1).air(28, 13, 8, 3).air(36, 13, 8, 1).rock(36, 4, 8, 7).rock(1, 4, 9, 13)
r.pool(13, 22, 4, 2).cloud(13, 21, 4, 1).rock(14, 19, 1, 1)
r.crate(4, 19).sponge(10, 20, wet=True).chest(1, 19, card='surge').well(18, 20).sponge(27, 20).wind(20, 4, 8, 13, 0, 260)
r.rock(30, 14, 2, 1).rock(33, 14, 1, 2).grate(34, 14, 2, 1).air(32, 14, 1, 3).air(33, 16, 3, 1).air(34, 15, 2, 1).rock(36, 14, 8, 10)
r.crate(29, 15).sponge(32, 16).plate('c', 36, 13, hold=True).door('c', 42, 11, 3).latch('c', 43, 11, 3)
r.coins((14, 12), (24, 8), (25, 8), (33, 16), (39, 12), (3, 19)).tablet('sponge', 20, 20)
r.veil(7, 4, 3).nimling(7, 4)

# A lock: raise the crate from the lower canal to the upper one, then drain the upper one so that it settles on the plate.
r = Room('pumpwerk', 156, 76, 40, 24, 'wreck')
r.voice('sea4', 35, 3, 1, 8)
r.air(0, 11, 7, 3).air(1, 3, 37, 8).air(7, 11, 8, 3).pool(7, 14, 8, 4).rock(15, 7, 1, 11).air(16, 3, 5, 15).rock(21, 3, 12, 15).air(22, 3, 11, 7).rock(33, 3, 1, 8)
r.rock(9, 12, 2, 1).rock(12, 10, 2, 1).rock(9, 8, 2, 1).rock(12, 6, 1, 1)
r.crate(4, 13).tide(16, 6, 5, 12, 4, 10, 'k').tide(22, 6, 11, 4, 0, 2, 'm').air(15, 12, 1, 2).pool(15, 14, 1, 4).door('!k', 15, 12, 6).air(21, 6, 1, 4).door('k', 21, 6, 4)
r.lever('k', 15, 4).lever('m', 31, 7).plate('x', 27, 9, 2, hold=True).air(33, 6, 1, 4).door('x', 33, 6, 4).latch('x', 34, 6, 4).air(34, 3, 5, 7).wheel('sea:flow', 37, 9)
r.well(2, 13).coins((11, 16), (12, 16), (18, 15), (36, 5), (37, 5)).tablet('lock', 5, 13)

# The lighthouse. A crate, two lifts, and jumps past lights that sting.
r = Room('leuchtturm', 76, 70, 36, 30, 'sea')
r.air(2, 3, 32, 24).pool(13, 27, 3, 3).well(18, 26)
r.air(3, 27, 3, 1).lift('', 3, 27, 3, 1, 0, -8, 60).crate(9, 26).rock(6, 19, 28, 2)
r.air(24, 19, 3, 1).plate('p', 19, 18, hold=True).lift('p', 24, 19, 3, 1, 0, -8, 45).rock(2, 11, 22, 2).air(9, 11, 9, 2)
r.wind(9, 3, 9, 10, 0, 260).drifter(11, 5, 0, 5, 2.6).drifter(15, 10, 0, -5, 2.6).wheel('sea:light', 4, 4, 'steam').rock(3, 11, 1, 2)
r.coins((31, 26), (30, 26), (13, 6), (31, 18), (32, 18), (21, 9)).chest(32, 26, coins=12).tablet('lift', 20, 26)

# The reef above the pier. The fountain only runs once the pump does, and the canal only at high tide.
r = Room('riff', 36, 78, 40, 22, 'coral')
r.air(1, 2, 31, 4).air(2, 12, 30, 7).air(32, 2, 3, 20).tide(32, 5, 3, 17, 0, 17, 'sea:flow')
r.air(3, 6, 1, 3).air(4, 7, 1, 2).grate(4, 6).crate(3, 7).sponge(3, 8).air(8, 6, 22, 4).rock(30, 5, 2, 5)
r.tide(8, 6, 22, 4, 0, 3, 'sea:tide').current(8, 6, 22, 4, 160, 0).lever('sea:tide', 6, 3)
r.plate('r', 28, 9, 2, hold=True).air(35, 16, 1, 3).door('r', 35, 16, 3).air(36, 4, 3, 15).rock(36, 12, 1, 1).drifter(36, 8, 2, 0, 2.5).wheel('sea:moon', 37, 5, 'steam')
r.well(1, 5).sun('down', 4, 2).chest(3, 18, card='guard').coins((12, 8), (17, 8), (22, 8), (8, 18), (9, 18), (38, 12)).tablet('reef', 26, 18)

# Behind the gate: down a well shaft, then the way back shuts, Maddler's smoke rises, and there is only one way: up.
# Four floors: ledges, a flight as steam, a column of water, and a leap with the jet.
r = Room('grotte', -44, 100, 44, 48, 'deep')
r.air(30, 11, 14, 4).air(26, 11, 4, 33).air(24, 41, 2, 3).air(2, 3, 22, 41).well(40, 14).tablet('smoke', 36, 14)
r.voice('sea5', 25, 41, 1, 3).door('!chase', 24, 41, 3)
r.obj('chase', 19, 40, 5, 4, when='!sea:end', **{'from': 46, 'to': 0, 'speed': 40, 'faster': 105})
r.rock(15, 42, 3, 1).rock(10, 40, 3, 1).rock(15, 38, 3, 1).rock(10, 36, 3, 1).rock(3, 35, 3, 1).rock(2, 33, 22, 1).air(6, 33, 3, 1)
r.rock(12, 31, 3, 1).rock(2, 25, 22, 1).air(17, 25, 3, 1).drifter(14, 28, 7, 0, 2.4)
r.rock(2, 14, 22, 1).rock(7, 15, 1, 8).rock(11, 15, 1, 8).pool(8, 14, 3, 9).drifter(8, 18, 2, 0, 1.8)
r.rock(16, 12, 2, 1).rock(21, 10, 3, 1).rock(2, 9, 13, 1).thorn(8, 8, 3).rock(5, 7, 2, 1).rock(2, 6, 2, 1).pool(4, 0, 3, 4)
r.obj('well', 13, 13, when='!chase') # for the way back down, never during the escape
r.coins((27, 20), (28, 28), (27, 36), (16, 41), (18, 23), (9, 16), (22, 9), (12, 7))

r = Room('erinnerung', -44, 83, 44, 17, 'memory')
r.air(2, 4, 40, 11).pool(4, 15, 3, 2).well(9, 14).rock(36, 13, 6, 2)
r.obj('memory', 38, 12, 1, 1, key='sea', flag='sea:end')
