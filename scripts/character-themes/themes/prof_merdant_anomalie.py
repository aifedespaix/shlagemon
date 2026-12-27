"""Professeur Merdant contaminé : « La Méthode », annonce de l'épreuve finale.

Boîte à musique qui classe (les « bons » à gauche, les « autres » à droite, à un
triton près), pas cadencés étouffés, un basson pédant qui déraille et un chœur
qui s'affaisse. Lent, bizarre, pas triomphal.
"""
from engine import Song, midi
from themes._kit import KICK, TOM, bars, hit

ID = '../anomaly/merdant'

# Une case par mesure : (note de gauche, note de droite à un triton), grondement.
GRID = ['C', 'C', 'Db', 'C', 'C', 'C', 'Db', 'B']
ROOTS = {'C': 'C2', 'Db': 'Db2', 'B': 'B1'}

THEME = [
    [('C3', 1.5), ('Eb3', 0.5), ('G3', 1), ('F#3', 1)],
    [('r', 2), ('G3', 0.5), ('F#3', 0.5), ('C3', 1)],
    [('Db3', 1.5), ('F3', 0.5), ('Ab3', 1), ('G3', 1)],
    [('F#3?', 3), ('r', 1)],
    [('C3', 1.5), ('Eb3', 0.5), ('G3', 1), ('C4', 1)],
    [('B3', 1), ('Bb3', 1), ('A3', 1), ('Ab3', 1)],
    [('G3', 1.5), ('F3', 0.5), ('Db3', 2)],
    [('B2?', 3), ('C3!', 1)],
]

CHOIR = [
    [('G4?', 4)], [('F#4?', 4)], [('Ab4?', 4)], [('G4?', 4)],
    [('C5?', 4)], [('B4?', 4)], [('Ab4?', 4)], [('F#4?', 4)],
]


def build() -> Song:
    s = Song(tempo=80, beats_per_bar=4, seed=23)
    good = s.part('boîte à musique', 10, volume=92, pan=22, reverb=80)
    other = s.part('célesta', 8, volume=80, pan=106, reverb=80)
    drone = s.part('cordes graves', 49, volume=70, pan=64, reverb=60)
    low = s.part('contrebasses trémolo', 44, volume=74, pan=56, reverb=50)
    bassoon = s.part('basson', 70, volume=110, pan=60, reverb=45)
    choir = s.part('chœur', 52, volume=78, pan=70, reverb=90)
    drums = s.drums(volume=96, reverb=55)
    timp = s.part('timbales', 47, volume=100, pan=64, reverb=60)

    for pas in range(3):
        for i, cell in enumerate(GRID):
            bar = pas * 8 + i
            t = bar * 4
            up = midi('C5') + (1 if cell == 'Db' else -1 if cell == 'B' else 0)
            # Le tri : une note à gauche, sa jumelle « fausse » à droite.
            for k, step in enumerate((0, 7, 3, 7)):
                good.add(t + k, 0.45, up + step, 70 - (k % 2) * 8)
                other.add(t + k + 0.5, 0.45, up + step + 6, 54 - (k % 2) * 6)
            root = midi(ROOTS[cell])
            drone.add(t, 3.9, root, 62)
            drone.add(t, 3.9, root + 7, 48)
            if pas:
                low.add(t, 3.9, root + 12, 44 + pas * 8)
                low.add(t + 2, 1.9, root + 13, 34 + pas * 8)
            # Pas cadencés : de loin, puis de plus en plus près.
            for b in range(4):
                hit(s, drums, t + b, 0.2, KICK if b % 2 == 0 else TOM, 34 + pas * 20 + (8 if b == 0 else 0))
            if pas == 2 and i % 2 == 1:
                for k in range(4):
                    hit(s, timp, t + 3 + k * 0.25, 0.2, root, 52 + k * 12)
    bars(s, bassoon, 8, THEME, velocity=92)
    bars(s, bassoon, 16, THEME, velocity=100)
    bars(s, choir, 16, CHOIR, velocity=64)
    s.length = 24 * 4
    return s
