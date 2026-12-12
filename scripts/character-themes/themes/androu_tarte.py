"""Androu Tarte, roi du Bois de Bouffon : trap de salle de muscu.

Intro de piano « inspirant », puis beat lourd. Le motif ne tombe jamais sur
la note d'arrivée : la résolution est réservée aux abonnés.
"""
from engine import Song, chord
from themes._kit import bars, drum_bar, hit, pad, root, KICK, SNARE, HAT, OPEN_HAT, COWBELL

ID = 'androu-tarte'

CH = ['Dm', 'Dm', 'Bb', 'C']
HOOK = [
    [('D5', .5), ('F5', .5), ('A5', 1), ('G5', .5), ('F5', .5), ('E5', .5), ('F5', .5)],
    [('D5', .5), ('F5', .5), ('A5', 1), ('C6', 1), ('A5', 1)],
    [('Bb5', 1), ('A5', .5), ('G5', .5), ('F5', 1), ('D5', 1)],
    [('E5', 1), ('F5', .5), ('G5', .5), ('E5', 1), ('r', 1)],  # one note short of the tonic
]


def build() -> Song:
    s = Song(tempo=140, beats_per_bar=4, seed=5)
    piano = s.part('piano', 0, volume=96, pan=52, reverb=60)
    bass = s.part('808', 39, volume=118, pan=64, reverb=10)
    lead = s.part('lead', 80, volume=84, pan=76, reverb=35)
    choir = s.part('matrice', 52, volume=80, pan=64, reverb=70)
    d = s.drums(volume=100)

    # intro: the "motivational" piano, four bars, rising
    for i, sym in enumerate(CH):
        t = i * 4
        notes = chord(sym, 3)
        for k in range(8):
            hit(s, piano, t + k * .5, .6, notes[k % 3] + (12 if k > 2 else 0) + 12, 62 + i * 4 + k)
        hit(s, piano, t, 3.8, notes[0] - 12, 70)
    s.length = 16
    for cycle in range(8):
        b0 = 4 + cycle * 4
        for i, sym in enumerate(CH):
            t = (b0 + i) * 4
            hit(s, bass, t, 2.6, root(sym, 1) + 12, 110)
            hit(s, bass, t + 3, .9, root(sym, 1) + 12, 100)
            drum_bar(s, d, b0 + i, {
                KICK: [0, 2.5], SNARE: [2],
                HAT: [x * .5 for x in range(8)] + [3.25, 3.75],
                COWBELL: [1, 3] if cycle >= 2 else [],
            }, 84)
            if cycle >= 3:
                pad(s, choir, b0 + i, sym, 3, 54)
        bars(s, lead, b0, HOOK, velocity=88)
        # the hook is repeated twice a cycle, never resolved
    s.length = (4 + 8 * 4) * 4
    return s
