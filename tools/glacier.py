"""Chapter 3: The Sleeping Glacier. Gliding blocks, boulders, rubble, light and mirrors. Ability: ram.

Three frozen doubts (d1, d2, d3) keep the lake shut. They only melt in the light that the summit lets in (glacier:sun).
"""
from rooms import Room

DOUBTS = 'glacier:d1,glacier:d2,glacier:d3'

# Blocks glide until something stops them: one fills the pit for the other, one stops the other on the plate.
# Later the sun shines in: a mirror from the shelf sends the light down the hatch to the third doubt.
r = Room('moraene', 0, 300, 40, 18, 'frost')
r.air(1, 3, 15, 12).air(16, 3, 17, 9).air(17, 13, 23, 3).start(3, 14).well(1, 14).tablet('blocks', 5, 14)
r.air(10, 15, 1, 1).block(6, 14).block(8, 14).wind(12, 3, 8, 6, 0, 260)
r.block(21, 11).block(25, 11).plate('a', 31, 11, hold=True).air(17, 12, 2, 1).door('a', 17, 12, 1, 2).latch('a', 21, 13, 3)
r.rock(20, 8, 4, 1).mirror('/', 22, 7).sun('down', 19, 3, when='glacier:sun').glass('/', 17, 11).lens('glacier:d3', 17, 15, keep=True)
r.coins((13, 6), (29, 5), (30, 5), (26, 14), (27, 14)).voice('ice1', 12, 12, 2, 3)
r.veil(33, 4, 3).nimling(35, 4)

# Hub. The lake is a floor of ice until all doubts have melted.
r = Room('see', 40, 300, 44, 22, 'glacier')
r.voice('ice2', 3, 13, 1, 3)
r.air(0, 13, 44, 3).air(2, 4, 40, 9).air(4, 0, 4, 4).lake(DOUBTS, 12, 16, 22, 4).air(12, 16, 22, 4).pool(21, 20, 4, 2)
r.air(37, 16, 3, 6).rock(39, 21, 1, 1).rock(37, 19, 1, 1).rock(39, 17, 1, 1)
r.well(2, 15).shop(9, 15).tablet('lake', 6, 15).rock(33, 14, 2, 1).rock(37, 12, 2, 1).rock(31, 10, 3, 1).rock(20, 10, 4, 1).rock(11, 9, 3, 1).rock(6, 7, 3, 1).rock(2, 5, 2, 1).rock(6, 3, 2, 1).rock(4, 1, 1, 1)
r.door('glacier:hatch', 4, 0, 1, 4).chest(12, 8, card='crampons').coins((21, 9), (22, 9), (32, 9), (22, 18), (23, 18))
r.veil(9, 19, 3).nimling(9, 19)

# Heat melts the blocks. The wheels stop it for a few breaths. With the ram the walls become a tunnel.
r = Room('stollen', 84, 300, 40, 20, 'cave')
r.air(0, 13, 30, 3).air(4, 5, 31, 8).air(30, 13, 5, 3)
r.wheel('c1', 4, 11, time=2.5).rock(3, 5, 1, 8).block(7, 15).heat(10, 13, 3, 3, when='!c1').rock(15, 13, 4, 3).rubble(15, 15, 4, 1)
r.block(17, 12).wheel('c2', 18, 10, time=2.6).heat(22, 13, 3, 3, when='!c2').rock(27, 13, 2, 3).rubble(27, 15, 2, 1)
r.wind(12, 5, 9, 6, 0, 260).wind(24, 5, 6, 6, 0, 260).brittle(30, 16, 4, 1).air(30, 17, 4, 3)
r.rubble(35, 13, 2, 3).air(37, 13, 3, 3).coins((16, 12), (22, 6), (32, 14), (38, 15)).tablet('melt', 3, 15).well(1, 15)

r = Room('kluft', 84, 320, 40, 20, 'cave')
r.air(30, 0, 4, 2).air(27, 2, 12, 11).well(29, 12).ability('ram', 36, 12)
r.air(1, 10, 25, 3).air(14, 7, 11, 3).rubble(26, 10, 1, 3).grate(25, 10, 1, 3).rock(22, 12, 3, 1).block(23, 11).stone(19, 12).rock(12, 12, 1, 1)
r.plate('s1', 13, 12, hold=True).plate('s2', 14, 12, hold=True).door('s1,s2', 7, 10, 3).air(0, 10, 1, 3).latch('s1', 5, 10, 3).latch('s2', 5, 10, 3)
r.coins((28, 4), (37, 5), (10, 11), (4, 10)).tablet('ram', 32, 12)

# Low ceilings: only the flat leap out of a ram is long enough. The boulder has to land in the pit to call the lift.
r = Room('rutsche', 124, 300, 44, 22, 'frost')
r.air(0, 13, 4, 3).air(4, 14, 13, 2).air(7, 16, 7, 6).air(17, 10, 14, 6).air(31, 3, 5, 13)
r.stone(20, 15).air(28, 16, 1, 1).plate('h', 28, 16, hold=True).air(32, 16, 3, 1).lift('h', 32, 16, 3, 1, 0, -9, 60)
r.air(2, 3, 29, 4).air(18, 7, 7, 3).air(36, 3, 7, 4).air(36, 0, 4, 3).rock(41, 5, 2, 1).rock(37, 3, 2, 1).rock(39, 1, 1, 1).rock(36, 0, 2, 1)
r.wind(31, 3, 5, 9, 0, 260).wind(18, 7, 7, 5, 0, 260).wind(5, 14, 10, 2, -160, 0).well(2, 15).chest(3, 6, card='ram').coins((27, 6), (28, 6), (8, 5), (18, 13), (19, 13), (42, 6)).tablet('leap', 5, 15)
r.veil(14, 18, 3).nimling(16, 18)

# The summit. Wind that only ice can walk against, a boulder for the door, and steam that rides up the light without cooling.
r = Room('gipfel', 124, 270, 44, 30, 'aurora')
r.air(2, 21, 40, 6).air(2, 20, 3, 1).air(37, 27, 3, 2).air(38, 29, 2, 1).wind(7, 21, 28, 6, -260, 0).well(41, 26)
r.rock(2, 25, 2, 1).rock(5, 23, 2, 1).rock(2, 21, 2, 1).air(2, 12, 40, 7).air(2, 19, 3, 1)
r.wind(8, 12, 22, 7, -260, 0).well(6, 18).block(10, 18).block(13, 18).air(18, 19, 1, 1).rock(31, 16, 11, 3).rock(40, 14, 2, 1).rock(36, 12, 2, 1)
r.air(6, 6, 36, 5).air(35, 11, 7, 1).stone(28, 10).plate('g', 21, 10, 2, hold=True).door('g', 15, 6, 5).well(33, 10)
r.air(8, 1, 1, 10).air(9, 2, 5, 2).sun('down', 8, 1).wheel('glacier:sun', 12, 3).air(6, 4, 2, 1).drifter(8, 4, -2, 0, 2.6).air(0, 6, 8, 3)
r.coins((30, 25), (25, 25), (20, 25), (34, 15), (35, 15), (26, 8)).chest(41, 15, card='leap').tablet('light', 11, 10)

# One ray, four turns: past a door, through rubble, and up to the shelf where a boulder is in the way.
r = Room('spiegel', 84, 274, 40, 26, 'glacier')
r.voice('ice3', 36, 2, 1, 3)
r.air(1, 2, 38, 22).air(39, 2, 1, 3).rock(34, 5, 5, 1).sun('down', 30, 2, when='glacier:sun').well(37, 23).well(38, 4)
r.rock(20, 8, 7, 1).rock(20, 6, 1, 2).plate('b', 21, 7).air(31, 24, 3, 1).lift('', 31, 24, 3, 1, 0, -18, 110).block(25, 7).mirror('/', 22, 23)
r.rock(14, 9, 1, 12).door('b', 14, 21, 3).rock(9, 13, 2, 8).rubble(9, 21, 2, 3).glass('\\', 4, 23).glass('/', 4, 6)
r.rock(10, 7, 5, 1).stone(12, 6).rock(15, 12, 4, 1).rock(18, 11, 1, 1).lens('glacier:d1', 19, 6, keep=True).air(0, 21, 1, 3)
r.coins((16, 11), (26, 12), (35, 15), (2, 23), (2, 22)).tablet('mirrors', 35, 4)

# A tunnel of light above, two pits below. Where the boulder falls decides whether the blocks still get through.
r = Room('kammer', 40, 274, 44, 26, 'glacier')
r.air(1, 5, 42, 3).air(1, 9, 42, 15).air(1, 24, 12, 1).air(43, 21, 1, 3).air(6, 8, 3, 1).air(22, 8, 3, 1).well(41, 23)
r.sun('right', 1, 6, when='glacier:sun').rock(12, 7, 5, 1).stone(14, 6).lens('glacier:d2', 41, 6, keep=True).door('q1,q2', 28, 5, 3)
r.air(16, 24, 1, 1).air(20, 24, 1, 1).plate('q2', 16, 24, hold=True).plate('q1', 20, 24, hold=True).block(30, 23).rock(31, 15, 4, 1).block(33, 14)
r.air(36, 24, 3, 1).air(36, 8, 3, 1).lift('', 36, 24, 3, 1, 0, -16, 110)
r.air(4, 25, 4, 1).door('glacier:hatch', 4, 25, 1, 4).wheel('glacier:hatch', 10, 23).coins((2, 7), (3, 7), (18, 12), (27, 12), (12, 20)).tablet('tunnel', 39, 23)

# Under the thawed lake: one ray for two lenses.
r = Room('tiefeis', 40, 322, 44, 20, 'cave')
r.voice('ice4', 19, 8, 8, 2)
r.pool(21, 0, 4, 6).air(1, 6, 33, 12).sun('down', 22, 6).mirror('/', 27, 17).mirror('\\', 30, 17).stone(12, 17).air(15, 18, 1, 1)
r.lens('l1', 8, 17, time=9.5).lens('l2', 33, 17).door('l1,l2', 3, 15, 3).rock(3, 6, 1, 9).air(0, 15, 1, 3).latch('l1', 2, 15, 3).latch('l2', 2, 15, 3).well(19, 17)
r.air(37, 0, 2, 1).air(37, 1, 3, 10).air(40, 8, 4, 3).rock(39, 0, 1, 1).rock(37, 9, 1, 1).rock(39, 7, 1, 1).rock(37, 5, 1, 1).rock(39, 3, 1, 1).rock(37, 1, 1, 1)
r.coins((28, 10), (6, 17), (18, 9), (42, 10))
r.veil(35, 10, 2).nimling(35, 10)

# The hall of meltwater. Ice floats, but light melts it: the mirror has to shield the blocks on their way to the shelf.
# The water only comes once the ray in the room below has thawed the spring.
r = Room('schmelze', -4, 322, 44, 20, 'glacier')
r.voice('ice5', 40, 15, 2, 3)
r.air(34, 3, 9, 15).air(43, 15, 1, 3).well(41, 17).tablet('float', 38, 17).rock(40, 15, 2, 1).rock(37, 13, 2, 1).rock(34, 11, 2, 1)
r.air(31, 3, 3, 6).air(10, 3, 21, 15).rock(28, 14, 2, 1).rock(25, 16, 2, 1).lever('m', 33, 6)
r.rock(12, 7, 11, 1).grate(13, 7).grate(12, 6).mirror('/', 18, 6).sun('down', 13, 3, when='glacier:sun').lens('a', 4, 6, keep=True)
r.air(10, 18, 2, 2).wind(10, 13, 2, 7, 0, -260).door('a', 10, 18, 1, 2).tide(4, 9, 27, 9, 0, 9, 'glacier:melt,m').rock(16, 17, 1, 1).rock(23, 17, 1, 1).block(16, 16).block(23, 16)
r.air(4, 3, 6, 7).plate('h1', 4, 9, hold=True).plate('h2', 5, 9, hold=True).lever('m', 9, 7)
r.air(3, 7, 1, 2).air(1, 7, 2, 11).rock(1, 13, 1, 1).air(0, 15, 1, 3).door('h1,h2', 0, 15, 3)
r.coins((15, 12), (20, 14), (27, 12), (15, 5), (6, 5), (36, 5))

# The wind pushes a mirror below the gallery, and its ray wanders over three lenses. Nim has to be at the door when all are lit.
r = Room('lichtspiel', -4, 342, 44, 20, 'cave')
r.air(1, 3, 42, 14).air(10, 0, 2, 3).wind(10, 0, 2, 3, 0, -260).wind(9, 3, 4, 14, 0, -260).well(8, 16).tablet('sweep', 5, 16).rock(6, 12, 3, 1)
r.sun('left', 42, 16).rock(15, 16, 1, 1).mirror('\\', 16, 16).stone(23, 16).air(30, 17).wind(13, 15, 27, 2, -260, 0, when='!v').wind(13, 15, 27, 2, 260, 0, when='v')
r.rock(15, 10, 28, 1).grate(19, 10).grate(26, 10).grate(33, 10).stone(26, 9).lever('v', 17, 7)
r.lens('l1', 19, 3, time=5.2).lens('l2', 26, 3, time=5.2).lens('l3', 33, 3, time=5.2)
r.rock(36, 3, 1, 4).door('l1,l2,l3', 36, 7, 3).air(37, 10, 2, 1).door('glacier:melt', 37, 10, 1, 2).wheel('glacier:melt', 40, 9).chest(41, 9, coins=15)
r.coins((28, 8), (33, 6), (38, 8), (2, 16), (12, 8), (35, 15))

r = Room('herz', -44, 322, 40, 20, 'memory')
r.air(2, 3, 38, 15).rock(39, 3, 1, 12).sun('down', 10, 3).rock(15, 7, 12, 1).drifter(8, 9, 4, 0, 3.2).well(33, 17)
r.rock(18, 9, 2, 6).rubble(18, 15, 2, 3).rock(28, 3, 2, 12).rubble(28, 15, 2, 3).obj('memory', 23, 6, 1, 1, key='glacier', flag='glacier:end')
