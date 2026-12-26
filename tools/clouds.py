"""Chapter 4: The Hanging Clouds. Clouds carry only water, pipes let only steam through, lightning spares only ice. Ability: hover.

A lever in the hub turns the wind of the whole chapter (clouds:wind). Three hearts (c1, c2, c3) start the great updraft.
"""
from rooms import Room

WEST, EAST = '!clouds:wind', 'clouds:wind'

r = Room('aufstieg', 0, 500, 40, 22, 'sky')
r.air(0, 0, 40, 22).rock(0, 0, 40, 2).rock(0, 0, 1, 22).rock(1, 18, 9, 4).start(3, 17).tablet('clouds', 6, 17)
r.cloud(12, 16, 3).cloud(18, 14, 3).cloud(24, 12, 3).bolt(16, 2, 1, 20, 2.4, .9).bolt(22, 2, 1, 20, 2.4, .9, 1.2)
r.rock(30, 12, 10, 10).rock(34, 2, 6, 7).rock(34, 9, 3, 3).vent(34, 7, 3, 1).air(37, 7, 3, 5).rock(39, 7, 1, 2)
r.coins((13, 14), (19, 12), (25, 10), (27, 6), (31, 5)).tablet('pipe', 32, 11).well(30, 11).voice('cloud1', 5, 15, 2, 3)

# Hub: west wind leads to the light, east wind into the thunderstorm. The updraft in the middle waits for the three hearts.
r = Room('warte', 40, 490, 36, 34, 'sky')
r.voice('cloud2', 3, 19, 1, 3)
r.air(1, 3, 34, 19).air(0, 19, 1, 3).air(35, 19, 1, 3).air(13, 22, 11, 10).air(24, 29, 12, 3).air(0, 5, 1, 3).air(35, 5, 1, 3).rock(0, 8, 7, 1).rock(29, 8, 7, 1)
r.lever('clouds:wind', 7, 19).well(2, 21).shop(5, 21).tablet('wind', 9, 21).pool(11, 22, 2, 12).door('clouds:rain', 11, 33, 1, 2)
r.rock(13, 30, 2, 2).rock(16, 28, 2, 1).rock(13, 26, 2, 1).rock(16, 24, 2, 1)
r.cloud(13, 20, 2).cloud(10, 18, 2).cloud(13, 16, 2).cloud(10, 14, 2).cloud(13, 12, 2).rock(16, 10, 3, 1)
r.wind(1, 3, 15, 8, -260, 0, when=WEST).wind(19, 3, 16, 8, -260, 0, when=WEST).wind(1, 3, 15, 8, 260, 0, when=EAST).wind(19, 3, 16, 8, 260, 0, when=EAST)
r.air(16, 0, 3, 3).door('clouds:c1,clouds:c2,clouds:c3', 16, 2, 1, 3).wind(16, 0, 3, 10, 0, -420, when='clouds:c1,clouds:c2,clouds:c3')
r.coins((17, 23), (14, 25), (30, 21), (31, 21), (3, 7), (32, 7))

# The wind carries the crate to the plate, but only when it blows east. The heart lies in the channel above, where only west wind leads.
r = Room('windkanal', 76, 500, 44, 18, 'sky')
r.air(0, 9, 36, 3).cloud(8, 12, 20).air(8, 13, 20, 3).thorn(10, 15, 18).heat(8, 13, 2, 3).crate(6, 11)
r.wind(0, 9, 36, 3, -260, 0, when=WEST).wind(0, 9, 36, 3, 260, 0, when=EAST).plate('a', 29, 11, hold=True).rock(30, 11, 1, 1)
r.air(8, 3, 28, 5).air(9, 8, 1, 1).wind(9, 7, 1, 2, 0, 260).wind(10, 3, 26, 5, -260, 0, when=WEST).wind(8, 3, 28, 4, 260, 0, when=EAST).thorn(13, 7, 14)
r.bolt(16, 3, 1, 5, 1.8, .9).bolt(22, 3, 1, 5, 1.8, .9, .9).wheel('clouds:c1', 9, 5)
r.air(36, 9, 1, 3).door('a', 36, 9, 3).vent(36, 5).air(37, 3, 6, 9).rock(37, 8, 3, 1).lever('clouds:wind', 41, 9).well(41, 11)
r.coins((38, 7), (30, 6), (31, 6), (14, 14), (15, 14)).tablet('gust', 3, 11)
r.air(35, 9, 1, 3)

# Pipes: up is easy, down only goes with the wind, and that has to be switched on at the far end.
r = Room('rohre', 76, 518, 44, 22, 'pipes')
r.air(0, 1, 3, 3).air(3, 1, 6, 10).rock(3, 9, 1, 2).rock(6, 7, 3, 1).rock(3, 5, 2, 1)
r.vent(9, 9, 8, 1).air(17, 6, 8, 9).vent(19, 3, 1, 3).vent(19, 2, 12, 1).air(31, 1, 12, 9).vent(25, 7, 6, 1).wind(25, 7, 7, 1, -260, 0)
r.rock(31, 5, 4, 1).thorn(35, 9, 4).lever('x', 41, 7).bolt(37, 1, 1, 9, 2, 1.1).bolt(39, 1, 1, 9, 2, 1.1, 1).well(18, 14)
r.vent(23, 15, 1, 3).wind(23, 11, 1, 8, 0, 260, when='x').air(12, 18, 14, 3).air(14, 21, 3, 1).coins((20, 8), (36, 6), (38, 6), (24, 20), (25, 20)).tablet('pipes', 20, 14)
r.chest(32, 9, card='draft')
r.veil(17, 2, 2).nimling(17, 2)

# Below the pipes a bird has built its nest on the lightning rod. Ability: steam that stands still.
r = Room('nest', 76, 540, 44, 22, 'storm')
r.air(14, 0, 3, 6).air(1, 6, 42, 9).rock(12, 10, 7, 1).rock(20, 12, 2, 2).rock(22, 13, 1, 1).air(0, 11, 1, 3).rock(0, 14, 44, 8).well(18, 13).ability('hover', 40, 13).tablet('hover', 37, 13)
r.rock(24, 6, 2, 8).air(24, 8, 2, 2).bolt(22, 6, 2, 8, 2.6, 1.6).bolt(26, 6, 2, 8, 2.6, 1.6, 1.3)
r.rock(7, 6, 2, 8).air(7, 7, 2, 1).bolt(9, 6, 3, 8, 2.4, 1.7).bolt(4, 6, 3, 8, 2.4, 1.7, 1.2)
r.coins((25, 9), (24, 9), (30, 8), (31, 8), (8, 7))
r.veil(42, 14, 1, 2).nimling(42, 15)

# A crate rides the updraft, and Nim rides the crate. At the top the side wind has to take it to the plate.
r = Room('insel', 40, 524, 36, 38, 'sky')
r.air(1, 3, 34, 33).air(35, 27, 1, 3).rock(24, 30, 12, 8).rock(1, 30, 12, 8).air(13, 30, 11, 7).thorn(13, 36, 11).heat(22, 32, 2, 4)
r.well(32, 29).lever('u', 10, 27).crate(8, 29).wind(15, 6, 4, 31, 0, -260, when='u').cloud(13, 30, 11)
r.drifter(13, 22, 7, 0, 3).drifter(20, 15, -7, 0, 3, 1)
r.rock(24, 9, 11, 2).plate('p', 26, 8, 2, hold=True).wind(13, 3, 12, 6, 260, -260, when='v').lever('v', 6, 6).rock(5, 8, 3, 2).rock(9, 6, 2, 1).rock(9, 10, 2, 1).rock(12, 12, 3, 1)
r.pool(11, 0, 2, 2).air(11, 2, 2, 1).door('clouds:rain', 11, 2, 1, 2).door('p', 29, 3, 6).wheel('clouds:rain', 33, 7).chest(34, 8, card='breath')
r.coins((17, 26), (17, 18), (17, 12), (3, 29), (4, 29)).tablet('ride', 28, 29)
# Whoever pushes the crate through the door in front of him would be shut in: this plate lets him out as ice. Last, so that saves keep their numbers.
r.plate('p', 31, 8, hold=True)
r.veil(10, 33, 3).nimling(10, 33)

# West wind leads here. Steam stays warm in light, so a ray under a ceiling is a road. The rain has to lift the crate to the switch.
r = Room('lichtweg', 0, 478, 40, 22, 'aurora')
r.air(1, 2, 38, 18).air(39, 17, 1, 3).rock(4, 15, 25, 1).rock(4, 3, 25, 1).rock(28, 4, 1, 8).air(28, 12, 1, 3).door('clouds:c3', 28, 12, 3).thorn(1, 19, 29).well(38, 19).rock(32, 12, 1, 8).air(32, 17, 1, 3).door('clouds:c3', 32, 17, 3)
r.tide(33, 12, 6, 8, 0, 7, 'clouds:rain').crate(35, 19).lever('s', 35, 9)
r.sun('down', 30, 2).glass('\\', 30, 16, flip='s').glass('\\', 2, 16).glass('/', 2, 4).rock(1, 2, 28, 1)
r.bolt(10, 16, 1, 4, 2.2, 1.2).bolt(17, 16, 1, 4, 2.2, 1.2, .7).bolt(24, 16, 1, 4, 2.2, 1.2, 1.4)
r.drifter(9, 4, 0, 2, 2.2).drifter(16, 4, 0, 2, 2.2, .7).wheel('clouds:c3', 27, 4, 'steam').heat(28, 17, 2, 3, when='never')
r.coins((8, 17), (14, 17), (20, 17), (12, 5), (20, 5)).tablet('ray', 36, 19)

# East wind leads here. On the rocks only ice survives, on the clouds only water stands.
r = Room('gewitter', 76, 478, 44, 22, 'storm')
r.air(0, 17, 7, 3).air(1, 3, 42, 17).thorn(7, 19, 30).heat(7, 17, 2, 3, when='never').air(43, 17, 1, 3).well(3, 19).well(41, 19)
r.cloud(6, 18, 2).cloud(9, 17, 3).cloud(14, 15, 3).rock(19, 14, 4, 1).cloud(25, 14, 3).cloud(30, 16, 3).rock(35, 17, 4, 3).rock(38, 3, 1, 11)
for i, x in enumerate([12, 17, 23, 28, 33]): r.bolt(x, 3, 2, 14 + (i in (0, 4)), 3, 1.7, i % 2 * 1.5)
r.bolt(19, 3, 4, 11, 3, 2.4, .6).wheel('gate', 20, 13, 'ice', time=8).door('gate', 38, 14, 3).latch('gate', 39, 14, 3).rock(39, 18, 1, 2)
r.coins((10, 15), (15, 13), (26, 12), (31, 14), (21, 9)).tablet('storm', 1, 19)

# The anvil. Two shafts full of lightning: steam has to stand still at the right moment.
r = Room('amboss', 120, 456, 30, 44, 'storm')
r.voice('cloud3', 4, 37, 1, 5)
r.air(0, 39, 1, 3).air(1, 34, 21, 8).well(3, 41).rock(1, 34, 16, 2).air(18, 22, 3, 12).wind(18, 22, 3, 13, 0, -240).rock(17, 37, 5, 1).rock(14, 38, 2, 1).rock(11, 40, 2, 1)
r.bolt(18, 31, 3, 1, 2.4, 1.2).bolt(18, 26, 3, 1, 2.4, 1.2, .4)
r.air(2, 15, 19, 7).rock(8, 21, 10, 1).well(16, 20).bolt(11, 15, 2, 6, 2.2, 1.3)
r.air(3, 6, 3, 9).wind(3, 6, 3, 9, 0, -200).rock(6, 20, 2, 1).rock(5, 21, 3, 1).rock(3, 18, 2, 1).drifter(3, 12, 2, 0, 1.7).drifter(5, 9, -2, 0, 1.7, .6).air(2, 2, 19, 4).rock(6, 6, 15, 1)
r.wheel('clouds:c2', 19, 4).chest(16, 5, card='feather').coins((19, 30), (19, 27), (4, 13), (4, 10), (10, 20), (9, 5))
r.veil(6, 8, 3).nimling(8, 8)

# The eye of the storm, straight above the hub.
r = Room('auge', 40, 452, 36, 38, 'storm')
r.voice('cloud4', 19, 24, 3, 4)
r.air(16, 28, 3, 10).wind(16, 28, 3, 10, 0, -420).air(2, 21, 32, 7).cloud(16, 28, 3).well(21, 27)
r.crate(12, 27).lever('w', 25, 25).wind(9, 21, 25, 7, 260, 0, when='w').rock(32, 27, 2, 1).plate('p', 31, 27, hold=True).bolt(28, 21, 1, 7, 2, .9)
r.rock(6, 26, 2, 2).rock(4, 25, 2, 3).rock(2, 23, 2, 5).air(4, 17, 3, 4).door('p', 4, 19, 1, 3).drifter(4, 22, 3, 0, 2.2)
r.air(2, 10, 32, 7).rock(2, 17, 2, 1).cloud(4, 17, 3).thorn(9, 16, 18).rock(9, 10, 1, 1).cloud(6, 15, 2).cloud(9, 14, 2).cloud(14, 13, 3).cloud(20, 14, 3).rock(26, 13, 2, 4)
r.bolt(12, 10, 1, 7, 2.4, 1.4).bolt(18, 10, 1, 7, 2.4, 1.4, 1.2).bolt(24, 10, 1, 7, 2.4, 1.4).well(32, 16).rock(28, 14, 2, 3).rock(30, 15, 1, 2)
r.air(30, 6, 3, 4).wind(30, 3, 3, 10, 0, -160).bolt(30, 9, 3, 1, 2.4, 1.3).bolt(30, 7, 3, 1, 2.4, 1.3, 1.6).cloud(30, 6, 3)
r.air(1, 2, 33, 4).air(0, 3, 1, 3).rubble(20, 2, 2, 4).thorn(5, 5, 12).cloud(12, 4, 2).drifter(24, 2, 0, 3, 1.8).drifter(16, 2, 0, 2, 1.8, .6).drifter(8, 2, 0, 2, 1.8)
r.coins((10, 13), (15, 12), (21, 13), (25, 5), (26, 5), (13, 3)).tablet('eye', 23, 27)

r = Room('wort', 0, 452, 40, 18, 'memory')
r.air(2, 3, 38, 13).rock(35, 6, 5, 10).cloud(28, 10, 3).cloud(20, 12, 3).well(14, 15).obj('memory', 6, 15, 1, 1, key='clouds', flag='clouds:end')
