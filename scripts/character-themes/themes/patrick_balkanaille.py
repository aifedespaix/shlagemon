"""Patrick Balkanaille, patron du bar : valse musette de guinguette.

Accordéon, contrebasse, guitare pompe. Une musique « de standing » de
notable de province : propre sur elle, sûre d'elle… et l'accordéoniste
glisse quelques notes à côté, comme les comptes du patron.
"""
from engine import Song, chord, midi

ID = 'patrick-balkanaille'


def waltz(song, bar, i, sym, bass, guitar, wrong_chords=()):
    """Musette pompe: bass on 1 (root, then fifth on even bars), guitar on 2 and 3."""
    t = bar * 3
    notes = chord(sym, 2)
    root = notes[0] if i % 2 == 0 else notes[2] - 12
    bass.add(t, 0.9, root, 92 + song.rng.randint(-6, 4))
    voicing = chord(sym, 4)
    if bar in wrong_chords:  # the guitarist grabs a major third on a minor chord
        voicing = [voicing[0], voicing[1] + 1, *voicing[2:]]
    for beat in (1, 2):
        for k, n in enumerate(voicing):
            guitar.add(t + beat + k * 0.012, 0.32, n, 62 + song.rng.randint(-6, 6) - beat * 4)


def build() -> Song:
    s = Song(tempo=168, beats_per_bar=3, seed=7)
    acc = s.part('accordéon', 21, volume=108, pan=70, reverb=45)
    bass = s.part('contrebasse', 32, volume=112, pan=58, reverb=25)
    gtr = s.part('guitare', 25, volume=84, pan=40, reverb=35)

    A = ['Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am',
         'Dm', 'Dm', 'Am', 'Am', 'B7', 'E7', 'Am', 'Am']
    B = ['C', 'C', 'G7', 'G7', 'G7', 'G7', 'C', 'C',
         'F', 'F', 'C', 'A7', 'Dm', 'G7', 'C', 'E7']

    melody_a = [
        ('E5', 1), ('D#5', .5), ('E5', .5), ('C5', 1),
        ('A4', 1.5), ('B4', .5), ('C5', .5), ('D5', .5),
        ('E5', 1), ('F5', .5), ('E5', .5), ('D5', 1),
        ('B4', 2), ('G#4', 1),
        ('D5', 1), ('C#5', .5), ('D5', .5), ('B4', 1),
        ('G#4', 1.5), ('A4', .5), ('B4', .5), ('D5', .5),
        ('C5', 1), ('B4', .5), ('C5', .5), ('A4', 1),
        ('E4', 2), ('E5', .5), ('F5', .5),
        ('F5', 1), ('E5', .5), ('F5', .5), ('D5', 1),
        ('A4', 1.5), ('Bb4', .5), ('A4', .5), ('F5', .5),
        ('E5', 1), ('D#5', .5), ('E5', .5), ('C5', 1),
        ('A4', 2), ('C5', 1),
        ('D#5', 1), ('F#5', .5), ('A5', .5), ('F#5', 1),
        ('E5', 1), ('G#4', 1), ('B4', 1),
        ('A4', 1), ('C5', .5), ('E5', .5), ('A5', 1),
        ('A5', 2), ('r', 1),
    ]
    melody_b = [
        ('G5', 2), ('E5', 1),
        ('C5', 1), ('D5', .5), ('E5', .5), ('G5', 1),
        ('F5', 2), ('D5', 1),
        ('B4', 1), ('C5', .5), ('D5', .5), ('F5', 1),
        ('F5~', 1), ('E5', .5), ('F5', .5), ('G5', 1),   # fumbled
        ('D5', 2), ('B4', 1),
        ('C5', 1), ('E5', 1), ('G5', 1),
        ('C6', 2), ('r', 1),
        ('A5', 2), ('F5', 1),
        ('C5', 1), ('D5', .5), ('E5', .5), ('F5', 1),
        ('G5', 1.5), ('E5', .5), ('C5', 1),
        ('C#5', 1), ('E5', 1), ('G5', 1),
        ('F5', 2), ('A5', 1),
        ('G5', 1), ('F5', .5), ('E5', .5), ('D5', 1),
        ('C5', 1), ('G4', 1), ('E4', 1),
        ('E5?', 2.5), ('r', .5),                           # sags while held
    ]
    # second pass of A: same tune, two new accidents
    melody_a2 = list(melody_a)
    melody_a2[2] = ('E5~', .5)        # bar 1: fumbles the ornament
    melody_a2[45] = ('A5!', .5)       # bar 13: proud high note, a semitone off
    melody_a2[-2] = ('A5', 2)

    bar = 0
    # intro: bass and guitar alone, then the accordion runs up chromatically
    s.grid(bar, ['Am', 'Am', 'E7', 'E7'], waltz, bass, gtr)
    s.melody(acc, 2, [('E4', .5), ('F4', .5), ('F#4', .5), ('G4', .5), ('G#4', .5), ('A4', .5),
                      ('r', .5), ('B4', .5), ('C5', .5), ('C#5', .5), ('D5', .5), ('D#5', .5)], velocity=80)
    bar = 4
    s.grid(bar, A, waltz, bass, gtr)
    s.melody(acc, bar, melody_a)
    bar += 16
    s.grid(bar, B, waltz, bass, gtr)
    s.melody(acc, bar, melody_b, velocity=86)
    bar += 16
    s.grid(bar, A, lambda *a: waltz(*a, wrong_chords={bar + 11}), bass, gtr)
    s.melody(acc, bar, melody_a2, velocity=94)
    bar += 16
    # turnaround back to the intro for the loop
    s.grid(bar, ['E7', 'E7'], waltz, bass, gtr)
    s.melody(acc, bar, [('B4', 1), ('G#4', 1), ('E4', 1), ('D5', .5), ('C5', .5), ('B4', .5), ('G#4', .5), ('r', 1)],
             velocity=84)
    s.length = (bar + 2) * 3
    return s
