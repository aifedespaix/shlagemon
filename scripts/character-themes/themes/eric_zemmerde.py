"""Éric Zemmerde, habitué du bar : clavecin de documentaire d'Histoire.

Pastiche baroque, pédant. La cadence contient une fausse note ; la fois
suivante elle revient à l'identique, plus fort, comme une preuve.
"""
from engine import Song, chord
from themes._kit import bars, hit, root

ID = 'eric-zemmerde'

CH = ['Dm', 'Gm', 'A7', 'Dm', 'Bb', 'Gm', 'A7', 'Dm']
MEL = [
    [('D5', 1), ('F5', .5), ('A5', .5), ('D6', 1), ('C6', .5), ('Bb5', .5)],
    [('A5', 1), ('G5', .5), ('F5', .5), ('G5', 1), ('Bb5', 1)],
    [('A5', 1), ('E5', .5), ('G5', .5), ('C#6', 1), ('E6', 1)],
    [('D6', 2), ('A5', 1), ('F5', 1)],
    [('Bb5', 1), ('D6', 1), ('F6', 1), ('D6', 1)],
    [('G5', 1), ('Bb5', 1), ('D6', 1), ('Bb5', 1)],
    [('C#6', 1), ('E6', 1), ('A5', .5), ('G5', .5), ('E5', 1)],
    [('D5!', 2), ('r', 2)],  # the error, which he will repeat
]


def build() -> Song:
    s = Song(tempo=112, beats_per_bar=4, seed=9)
    harp = s.part('clavecin', 6, volume=108, pan=56, reverb=50)
    pizz = s.part('pizzicato', 45, volume=96, pan=72, reverb=35)
    oboe = s.part('hautbois', 68, volume=84, pan=82, reverb=50)
    timp = s.part('timbales', 47, volume=100, pan=64, reverb=50)

    for cycle in range(3):
        b0 = cycle * 8
        for i, sym in enumerate(CH):
            t = (b0 + i) * 4
            c = chord(sym, 3)
            for k, n in enumerate([c[0], c[2], c[0] + 12, c[2]]):
                hit(s, pizz, t + k, .4, n, 80)
            for n in chord(sym, 4):
                hit(s, harp, t, .35, n, 60)
                hit(s, harp, t + 2, .35, n, 56)
        bars(s, harp, b0, MEL, velocity=90 + cycle * 4)
        if cycle > 0:
            bars(s, oboe, b0, [[(n.replace('6', '5') if n != 'r' else n, b) for n, b in ph] for ph in MEL[:4]], velocity=64)
        if cycle == 1:  # same wrong note, but louder
            hit(s, timp, (b0 + 7) * 4, 1.5, 38, 110)
        if cycle == 2:
            hit(s, timp, (b0 + 7) * 4, 1.5, 38, 124)
            hit(s, harp, (b0 + 7) * 4, 2, 63, 124)
    # coda: first four bars, then the loop
    b0 = 24
    for i, sym in enumerate(CH[:4]):
        t = (b0 + i) * 4
        c = chord(sym, 3)
        for k, n in enumerate([c[0], c[2], c[0] + 12, c[2]]):
            hit(s, pizz, t + k, .4, n, 80)
    bars(s, harp, b0, MEL[:4], velocity=98)
    s.length = 28 * 4
    return s
