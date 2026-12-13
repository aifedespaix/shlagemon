"""Bernard Tapi-Vert, patron du casino de Paume : jazz de salon, swing cool.

Vibraphone, piano électrique, contrebasse qui marche, balais sur le ride.
Le standard de lounge « bien tenu »… sauf que la maison triche : la dernière
note de la première grille s'affaisse, et le pont se termine par un « ding »
de machine à sous un peu faux.
"""
from engine import Song, chord
from themes._kit import bars, hit, root

ID = 'bernard-tapi-vert'
SW = (0.667, 0.333)  # croche swinguée


def sw(a, b):
    return [(a, SW[0]), (b, SW[1])]


A = ['Dm7', 'G7', 'Cmaj7', 'Fmaj7', 'Bdim7', 'E7', 'Am7', 'Am7']
B = ['Fmaj7', 'Fmaj7', 'Em7', 'A7', 'Dm7', 'G7', 'Cmaj7', 'E7']


def mel_a(last):
    return [
        [('r', 1), *sw('D5', 'F5'), ('A5', 1), *sw('G5', 'F5')],
        [('E5', 1), *sw('D5', 'B4'), ('G4', 2)],
        [('E5', 2), ('G5', 1), ('E5', 1)],
        [*sw('A4', 'C5'), ('E5', 1), ('r', 2)],
        [('D5', 1), ('F5', 1), ('G#4', 1), ('B4', 1)],
        [*sw('B4', 'D5'), ('E5', 1), ('G#5', 1), ('r', 1)],
        [('A5', 2), *sw('G5', 'E5'), ('C5', 1)],
        last,
    ]


MEL_B = [
    [('C5', 2), ('A4', 1), ('F4', 1)],
    [('G4', 1), ('A4', 1), ('C5', 2)],
    [('B4', 2), ('G4', 1), ('E4', 1)],
    [('A4', 1), ('C#5', 1), ('E5', 2)],
    [('F5', 2), ('E5', 1), ('D5', 1)],
    [('D5', 1), ('B4', 1), ('G4', 2)],
    [('E5', 1), ('G5', 1), ('C6', 2)],
    [('B5', 1), ('G#5', 1), ('E5', 1), ('r', 1)],
]


def comp(s, ep, bass, drums, bar0, chords):
    for i, sym in enumerate(chords):
        t = (bar0 + i) * 4
        c = chord(sym, 4)
        for n in c:
            ep.add(t + 0.0, 1.3, n, 58 + s.rng.randint(-5, 5))
            ep.add(t + 2.667, 0.9, n, 52 + s.rng.randint(-5, 5))
        r = chord(sym, 2)
        walk = [r[0], r[2], r[1], r[0] + 2 if i % 2 == 0 else r[2] - 1]
        for k, n in enumerate(walk):
            hit(s, bass, t + k, 0.95, n, 86 - (k % 2) * 6)
        for b in (0, 1, 1.667, 2, 3, 3.667):  # ride swing
            hit(s, drums, t + b, 0.2, 51, 62 if b % 1 == 0 else 48)
        for b in (1, 3):
            hit(s, drums, t + b, 0.2, 44, 54)
        hit(s, drums, t, 0.2, 36, 50)
        hit(s, drums, t + 2, 0.2, 36, 40)
        hit(s, drums, t + 3.667, 0.2, 38, 28)


def build() -> Song:
    s = Song(tempo=128, beats_per_bar=4, seed=11)
    vib = s.part('vibraphone', 11, volume=108, pan=64, reverb=55)
    cel = s.part('célesta', 8, volume=70, pan=84, reverb=60)
    ep = s.part('piano électrique', 4, volume=82, pan=44, reverb=40)
    bass = s.part('contrebasse', 32, volume=104, pan=60, reverb=25)
    dr = s.drums(volume=88, reverb=25)
    sag = [('A4?', 3), ('r', 1)]  # la maison triche : la note s'affaisse
    plain = [('A4', 3), ('r', 1)]
    layout = [(A, mel_a(sag)), (A, mel_a(plain)), (B, MEL_B), (A, mel_a(plain))]
    bar = 0
    for idx, (chords, mel) in enumerate(layout):
        comp(s, ep, bass, dr, bar, chords)
        bars(s, vib, bar, mel, velocity=88)
        if idx >= 2:  # le célesta double à l'octave sur la 2e moitié
            bars(s, cel, bar, mel, velocity=56, octave_shift=1)
        bar += 8
    # « ding » de machine à sous un peu faux, sur le dernier temps
    t = (bar - 1) * 4 + 3
    for k, n in enumerate(('C7', 'E7', 'G7!')):
        from engine import midi
        cel.add(t + k * 0.25, 0.4, midi(n.replace('!', '')) + (1 if n.endswith('!') else 0), 70)
    s.length = bar * 4
    return s
