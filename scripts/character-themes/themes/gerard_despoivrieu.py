"""Gérard Despoivrieu, habitué du bar : ballade de comptoir à deux heures.

6/8 chaloupé, violoncelle lyrique, basson, guitare nylon. Les notes tenues
s'affaissent et un hoquet coupe chaque refrain : plus la mélodie est belle,
plus elle penche.
"""
from engine import Song, chord
from themes._kit import bars, hit, root

ID = 'gerard-despoivrieu'

CH = ['D', 'Bm', 'G', 'A7']
MEL = [
    [('A4?', 3), ('F#4', 1), ('A4', 1), ('B4', 1)],
    [('D5?', 3), ('C#5', 1), ('B4', 1), ('A4', 1)],
    [('B4', 2), ('D5', 1), ('G5?', 3)],
    [('F#5', 2), ('E5', 2), ('r', 1), ('C#5~', 1)],  # the hiccup
]


def build() -> Song:
    s = Song(tempo=174, beats_per_bar=6, seed=3)  # beat = an eighth note
    cello = s.part('violoncelle', 42, volume=112, pan=58, reverb=60)
    bsn = s.part('basson', 70, volume=86, pan=76, reverb=45)
    gtr = s.part('guitare', 24, volume=84, pan=48, reverb=40)
    bass = s.part('contrebasse', 32, volume=100, pan=60, reverb=25)

    for cycle in range(7):
        b0 = cycle * 4
        for i, sym in enumerate(CH):
            t = (b0 + i) * 6
            c = chord(sym, 4)
            for k, idx in enumerate([0, 2, 1, 2, 1, 2]):
                hit(s, gtr, t + k, 1.1, c[idx], 64 - (k % 3) * 4)
            hit(s, bass, t, 2.8, root(sym, 2), 88)
            hit(s, bass, t + 3, 2.8, root(sym, 2) + 7, 80)
        shift = 1 if cycle in (2, 3) else 0
        bars(s, cello, b0, MEL, velocity=92, octave_shift=shift)
        if cycle in (4, 5):  # the bassoon joins a third below
            bars(s, bsn, b0, [[(n.replace('4', '3').replace('5', '4') if n != 'r' else n, b) for n, b in ph] for ph in MEL], velocity=70)
    s.length = 28 * 6
    return s
