"""« Au Veau Couché » : berceuse de la chambre d'hôtes.

Boîte à musique sur une harpe lente et une nappe tiède, en 3/4. Tout est doux ;
seule la dernière note de la reprise s'endort un peu avant d'arriver.
"""
from engine import Song, chord
from themes._kit import bars, pad

ID = 'au-veau-couche'
A = ['F', 'Am', 'Bb', 'F', 'Dm', 'Gm', 'C7', 'F']
B = ['Bb', 'C', 'Am', 'Dm', 'Gm', 'Bb', 'C7', 'F']
MEL_A = [
    [('A5', 2), ('C6', 1)], [('E5', 2), ('A5', 1)], [('D5', 1), ('F5', 1), ('Bb5', 1)], [('A5', 3)],
    [('F5', 2), ('A5', 1)], [('G5', 2), ('D5', 1)], [('E5', 1), ('G5', 1), ('Bb5', 1)], [('A5', 2), ('r', 1)],
]
MEL_B = [
    [('D6', 2), ('Bb5', 1)], [('C6', 2), ('G5', 1)], [('C6', 1), ('A5', 1), ('E5', 1)], [('F5', 3)],
    [('Bb5', 2), ('G5', 1)], [('F5', 1), ('Bb5', 1), ('D6', 1)], [('C6', 2), ('E5', 1)], [('F5?', 3)],
]


def build() -> Song:
    s = Song(tempo=72, beats_per_bar=3, seed=4)
    box = s.part('boîte à musique', 10, volume=92, pan=70, reverb=85)
    harp = s.part('harpe', 46, volume=78, pan=46, reverb=70)
    warm = s.part('nappe', 89, volume=58, pan=64, reverb=90)
    bass = s.part('contrebasse', 32, volume=62, pan=60, reverb=40)
    bar = 0
    for chords, mel in ((A, MEL_A), (B, MEL_B), (A, MEL_A)):
        bars(s, box, bar, mel, velocity=62)
        for i, sym in enumerate(chords):
            t = (bar + i) * 3
            c = chord(sym, 3)
            for k, n in enumerate((c[0], c[2], c[1] + 12, c[2], c[1], c[2])):
                harp.add(t + k * 0.5, 1.2, n, 44 + s.rng.randint(-4, 4))
            pad(s, warm, bar + i, sym, octave=3, vel=40)
            bass.add(t, 2.8, chord(sym, 2)[0], 46)
        bar += 8
    s.length = bar * 3
    return s
