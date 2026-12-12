"""Jordan Bavardella, habitué du bar : jingle de story.

Pop électro lisse. Chaque phrase de 4 mesures s'arrête une note avant le
contenu : un silence là où devrait atterrir la mélodie, comblé par le « ding »
d'une notification.
"""
from engine import Song, chord, midi
from themes._kit import bars, drum_bar, hit, pad, root, KICK, CLAP, HAT, OPEN_HAT

ID = 'jordan-bavardella'

CH = ['C', 'G', 'Am', 'F']
HOOK = [
    [('E5', .5), ('G5', .5), ('E5', .5), ('C5', .5), ('D5', 1), ('E5', 1)],
    [('D5', .5), ('G5', .5), ('D5', .5), ('B4', .5), ('C5', 1), ('D5', 1)],
    [('C5', .5), ('E5', .5), ('C5', .5), ('A4', .5), ('B4', 1), ('C5', 1)],
    [('A4', .5), ('C5', .5), ('F5', 1), ('r', 2)],  # silence where it should land
]


def build() -> Song:
    s = Song(tempo=118, beats_per_bar=4, seed=21)
    marimba = s.part('marimba', 12, volume=110, pan=60, reverb=35)
    gtr = s.part('guitare', 27, volume=82, pan=84, reverb=25)
    pad_ = s.part('nappe', 89, volume=70, pan=64, reverb=60)
    vibes = s.part('ding', 11, volume=96, pan=44, reverb=40)
    bass = s.part('basse', 33, volume=104, pan=64, reverb=20)
    d = s.drums(volume=96)

    for cycle in range(7):
        b0 = cycle * 4
        for i, sym in enumerate(CH):
            t = (b0 + i) * 4
            pad(s, pad_, b0 + i, sym, 3, 52)
            c = chord(sym, 4)
            for k in (0.5, 1.0, 1.75, 2.5, 3.0, 3.5):
                for n in c:
                    hit(s, gtr, t + k, .18, n, 58)
            hit(s, bass, t, .9, root(sym, 2), 96)
            hit(s, bass, t + 1.5, .4, root(sym, 2) + 12, 80)
            hit(s, bass, t + 2.5, .9, root(sym, 2), 90)
            if cycle >= 1:
                drum_bar(s, d, b0 + i, {KICK: [0, 1, 2, 3], CLAP: [1, 3], HAT: [.5, 1.5, 2.5, 3.5]}, 80)
        bars(s, marimba, b0, HOOK, velocity=90)
        hit(s, vibes, (b0 + 3) * 4 + 2.5, 1.2, midi('C7'), 100)
    s.length = 28 * 4
    return s
