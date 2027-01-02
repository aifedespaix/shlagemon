"""Le thème du Village F : python scripts/village-f-music/render.py [fichier.ogg]

Une marche de maquisards : guitare en pompe, contrebasse, caisse claire aux
balais, un sifflement en guise de mot de passe, puis l'accordéon qui reprend
courage. Même moteur que les thèmes de personnages ; la fausse note (`?`) est
écrite à la main.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'character-themes'))
from engine import Song, chord, render  # noqa: E402

OUT = HERE.parent.parent / 'public/audio/musics/villages/village-f.ogg'
KICK, RIM, SNARE, HAT, CRASH, TOMLO = 36, 37, 38, 42, 49, 45

A = ['Am', 'Am', 'Dm', 'Am', 'F', 'C', 'E7', 'Am']
B = ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'E7']

# Le mot de passe sifflé.
THEME = [
    [('E5', 1), ('A5', 1.5), ('B5', .5), ('C6', 1)],
    [('B5', .5), ('A5', .5), ('E5', 2), ('r', 1)],
    [('F5', 1), ('A5', 1.5), ('C6', .5), ('D6', 1)],
    [('C6', .5), ('B5', .5), ('A5', 2), ('r', 1)],
    [('A5', 1), ('C6', 1), ('F6', 1.5), ('E6', .5)],
    [('E6', 1), ('D6', .5), ('C6', .5), ('G5', 2)],
    [('G#5', 1), ('B5', 1), ('D6', 1), ('F6', 1)],
    [('E6', 2), ('A5?', 2)],
]
# Le refrain à l'accordéon : on relève la tête.
REFRAIN = [
    [('G5', 1), ('C6', 1), ('E6', 1.5), ('D6', .5)],
    [('D6', 1), ('B5', 1), ('G5', 2)],
    [('A5', 1), ('C6', 1), ('E6', 1.5), ('C6', .5)],
    [('B5', 3), ('r', 1)],
    [('C6', 1), ('F6', 1), ('A6', 1.5), ('G6', .5)],
    [('G6', 1), ('E6', 1), ('C6', 2)],
    [('D6', 1), ('F6', 1), ('E6', 1), ('D6', 1)],
    [('E6', 2), ('B5', 1), ('G#5', 1)],
]


def build() -> Song:
    s = Song(tempo=104, beats_per_bar=4, seed=7)
    whistle = s.part('sifflet', 78, volume=92, pan=70, reverb=70)
    accordion = s.part('accordéon', 21, volume=88, pan=52, reverb=45)
    guitar = s.part('guitare', 24, volume=86, pan=38, reverb=30)
    bass = s.part('contrebasse', 32, volume=108, pan=64, reverb=20)
    strings = s.part('cordes', 48, volume=56, pan=80, reverb=80)
    drums = s.drums(volume=84, reverb=35)

    def bed(bar, sym, full):
        t = bar * 4
        root = chord(sym, 2)[0]
        fifth = chord(sym, 2)[2]
        bass.add(t, .9, root, 92)
        bass.add(t + 2, .9, fifth if fifth < root + 8 else fifth - 12, 84)
        # La pompe : accord sec sur les temps faibles.
        for beat in (1, 3):
            for n in chord(sym, 3):
                guitar.add(t + beat, .45, n + 12, 58 + s.rng.randint(-5, 5))
        drums.add(t, .2, KICK, 70)
        drums.add(t + 2, .2, KICK, 62)
        for beat in (1, 3):
            drums.add(t + beat, .2, SNARE if full else RIM, 62 if full else 70)
        # Le roulement de marche, discret.
        for k, off in enumerate((3.5, 3.75)):
            if full:
                drums.add(t + off, .1, SNARE, 38 + 10 * k)

    bar = 0
    for i, sym in enumerate(['Am', 'Am', 'E7', 'E7']):
        bed(bar + i, sym, False)
    bar += 4
    for section, chords in (('a', A), ('b', B), ('c', A)):
        if section != 'a':
            drums.add(bar * 4, 1, CRASH, 58)
        for i, sym in enumerate(chords):
            bed(bar + i, sym, section != 'a')
            if section != 'a':
                for n in chord(sym, 4):
                    strings.add((bar + i) * 4, 3.9, n, 42)
        if section == 'a':
            s.melody(whistle, bar, [n for m in THEME for n in m], velocity=82)
        elif section == 'b':
            s.melody(accordion, bar, [n for m in REFRAIN for n in m], velocity=80, octave_shift=-1)
        else:
            s.melody(whistle, bar, [n for m in THEME for n in m], velocity=80)
            s.melody(accordion, bar, [n for m in THEME for n in m], velocity=62, octave_shift=-1)
        bar += 8
    # Deux toms annoncent la reprise de la boucle.
    for k in range(4):
        drums.add(bar * 4 - 1 + k * .25, .2, TOMLO, 55 + k * 8)
    s.length = bar * 4
    return s


if __name__ == '__main__':
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT
    render(build(), out)
    print(out)
