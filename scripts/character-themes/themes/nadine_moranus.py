"""Nadine Moranus, habituée du bar : rock FM indigné.

Un riff démarre, s'interrompt (« supprimé »), puis revient à l'identique, plus
fort (« reposté »). Des tweets d'oiseau tombent aux pires moments.
"""
from engine import Song, chord, midi
from themes._kit import drum_bar, hit, KICK, SNARE, HAT, CRASH, OPEN_HAT

ID = 'nadine-moranus'

RIFF = ['E3', 'E3', 'G3', 'E3', 'A3', 'E3', 'B3', 'A3']  # eight eighths = one bar


def build() -> Song:
    s = Song(tempo=152, beats_per_bar=4, seed=13)
    gtr = s.part('guitare', 30, volume=104, pan=40, reverb=30)
    od = s.part('overdrive', 29, volume=92, pan=90, reverb=30)
    bass = s.part('basse', 34, volume=108, pan=64, reverb=15)
    brass = s.part('cuivres', 62, volume=84, pan=64, reverb=35)
    bird = s.part('tweet', 123, volume=96, pan=64, reverb=40)
    d = s.drums(volume=104)

    for block in range(5):
        b0 = block * 8
        vel = min(112, 82 + block * 8)
        for i in range(8):
            t = (b0 + i) * 4
            deleted = i in (6, 7)
            if not deleted:
                for k, n in enumerate(RIFF):
                    hit(s, gtr, t + k * .5, .45, midi(n), vel)
                    hit(s, bass, t + k * .5, .45, midi(n) - 12, vel)
                if block >= 1:  # reposted: power chords on top
                    for beat, base in ((0, 'E4'), (2, 'G4')):
                        for off in (0, 7, 12):
                            hit(s, od, t + beat, 1.8, midi(base) + off, vel - 6)
                drum_bar(s, d, b0 + i, {KICK: [0, 1.5, 2], SNARE: [1, 3], HAT: [x * .5 for x in range(8)]}, 88 + block * 4)
            elif i == 7:
                drum_bar(s, d, b0 + i, {SNARE: [0, .5, 1, 1.5, 2, 2.5, 3, 3.5]}, 70 + block * 10)
        # deleted: one bar of silence with a tweet in the middle of it, then the repost
        hit(s, bird, (b0 + 6) * 4 + 1.5, .5, midi('C6'), 100)
        hit(s, bird, (b0 + 6) * 4 + 1.75, .5, midi('E6'), 90)
        hit(s, bird, (b0 + 2) * 4 + 3.5, .5, midi('A6'), 80 + block * 5)
        hit(s, brass, (b0 + 7) * 4 + 3, .9, midi('E4'), 100)
        d.add((b0 + 8) * 4, 1.0, CRASH, 100)
    s.length = 40 * 4
    return s
