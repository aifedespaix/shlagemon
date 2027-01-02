"""Les deux musiques de la douane : python scripts/douane-music/render.py [--out DIR]

`douane-guichet` : la routine, un tango d'administration (clarinette, basson,
cordes pincées, coups de caisse claire comme des tampons).
`douane-soupcon` : la dernière chance, le même motif en plus lent et en mineur
sombre, sur une horloge. Même moteur que les thèmes de personnages ; les
fausses notes (`?`, `~`) sont écrites à la main.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'character-themes'))
from engine import Song, chord, render  # noqa: E402

OUT = HERE.parent.parent / 'public/audio/musics/games'
KICK, RIM, SNARE, CLAVE, WOOD_HI, WOOD_LO, BRUSH = 36, 37, 38, 75, 76, 77, 40

# Le motif du fonctionnaire : il monte d'un air sûr de lui et retombe.
A = ['Dm', 'Dm', 'Gm', 'Dm', 'A7', 'A7', 'Dm', 'A7']
MEL_A = [
    [('D5', 1), ('F5', .5), ('A5', .5), ('G5', 1), ('F5', 1)],
    [('E5', .5), ('F5', .5), ('D5', 2), ('r', 1)],
    [('G5', 1), ('A#5', .5), ('D6', .5), ('C6', 1), ('A#5', 1)],
    [('A5', 2.5), ('r', .5), ('F5', 1)],
    [('E5', 1), ('G5', .5), ('A#5', .5), ('A5', 1), ('G5', 1)],
    [('F5', .5), ('E5', .5), ('C#5', 2), ('r', 1)],
    [('D5', .5), ('E5', .5), ('F5', .5), ('A5', .5), ('D6', 2)],
    [('C#6', 1), ('A5', 1), ('E5?', 2)],
]
B = ['F', 'C7', 'F', 'A7', 'Gm', 'Dm', 'E7', 'A7']
MEL_B = [
    [('A5', 1.5), ('G5', .5), ('F5', 1), ('C5', 1)],
    [('E5', 1), ('G5', 1), ('A#5', 2)],
    [('A5', 1.5), ('C6', .5), ('F6', 2)],
    [('E6', 1), ('C#6', 1), ('A5', 2)],
    [('D6', 1), ('A#5', 1), ('G5', 1), ('A#5', 1)],
    [('A5', 1), ('F5', 1), ('D5', 2)],
    [('G#5', 1), ('B5', 1), ('D6', 1), ('B5', 1)],
    [('C#6~', 2), ('r', 1), ('A4', 1)],
]


def flat(bars):
    return [n for bar in bars for n in bar]


def guichet() -> Song:
    s = Song(tempo=112, beats_per_bar=4, seed=11)
    clar = s.part('clarinette', 71, volume=96, pan=72, reverb=35)
    bassoon = s.part('basson', 70, volume=96, pan=50, reverb=30)
    pizz = s.part('pizzicato', 45, volume=84, pan=34, reverb=40)
    bass = s.part('contrebasse', 32, volume=106, pan=64, reverb=20)
    drums = s.drums(volume=80, reverb=30)

    def bed(bar, sym):
        t = bar * 4
        root, third, fifth = (chord(sym, 2) + [0])[:3]
        # Le pas de tango : un, (deux), trois, et le « et » du quatre.
        for beat, n, vel in ((0, root, 96), (1.5, root, 66), (2, fifth, 86), (3.5, third, 62)):
            bass.add(t + beat, .4, n, vel)
        for beat in (1, 2.5, 3):
            for n in chord(sym, 4):
                pizz.add(t + beat, .25, n, 50 + s.rng.randint(-5, 5))
        drums.add(t, .2, KICK, 58)
        drums.add(t + 2, .2, KICK, 52)
        for beat in (1, 3):
            drums.add(t + beat, .2, RIM, 66)
        drums.add(t + 3.75, .1, SNARE, 40)

    bar = 0
    for i, sym in enumerate(['Dm', 'A7']):
        bed(bar + i, sym)
    bar += 2
    for name, chords, mel, part, shift in (
        ('a', A, MEL_A, clar, 0), ('b', B, MEL_B, clar, 0), ('a2', A, MEL_A, bassoon, -2),
    ):
        for i, sym in enumerate(chords):
            bed(bar + i, sym)
        s.melody(part, bar, flat(mel), velocity=84, octave_shift=shift)
        # Fin de phrase : le coup de tampon.
        drums.add((bar + 7) * 4 + 3, .2, WOOD_LO, 100)
        bar += 8
    s.length = bar * 4
    return s


def soupcon() -> Song:
    s = Song(tempo=92, beats_per_bar=4, seed=13)
    reed = s.part('bandonéon', 23, volume=86, pan=60, reverb=55)
    cello = s.part('violoncelle', 42, volume=92, pan=46, reverb=50)
    bass = s.part('contrebasse', 32, volume=110, pan=64, reverb=25)
    trem = s.part('trémolo', 44, volume=52, pan=82, reverb=80)
    drums = s.drums(volume=84, reverb=45)
    chords = ['Dm', 'Dm', 'Gm', 'Dm', 'E7', 'A7', 'Dm', 'A7']
    bar = 0
    for loop in range(3):
        for i, sym in enumerate(chords):
            t = (bar + i) * 4
            root = chord(sym, 2)[0]
            for beat, vel in ((0, 98), (.75, 60), (2, 84), (2.75, 56)):
                bass.add(t + beat, .45, root, vel)
            # L'horloge : tic, tac, tout du long.
            for beat in range(4):
                drums.add(t + beat, .1, WOOD_HI if beat % 2 == 0 else WOOD_LO, 46)
            if loop:
                for n in chord(sym, 4):
                    trem.add(t, 3.9, n, 34 + loop * 6)
        if loop != 1:
            s.melody(cello, bar, flat(MEL_A), velocity=74, octave_shift=-2)
        if loop:
            s.melody(reed, bar, flat(MEL_A), velocity=64 if loop == 2 else 78, octave_shift=-1)
        bar += 8
    s.length = bar * 4
    return s


if __name__ == '__main__':
    out = Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else OUT
    for name, build in (('douane-guichet', guichet), ('douane-soupcon', soupcon)):
        song = build()
        render(song, out / f'{name}.ogg')
        print(name, f'{song.length * 60 / song.tempo:.1f}s')
