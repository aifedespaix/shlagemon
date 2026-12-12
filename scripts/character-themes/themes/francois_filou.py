"""François Filou, habitué du bar : marche d'État de cabinet ministériel.

Orgue, cordes graves, clavecin : tout est carré, tout est « légal ». Un
glockenspiel, « l'attaché parlementaire », ne joue qu'une note par mesure,
jamais dans l'accord, plus fort que tout le monde.
"""
from engine import Song, chord, midi
from themes._kit import bars, hit, pad, root

ID = 'francois-filou'

CH = ['Gm', 'Gm', 'Cm', 'D7', 'Gm', 'Eb', 'D7', 'Gm']
MEL = [
    [('G4', 2), ('Bb4', 1), ('D5', 1)],
    [('G5', 1.5), ('F5', .5), ('D5', 1), ('Bb4', 1)],
    [('C5', 2), ('Eb5', 1), ('G5', 1)],
    [('F#5', 1), ('A5', 1), ('D5', 2)],
    [('G5', 2), ('D5', 1), ('Bb4', 1)],
    [('Eb5', 1.5), ('F5', .5), ('G5', 1), ('Bb5', 1)],
    [('A5', 1), ('F#5', 1), ('D5', 1), ('C5', 1)],
    [('G4', 3), ('r', 1)],
]
# never in the chord of the bar
ATTACHE = ['A5', 'A5', 'D6', 'G#5', 'A5', 'F#5', 'G5', 'C#6']


def build() -> Song:
    s = Song(tempo=92, beats_per_bar=4, seed=2)
    organ = s.part('orgue', 19, volume=92, pan=56, reverb=70)
    cello = s.part('violoncelle', 42, volume=108, pan=60, reverb=50)
    harp = s.part('clavecin', 6, volume=88, pan=76, reverb=40)
    glock = s.part('attaché parlementaire', 9, volume=112, pan=40, reverb=40)

    for cycle in range(3):
        b0 = cycle * 8
        for i, sym in enumerate(CH):
            t = (b0 + i) * 4
            pad(s, organ, b0 + i, sym, 3, 62)
            hit(s, organ, t, 3.8, root(sym, 1), 74)
            for n in chord(sym, 4):
                hit(s, harp, t, .3, n, 56)
                hit(s, harp, t + 2, .3, n, 52)
            hit(s, glock, t + 1.5, .8, midi(ATTACHE[i]), 118)
        bars(s, cello, b0, MEL, velocity=90)
    s.length = 24 * 4
    return s
