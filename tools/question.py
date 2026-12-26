"""Chapter 5: The One Question. A short way that needs everything, then the fight."""
from rooms import Room

r = Room('tiefgang', 0, 700, 60, 21, 'question')
r.air(1, 3, 13, 9).air(8, 12, 6, 7).air(14, 3, 5, 6).start(3, 11).lever('a', 6, 9).rock(8, 17, 1, 1).rock(9, 15, 1, 1).rock(8, 13, 1, 1).tide(8, 11, 6, 8, 1, 7, 'a').crate(10, 18).wind(1, 3, 16, 7, 0, 260)
r.air(19, 3, 8, 14).stone(22, 16).rubble(27, 14, 2, 3).air(29, 13, 8, 4).air(32, 17, 1, 1).plate('b', 32, 17, hold=True)
r.rock(37, 13, 1, 1).door('b', 37, 14, 3).air(37, 14, 1, 3).air(38, 13, 14, 4).rock(43, 15, 5, 2).rock(48, 16, 1, 1).well(39, 16)
r.air(44, 3, 3, 10).wind(44, 4, 3, 10, 0, -240).bolt(44, 10, 3, 1, 2.4, 1.2).bolt(44, 6, 3, 1, 2.4, 1.2, .4).air(44, 1, 14, 3).air(47, 3, 13, 3).cloud(44, 4, 3)
r.coins((16, 8), (30, 14), (50, 16), (51, 16), (54, 5)).tablet('last', 5, 11).voice('end1', 9, 3, 3, 9)
r.veil(47, 8, 3).nimling(49, 8)

r = Room('stufen', 60, 700, 40, 24, 'question')
r.voice('end2', 35, 19, 1, 3)
r.air(0, 3, 7, 3).air(1, 2, 38, 1).air(1, 1, 30, 11).rock(0, 6, 7, 6).rock(1, 1, 1, 1).thorn(7, 11, 24).heat(29, 9, 2, 3, when='never')
r.cloud(10, 8, 2).cloud(17, 7, 2).rock(24, 8, 7, 1).well(25, 7).bolt(14, 1, 1, 11, 2.2, 1.1).bolt(21, 1, 1, 11, 2.2, 1.1, 1.1).rock(31, 1, 2, 12).rubble(31, 5, 2, 3)
r.air(33, 2, 6, 15).air(2, 14, 37, 3).wind(6, 14, 27, 3, 260, 0).rock(24, 16, 2, 1).drifter(28, 14, 0, 2, 1.6).drifter(20, 14, 0, 2, 1.6, .8).drifter(12, 14, 0, 2, 1.6, .4)
r.air(2, 17, 3, 5).air(5, 19, 35, 3).vent(12, 19, 1, 3).rock(16, 21, 3, 1).thorn(19, 21, 12).cloud(23, 20, 2).rock(27, 19, 1, 1).well(8, 21)
r.coins((10, 7), (17, 6), (27, 7), (15, 15), (24, 19), (37, 8)).tablet('trials', 37, 21)

# Hub before the last door. Every trial changes another one: the pump of the pool lifts the crate here, the seal of steam
# turns the wind towards the ice, and the seal of ice lets the sun shine down into the pool again.
SEALS = 'question:water,question:ice,question:steam'
r = Room('kreuzweg', 100, 696, 44, 34, 'question')
r.air(0, 23, 1, 3).air(1, 8, 42, 18).air(43, 23, 1, 3).door(SEALS, 42, 23, 3).rock(42, 8, 1, 15).voice('end3', 1, 23, 1, 3).voice('end4', 39, 23, 2, 3, when=SEALS)
r.air(4, 26, 10, 1).air(14, 26, 16, 7).tide(4, 26, 10, 1, 0, 1, 'question:pump,fl').tide(14, 26, 16, 7, 1, 7, 'question:pump,fl').pool(20, 33, 3, 1)
r.crate(16, 31).lever('fl', 10, 24).plate('p', 6, 26, hold=True).air(3, 0, 3, 8).wind(3, 0, 3, 8, 0, 260, when='!p').wind(3, 0, 3, 26, 0, -560, when='p')
r.rock(27, 30, 3, 1).rock(24, 28, 2, 1).well(31, 25).tablet('door', 34, 25).shop(40, 25)
r.air(36, 0, 3, 8).wind(36, 0, 3, 8, 0, 260, when='!question:steam').wind(36, 0, 3, 26, 0, -560, when='question:steam')
r.sun('down', 21, 8, when='question:ice').rock(26, 14, 6, 1).chest(27, 13, coins=35).cloud(10, 18, 3).cloud(16, 16, 3).coins((11, 16), (17, 14), (30, 12), (22, 24), (4, 12))
r.veil(30, 32, 3).nimling(32, 32)

# The trial of water. Left: two crates and two chambers, one fills while the other drains. Right: the crate is in the way of the light and needed above.
r = Room('becken', 100, 730, 44, 24, 'deep')
r.air(20, 0, 3, 21).pool(20, 0, 3, 19).rock(20, 20, 1, 1).sun('down', 21, 0, when='question:ice')
r.air(12, 4, 8, 2).air(1, 4, 11, 6).air(1, 10, 6, 11).tide(1, 6, 6, 15, 3, 13, 's').tide(7, 8, 5, 2, 0, 2, 's').air(12, 6, 5, 15).tide(12, 10, 5, 11, 0, 11, '!s')
r.crate(2, 17).crate(4, 17).lever('s', 1, 15).lever('s', 10, 6).lever('s', 14, 19).plate('p', 8, 9, hold=True).well(11, 9)
r.air(17, 18, 3, 3).door('s', 17, 18, 3).plate('q', 19, 20, hold=True).air(17, 7, 2, 3).door('p,q', 17, 7, 3).wheel('question:pump', 18, 8)
r.air(23, 12, 6, 9).mirror('\\', 24, 20).stone(26, 20).air(27, 21).drifter(24, 17, 4, 0, 2.2)
r.air(30, 6, 5, 15).grate(29, 20).air(36, 20, 6, 1).grate(35, 20).door('!u', 29, 20, 1).door('!u', 35, 20, 1).tide(30, 8, 5, 13, 0, 11, 'u').crate(32, 20).lever('u', 31, 18, again=True)
r.air(27, 8, 2, 3).grate(29, 8, 1, 3).tide(27, 10, 3, 1, 0, 1, 'u')
r.air(35, 6, 7, 6).tide(35, 10, 4, 2, 0, 2, 'u').plate('r', 37, 11, hold=True).lever('u', 36, 8).lens('l', 41, 20).door('l,r', 39, 6, 6).wheel('question:water', 41, 8)
r.coins((3, 12), (14, 13), (19, 18), (25, 13), (33, 12), (39, 20)).tablet('becken', 18, 5)
# Nobody may be shut in behind the door: as ice he opens it from inside. Last, so that saves keep their numbers.
r.plate('r', 41, 11, hold=True)

# The trial of steam. (The first two bolts let a steady climb pass, the third wants Nim to stand still.)
# Free the light, bring it to the chimney, ride it up between the lightning, then turn the wind and stand still at the right moment.
r = Room('esse', 78, 666, 42, 30, 'pipes')
r.air(8, 22, 33, 6).rock(8, 27, 1, 1).air(25, 28, 3, 2).cloud(25, 29, 3).well(29, 27).tablet('esse', 23, 27)
r.sun('left', 40, 27).stone(35, 27).air(37, 28).mirror('\\', 15, 27).air(8, 3, 3, 19)
r.bolt(8, 19, 3, 1, 2.6, 1.4).bolt(8, 14, 3, 1, 2.6, 1.4, .9).bolt(8, 9, 3, 1, 2.6, 1.4, .5).air(11, 11, 4, 3).chest(13, 13, coins=35)
r.air(11, 3, 30, 6).wind(11, 3, 30, 6, -260, 0, when='!w').wind(11, 3, 30, 6, 260, 0, when='w').well(13, 8).thorn(15, 8, 8).lever('w', 24, 7)
r.rock(30, 3, 1, 3).rock(34, 6, 1, 3).drifter(32, 3, 0, 5, 1.7).bolt(37, 3, 1, 6, 2.2, 1.2).wheel('question:steam', 39, 4, 'steam')
r.air(38, 9, 3, 13).door('question:steam', 38, 9, 1, 3).coins((9, 24), (9, 16), (9, 6), (18, 6), (32, 7), (14, 12))
r.veil(5, 20, 3).nimling(5, 20)

# The trial of ice. A boulder that needs a bridge, a leap under a low ceiling, two blocks and a breath of cold.
r = Room('firn', 120, 666, 44, 30, 'glacier')
r.air(1, 20, 42, 8).air(16, 28, 3, 2).cloud(16, 28, 3).well(20, 27).tablet('firn', 14, 27).wind(22, 20, 6, 8, -260, 0)
r.stone(28, 27).air(30, 28).air(34, 28).plate('h', 34, 28, hold=True).rock(34, 23, 4, 1).block(35, 22).rock(38, 20, 1, 5).door('h', 38, 25, 3).air(39, 14, 3, 6).air(42, 9, 1, 11).air(39, 28, 3, 1).lift('', 39, 28, 3, 1, 0, -14, 100)
r.air(1, 9, 41, 5).rock(25, 9, 13, 3).air(28, 14, 7, 6).wind(28, 14, 7, 6, 0, 260)
r.block(20, 13).block(23, 13).air(16, 14).plate('b1', 16, 14, hold=True).air(9, 14).plate('b2', 9, 14, hold=True).heat(11, 11, 3, 3, when='!c').wheel('c', 18, 10, time=1.8)
r.rock(5, 9, 1, 2).door('b1,b2', 5, 11, 3).wheel('question:ice', 2, 12, 'ice').air(2, 14, 2, 6).door('question:ice', 2, 14, 1, 2).chest(3, 27, coins=35)
r.coins((31, 15), (31, 13), (7, 13), (14, 12), (24, 21), (40, 21))
r.veil(35, 9, 3).nimling(35, 9)

# The fight. See src/core/duel.ts.
r = Room('frage', 144, 706, 34, 18, 'question')
r.air(1, 2, 32, 14).air(0, 13, 1, 3).well(3, 15).door('calm', 0, 13, 3).obj('duel', 2, 2, 30, 14)
# ledges on both sides, each two tiles above the last one; the places in core/duel.ts lie on them
for x, y, w in ((6, 14, 3), (1, 12, 4), (7, 10, 4), (2, 8, 3)): r.rock(x, y, w, 1).rock(34 - x - w, y, w, 1)
r.rock(15, 14, 4, 1)
