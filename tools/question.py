"""Chapter 5: The One Question. A short way that needs everything, then the fight."""
from rooms import Room

r = Room('tiefgang', 0, 700, 60, 21, 'question')
r.air(1, 3, 13, 9).air(8, 12, 6, 7).air(14, 3, 5, 6).start(3, 11).well(1, 11).lever('a', 6, 9).rock(8, 17, 1, 1).rock(9, 15, 1, 1).rock(8, 13, 1, 1).tide(8, 11, 6, 8, 1, 7, 'a').crate(10, 18).wind(1, 3, 16, 7, 0, 260)
r.air(19, 3, 8, 14).stone(22, 16).rubble(27, 14, 2, 3).air(29, 13, 8, 4).air(32, 17, 1, 1).plate('b', 32, 17, hold=True).well(20, 16)
r.rock(37, 13, 1, 1).door('b', 37, 14, 3).air(37, 14, 1, 3).air(38, 13, 14, 4).rock(43, 15, 5, 2).rock(48, 16, 1, 1).well(39, 16)
r.air(44, 3, 3, 10).wind(44, 4, 3, 10, 0, -240).bolt(44, 10, 3, 1, 2.4, 1.2).bolt(44, 6, 3, 1, 2.4, 1.2, .4).air(44, 1, 14, 3).air(47, 3, 13, 3).cloud(44, 4, 3)
r.coins((16, 8), (30, 14), (50, 16), (51, 16), (54, 5)).tablet('last', 5, 11).voice('end1', 9, 3, 3, 9)

r = Room('stufen', 60, 700, 40, 24, 'question')
r.voice('end2', 35, 19, 1, 3)
r.air(0, 3, 7, 3).air(1, 2, 38, 1).air(1, 1, 30, 11).rock(0, 6, 7, 6).rock(1, 1, 1, 1).thorn(7, 11, 24).heat(29, 9, 2, 3, when='never')
r.cloud(10, 8, 2).cloud(17, 7, 2).rock(24, 8, 7, 1).well(25, 7).bolt(14, 1, 1, 11, 2.2, 1.1).bolt(21, 1, 1, 11, 2.2, 1.1, 1.1).rock(31, 1, 2, 12).rubble(31, 5, 2, 3)
r.air(33, 2, 6, 15).air(2, 14, 37, 3).wind(6, 14, 27, 3, 260, 0).rock(24, 16, 2, 1).drifter(28, 14, 0, 2, 1.6).drifter(20, 14, 0, 2, 1.6, .8).drifter(12, 14, 0, 2, 1.6, .4).well(36, 16)
r.air(2, 17, 3, 5).air(5, 19, 35, 3).vent(12, 19, 1, 3).rock(16, 21, 3, 1).thorn(19, 21, 12).cloud(23, 20, 2).rock(27, 19, 1, 1).well(8, 21).well(34, 21)
r.coins((10, 7), (17, 6), (27, 7), (15, 15), (24, 19), (37, 8)).tablet('door', 37, 21)

# The fight. See src/core/duel.ts.
r = Room('frage', 100, 706, 34, 18, 'question')
r.air(1, 2, 32, 14).air(0, 13, 1, 3).rock(6, 12, 4, 1).rock(24, 12, 4, 1).well(3, 15).door('calm', 0, 13, 3).obj('duel', 2, 2, 30, 14)
