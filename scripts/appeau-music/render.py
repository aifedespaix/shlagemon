"""Les deux musiques des appeaux, avec le moteur des thèmes de personnages.

    python scripts/appeau-music/render.py

Sortie : public/audio/musics/appeaux/{palombiere,duel}.ogg (voir les
dépendances dans scripts/character-themes/render.py).
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'character-themes'))

from engine import Song, chord, render  # noqa: E402
from themes._kit import CRASH, HAT, KICK, SNARE, TOM, bars, drum_bar, fifth, hit, pad, root  # noqa: E402


def palombiere() -> Song:
    """La Palombière : valse d'affût. Accordéon de buvette, cor de chasse au
    loin, et un appeau qui répond à côté."""
    s = Song(tempo=108, beats_per_bar=3, seed=24)
    acc = s.part('accordéon', 21, volume=92, pan=54, reverb=45)
    horn = s.part('cor', 60, volume=100, pan=78, reverb=85)
    tuba = s.part('tuba', 58, volume=96, pan=60, reverb=35)
    pizz = s.part('pizzicato', 45, volume=80, pan=72, reverb=40)
    bird = s.part('appeau', 79, volume=78, pan=30, reverb=70)

    a = ['G', 'G', 'C', 'G', 'D7', 'D7', 'D7', 'G']
    b = ['Em', 'Em', 'C', 'G', 'Am', 'D7', 'G', 'D7']
    mel_a = [
        [('D5', 1), ('G5', 1), ('B5', 1)], [('A5', .5), ('G5', .5), ('D5', 2)],
        [('E5', 1), ('G5', 1), ('C6', 1)], [('B5', 2), ('G5', 1)],
        [('A5', 1), ('F#5', 1), ('D5', 1)], [('C6', 1), ('A5', 1), ('F#5', 1)],
        [('E5', .5), ('F#5', .5), ('A5', 1), ('C6', 1)], [('B5~', 1), ('G5', 2)],
    ]
    calls = [
        [('D5', 1), ('D5', .5), ('G5', 1.5)], [('B5', 3)], [('r', 3)], [('r', 3)],
        [('D5', 1), ('D5', .5), ('A5', 1.5)], [('F#5', 3)], [('r', 3)],
        [('G5', 1), ('D5', 1), ('G5!', 1)],  # le cor finit à côté
    ]
    mel_b = [
        [('G5', 2), ('B5', 1)], [('E6', 1.5), ('D6', .5), ('B5', 1)],
        [('C6', 2), ('G5', 1)], [('B5', 3)],
        [('A5', 1), ('C6', 1), ('E6', 1)], [('D6', 1), ('C6', 1), ('A5', 1)],
        [('B5', 1), ('G5', 1), ('D5', 1)], [('A5?', 2), ('r', 1)],
    ]

    def oompah(bar, sym):
        t = bar * 3
        hit(s, tuba, t, .8, root(sym) if bar % 2 == 0 else fifth(sym) - 12, 82)
        for beat in (1, 2):
            for n in chord(sym, 4)[:3]:
                hit(s, pizz, t + beat, .3, n, 58)

    for k, (grid, mel) in enumerate([(a, mel_a), (a, calls), (b, mel_b), (a, mel_a)]):
        b0 = k * 8
        for i, sym in enumerate(grid):
            oompah(b0 + i, sym)
        bars(s, horn if mel is calls else acc, b0, mel, velocity=88)
        if mel is calls:
            for i, sym in enumerate(grid):
                pad(s, acc, b0 + i, sym, octave=4, vel=40)
        if k == 3:
            bars(s, horn, b0, calls, velocity=60)
        # l'appeau répond en fin de phrase
        for off in (3, 7):
            t = (b0 + off) * 3 + 1.5
            for j, n in enumerate((88, 91, 88, 93)):
                hit(s, bird, t + j * .22, .14, n, 70)
    s.length = 32 * 3
    return s


def duel() -> Song:
    """Duel contre Zemmerde : son clavecin de documentaire (voir son thème)
    parti en charge, cordes hachées, cuivres et timbales."""
    s = Song(tempo=148, beats_per_bar=4, seed=10)
    harp = s.part('clavecin', 6, volume=110, pan=54, reverb=40)
    strings = s.part('cordes', 48, volume=88, pan=72, reverb=40)
    brass = s.part('cuivres', 61, volume=96, pan=80, reverb=50)
    bass = s.part('contrebasse', 43, volume=108, pan=60, reverb=25)
    timp = s.part('timbales', 47, volume=104, pan=64, reverb=50)
    drums = s.drums(volume=92, reverb=25)

    a = ['Dm', 'Dm', 'Gm', 'A7', 'Dm', 'Bb', 'Gm', 'A7']
    b = ['Bb', 'C', 'Dm', 'Dm', 'Gm', 'Bb', 'A7', 'A7']
    mel_a = [
        [('D5', .5), ('F5', .5), ('A5', .5), ('D6', .5), ('C6', .5), ('Bb5', .5), ('A5', 1)],
        [('D5', .5), ('F5', .5), ('A5', .5), ('F6', .5), ('E6', .5), ('D6', .5), ('A5', 1)],
        [('Bb5', 1), ('G5', .5), ('Bb5', .5), ('D6', 1), ('C6', .5), ('Bb5', .5)],
        [('C#6', 1), ('A5', 1), ('E6', 1), ('C#6', 1)],
        [('D6', 1.5), ('A5', .5), ('F5', 1), ('D5', 1)],
        [('F5', .5), ('Bb5', .5), ('D6', 1), ('F6', 1), ('D6', 1)],
        [('G5', .5), ('Bb5', .5), ('D6', 1), ('G6', 1), ('D6', 1)],
        [('E6', .5), ('C#6', .5), ('A5', .5), ('G5', .5), ('E5', 1), ('r', 1)],
    ]
    mel_b = [
        [('F5', 2), ('D5', 1), ('F5', 1)], [('G5', 2), ('E5', 1), ('G5', 1)],
        [('A5', 3), ('D6', 1)], [('A5', 2), ('r', 2)],
        [('Bb5', 2), ('G5', 1), ('Bb5', 1)], [('D6', 2), ('Bb5', 1), ('D6', 1)],
        [('E6', 1), ('C#6', 1), ('A5', 1), ('G5', 1)],
        [('A5', .5), ('B5', .5), ('C#6', .5), ('D6', .5), ('E6', 2)],
    ]

    for k, (grid, mel, lead) in enumerate([(a, mel_a, harp), (a, mel_a, harp), (b, mel_b, brass), (a, mel_a, harp)]):
        b0 = k * 8
        for i, sym in enumerate(grid):
            t = (b0 + i) * 4
            c = chord(sym, 4)
            for e in range(8):  # cordes hachées, accent sur 1 et 2 et demi
                for n in c[:3]:
                    hit(s, strings, t + e * .5, .22, n, 84 if e in (0, 3, 6) else 58)
            for e, n in enumerate([root(sym), root(sym), fifth(sym), root(sym)]):
                hit(s, bass, t + e, .7, n, 92)
            drum_bar(s, drums, b0 + i, {
                KICK: [0, 1.5, 2], SNARE: [1, 3], HAT: [x * .5 for x in range(8)],
            }, vel=78)
            if i == 7:
                drum_bar(s, drums, b0 + i, {TOM: [2, 2.5, 3, 3.25, 3.5, 3.75]}, vel=96)
                hit(s, timp, t + 2, 2, 45, 112)
            if i == 0:
                drum_bar(s, drums, b0, {CRASH: [0]}, vel=92)
                hit(s, timp, t, 1.5, 38, 112)
        bars(s, lead, b0, mel, velocity=96)
        if k == 1:
            for i, sym in enumerate(grid):
                pad(s, brass, b0 + i, sym, octave=3, vel=58)
        if k == 3:
            bars(s, brass, b0, [[(n[:-1] + str(int(n[-1]) - 1) if n != 'r' else n, d) for n, d in ph] for ph in mel_a], velocity=76)
    s.length = 32 * 4
    return s


OUT = HERE.parent.parent / 'public/audio/musics/appeaux'
for name, build in (('palombiere', palombiere), ('duel', duel)):
    print(render(build(), OUT / f'{name}.ogg'))
