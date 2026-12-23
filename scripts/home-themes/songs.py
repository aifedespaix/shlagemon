"""Cinq musiques d'accueil (menu principal) : même moteur que les thèmes de persos.

Chacune contient une fausse note écrite à la main, toujours au même endroit
(`~` fumble, `?` note qui s'affaisse), pour le côté « foireux mais stylé ».
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'character-themes'))
from engine import Song, chord, midi  # noqa: E402

KICK, SNARE, CLAP, HAT, OHAT, TOM, CRASH, COW, RIDE, LTOM = 36, 38, 39, 42, 46, 47, 49, 56, 51, 45


def put(s, part, beat, length, pitch, vel=90):
    part.add(beat, length, pitch, vel + s.rng.randint(-5, 5))


def on(bar, sections):
    """sections: list of (start, end) bars; true if bar is in one."""
    return any(a <= bar < b for a, b in sections)


def mel(s, part, bar, phrase, vel=90, shift=0):
    """phrase: [(note, beats)], must fill a bar."""
    assert abs(sum(b for _, b in phrase) - s.bpb) < 1e-6, (bar, phrase)
    s.melody(part, bar, phrase, velocity=vel, octave_shift=shift)


# --------------------------------------------------------------------------
def techno():
    """Techno Kekette : 132 bpm, acide, kick droit, 40 mesures (~73 s)."""
    s = Song(132, 4, seed=11)
    d = s.drums(volume=118, reverb=15)
    bass = s.part('acid', 38, volume=104, pan=60, reverb=10)
    arp = s.part('arp', 81, volume=82, pan=84, reverb=45)
    pad = s.part('pad', 89, volume=70, pan=50, reverb=70)
    stab = s.part('stab', 62, volume=78, pan=44, reverb=40)
    lead = s.part('lead', 80, volume=84, pan=70, reverb=50)
    prog = ['Am', 'Am', 'F', 'G']
    n = 40
    for b in range(n):
        t = b * 4
        sym = prog[b % 4]
        r = chord(sym, 2)[0]
        kick_on = not on(b, [(16, 20), (36, 40)]) or b >= 36 and False
        if on(b, [(0, 16), (20, 36)]):
            for k in range(4):
                put(s, d, t + k, .2, KICK, 112)
        if on(b, [(2, 16), (20, 36)]):
            for k in range(4):
                put(s, d, t + k + .5, .2, OHAT, 70)
        if on(b, [(4, 16), (20, 36)]):
            put(s, d, t + 1, .2, CLAP, 100); put(s, d, t + 3, .2, CLAP, 100)
        if on(b, [(8, 16), (20, 36)]):
            for k in range(8):
                put(s, d, t + k * .5 + .25 if k % 2 else t + k * .5, .1, HAT, 50)
        if b in (15, 35):  # roll
            for k in range(8):
                put(s, d, t + 2 + k * .25, .1, SNARE, 60 + k * 8)
        if b in (20, 0):
            put(s, d, t, .5, CRASH, 100)
        # acid bass 16ths
        if on(b, [(4, 16), (20, 36), (36, 40)]):
            pat = [0, 0, 12, 0, 0, 7, 0, 10, 0, 0, 12, 0, 3, 0, 7, 0]
            for k, o in enumerate(pat):
                if k % 4 == 0 and b % 2 == 1 and k == 12:
                    continue
                put(s, bass, t + k * .25, .2, r + o + 12, 96 if k % 4 == 0 else 78)
        # pad
        if on(b, [(8, 20), (28, 40)]):
            for p in chord(sym, 4):
                put(s, pad, t, 3.9, p, 64)
        if on(b, [(12, 16), (20, 36)]):
            for k in (0.75, 2.25):
                for p in chord(sym, 4):
                    put(s, stab, t + k, .3, p, 72)
        # arp
        if on(b, [(8, 16), (20, 36)]):
            ch = chord(sym, 5) + [chord(sym, 5)[0] + 12]
            seq = [0, 1, 2, 3, 2, 1, 2, 1]
            for k in range(16):
                put(s, arp, t + k * .25, .22, ch[seq[k % 8] if k % 8 < 4 or True else 0], 70)
    # lead hook (bars 24-36), le raté : "E5~" mesure 31
    hook = {
        0: [('A5', .75), ('A5', .75), ('C6', .5), ('E6', 1), ('D6', 1)],
        1: [('C6', .75), ('A5', .75), ('G5', .5), ('A5', 2)],
        2: [('F5', .75), ('A5', .75), ('C6', .5), ('F6', 1), ('E6', 1)],
        3: [('D6', .75), ('B5', .75), ('G5', .5), ('D6~', 2)],
    }
    for b in range(24, 36):
        mel(s, lead, b, hook[b % 4], 92)
    # outro : seul kick + acid, boucle propre
    s.length = n * 4
    return s


# --------------------------------------------------------------------------
def street():
    """Street Slip : boom bap 92 bpm, swing, Fm, 32 mesures (~83 s)."""
    s = Song(92, 4, seed=21)
    d = s.drums(volume=116, reverb=12)
    bass = s.part('basse', 39, volume=112, pan=60, reverb=8)
    keys = s.part('rhodes', 4, volume=88, pan=46, reverb=40)
    lead = s.part('kalimba', 108, volume=96, pan=78, reverb=45)
    vox = s.part('sample', 52, volume=62, pan=64, reverb=70)  # voix "ouh" de sample
    prog = ['Fm7', 'Db', 'Eb', 'C7']
    sw = 0.17  # swing sur les croches
    n = 32
    for b in range(n):
        t = b * 4
        sym = prog[b % 4]
        r = chord(sym, 2)[0]
        if on(b, [(0, 32)]):
            kicks = [0, 1.75, 2.5] if b % 2 == 0 else [0, 1.5, 2.75]
            for k in kicks:
                put(s, d, t + k, .2, KICK, 108)
            put(s, d, t + 1, .2, SNARE, 108); put(s, d, t + 3, .2, SNARE, 108)
        if on(b, [(2, 32)]):
            for k in range(8):
                put(s, d, t + k * .5 + (sw if k % 2 else 0), .1, HAT, 52 + (14 if k % 2 == 0 else 0))
        if b % 8 == 7:
            put(s, d, t + 3.5, .2, SNARE, 90); put(s, d, t + 3.75, .2, SNARE, 100)
        # basse
        if on(b, [(4, 32)]):
            put(s, bass, t, 1.2, r + 12, 100)
            put(s, bass, t + 1.75, .5, r + 12, 88)
            put(s, bass, t + 2.5, 1.2, r + 19 if b % 2 else r + 12, 92)
        # rhodes
        if on(b, [(0, 32)]):
            for p in chord(sym, 3):
                put(s, keys, t, 1.4, p, 70); put(s, keys, t + 2 + sw, 1.2, p, 62)
        # voix sample
        if on(b, [(12, 16), (24, 28)]):
            for p in chord(sym, 4)[:3]:
                put(s, vox, t, 3.9, p, 58)
    L = [
        [('C6', .5), ('r', .5), ('Ab5', 1), ('G5', .5), ('Ab5', .5), ('C6', 1)],
        [('Db6', 1), ('C6', .5), ('Ab5', .5), ('F5', 2)],
        [('Eb6', .5), ('r', .5), ('Bb5', 1), ('G5', .5), ('Bb5', .5), ('Eb6', 1)],
        [('E6', 1), ('C6', 1), ('G5', 1), ('E5~', 1)],
    ]
    for b in range(8, 32):
        if b % 8 < 6 or b % 8 == 7 and False:
            mel(s, lead, b, L[b % 4], 92)
    s.length = n * 4
    return s


# --------------------------------------------------------------------------
def punk():
    """Post-punk de Slip : 148 bpm, basse en avant, guitare nerveuse, 44 mesures (~71 s)."""
    s = Song(148, 4, seed=31)
    d = s.drums(volume=118, reverb=18)
    bass = s.part('basse', 34, volume=118, pan=58, reverb=12)
    gtr = s.part('guitare claire', 28, volume=90, pan=88, reverb=55)
    dist = s.part('guitare sale', 30, volume=84, pan=36, reverb=30)
    voice = s.part('orgue', 18, volume=62, pan=64, reverb=60)
    prog = ['Em', 'Em', 'C', 'D']
    n = 44
    verse = [(4, 20), (28, 44)]
    chorus = [(20, 28)]
    for b in range(n):
        t = b * 4
        sym = prog[b % 4]
        r = chord(sym, 2)[0]
        if b >= 2:
            for k in range(4):
                put(s, d, t + k, .2, KICK if k in (0,) or (k == 2 and b % 2) else SNARE if False else KICK, 100) if k in (0, 2) else None
            put(s, d, t + 1, .2, SNARE, 106); put(s, d, t + 3, .2, SNARE, 106)
        if on(b, [(2, 20)]):
            for k in range(8):
                put(s, d, t + k * .5, .1, HAT, 62)
        if on(b, chorus + [(28, 44)]):
            for k in range(4):
                put(s, d, t + k, .2, RIDE, 70)
            put(s, d, t + 3.5, .3, LTOM, 90)
        if b % 8 == 7 and b < 40:
            for k in range(4):
                put(s, d, t + 3 + k * .25, .1, LTOM, 80 + k * 10)
        if b % 8 == 0 and b > 0:
            put(s, d, t, .6, CRASH, 100)
        # basse en croches pompées (le mélodiste, c'est elle)
        if b >= 0:
            for k in range(8):
                o = [0, 0, 12, 0, 7, 0, 12, 10][k] if sym in ('Em', 'C') else [0, 0, 12, 0, 9, 0, 12, 7][k]
                put(s, bass, t + k * .5, .45, r + 12 + o if o == 12 else r + o + 12, 96 if k % 2 == 0 else 80)
        # guitare claire : arpège chorus
        if on(b, [(4, 44)]):
            ch = chord(sym, 4)
            for k, i in enumerate([0, 1, 2, 1, 0, 1, 2, 2]):
                put(s, gtr, t + k * .5, .5, ch[i] + (12 if k % 4 == 3 else 0), 78)
        # guitare sale : power chords au refrain
        if on(b, chorus):
            c = chord(sym, 3)
            put(s, dist, t, 1.9, c[0], 100); put(s, dist, t, 1.9, c[0] + 7, 100)
            put(s, dist, t + 2, 1.9, c[0], 96); put(s, dist, t + 2, 1.9, c[0] + 7, 96)
        # orgue lugubre
        if on(b, [(12, 28)]):
            for p in chord(sym, 4):
                put(s, voice, t, 3.9, p, 50)
    # riff angulaire d'intro (bars 0-4) + raté : la fausse note de la 3e boucle
    R = [
        [('E5', .5), ('r', .5), ('E5', .5), ('G5', .5), ('B5', 1), ('A5', 1)],
        [('E5', .5), ('r', .5), ('F#5', .5), ('G5', .5), ('E6', 1), ('D6', 1)],
        [('C6', 1), ('G5', .5), ('E5', .5), ('G5', 1), ('C6', 1)],
        [('D6', 1), ('A5', .5), ('F#5', .5), ('A5', 1), ('C#6?', 1)],
    ]
    for b in list(range(0, 4)) + list(range(36, 44)):
        mel(s, dist, b, R[b % 4], 100)
    s.length = n * 4
    return s


# --------------------------------------------------------------------------
def synthwave():
    """Synthwave Nawak : 104 bpm, gated snare, Am F C G, 36 mesures (~83 s)."""
    s = Song(104, 4, seed=41)
    d = s.drums(volume=118, reverb=40)
    bass = s.part('basse', 38, volume=104, pan=60, reverb=8)
    arp = s.part('arp', 5, volume=70, pan=40, reverb=50)
    pad = s.part('pad', 91, volume=72, pan=64, reverb=80)
    pad2 = s.part('cordes', 50, volume=60, pan=90, reverb=70)
    lead = s.part('lead', 87, volume=92, pan=64, reverb=55)
    prog = ['Am', 'F', 'C', 'G']
    n = 36
    for b in range(n):
        t = b * 4
        sym = prog[b % 4]
        r = chord(sym, 2)[0]
        if on(b, [(0, 36)]) and b >= 2:
            put(s, d, t, .2, KICK, 106); put(s, d, t + 2.5, .2, KICK, 98)
            if b % 2: put(s, d, t + 3.5, .2, KICK, 90)
            put(s, d, t + 1, .3, SNARE, 112); put(s, d, t + 1, .3, CLAP, 90)
            put(s, d, t + 3, .3, SNARE, 112); put(s, d, t + 3, .3, CLAP, 90)
        if on(b, [(6, 36)]):
            for k in range(8):
                put(s, d, t + k * .5, .1, HAT if k % 2 == 0 else OHAT if False else HAT, 58 + (12 if k % 2 else 0))
        if b % 8 == 7 and b > 4:
            for k in range(8):
                put(s, d, t + 2 + k * .25, .1, TOM + 0, 70 + k * 6)
        if b % 8 == 0:
            put(s, d, t, .8, CRASH, 96)
        if b >= 4:
            for k in range(8):
                put(s, bass, t + k * .5, .45, r + 12 if k not in (3, 7) else r + 24, 98 if k % 2 == 0 else 80)
        if b >= 0:
            for p in chord(sym, 3):
                put(s, pad, t, 3.95, p, 62)
        if on(b, [(12, 36)]):
            for p in chord(sym, 4):
                put(s, pad2, t, 3.95, p, 54)
        if b >= 8:
            ch = chord(sym, 4) + [chord(sym, 4)[0] + 12]
            for k in range(16):
                put(s, arp, t + k * .25, .22, ch[[0, 1, 2, 3, 2, 1, 3, 2][k % 8]], 62)
    H = [
        [('E6', 1.5), ('D6', .5), ('C6', 1), ('A5', 1)],
        [('C6', 1), ('A5', 1), ('C6', 1), ('F6', 1)],
        [('E6', 2), ('G6', 1), ('E6', 1)],
        [('D6', 1.5), ('B5', .5), ('G5', 1), ('D6~', 1)],
    ]
    for b in range(16, 32):
        mel(s, lead, b, H[b % 4], 92)
    s.length = n * 4
    return s


# --------------------------------------------------------------------------
def eurodance():
    """Eurodance de camping : 138 bpm, major, flûte de pan + piano, 40 mesures (~70 s)."""
    s = Song(138, 4, seed=51)
    d = s.drums(volume=118, reverb=15)
    bass = s.part('basse', 38, volume=104, pan=60, reverb=8)
    piano = s.part('piano', 0, volume=96, pan=44, reverb=35)
    saw = s.part('saw', 81, volume=82, pan=84, reverb=40)
    pan = s.part('flûte de pan', 75, volume=96, pan=64, reverb=55)
    prog = ['C', 'G', 'Am', 'F']
    n = 40
    for b in range(n):
        t = b * 4
        sym = prog[b % 4]
        r = chord(sym, 2)[0]
        if b >= 2:
            for k in range(4):
                put(s, d, t + k, .2, KICK, 110)
                put(s, d, t + k + .5, .2, OHAT, 66)
            put(s, d, t + 1, .2, CLAP, 100); put(s, d, t + 3, .2, CLAP, 100)
        if on(b, [(10, 40)]):
            for k in range(16):
                put(s, d, t + k * .25, .1, HAT, 40)
        if b % 8 == 0 and b > 0:
            put(s, d, t, .8, CRASH, 100)
        if b % 8 == 7:
            for k in range(4):
                put(s, d, t + 3 + k * .25, .1, SNARE, 80 + k * 10)
        if b >= 4:
            for k in range(4):
                put(s, bass, t + k + .5, .45, r + 12, 100)
        # piano stabs (piano house)
        if b >= 4:
            for k in (0, .75, 1.5, 2.25, 3):
                for p in chord(sym, 4):
                    put(s, piano, t + k, .35, p, 78)
        if on(b, [(18, 36)]):
            ch = chord(sym, 5)
            for k in range(8):
                put(s, saw, t + k * .5, .4, ch[[0, 1, 2, 1, 0, 1, 2, 1][k]], 66)
    # le gimmick : flûte de pan, 2 mesures + refrain, avec un loupé
    P = [
        [('E5', .5), ('G5', .5), ('C6', 1), ('B5', .5), ('G5', .5), ('E5', 1)],
        [('D5', .5), ('G5', .5), ('B5', 1), ('A5', .5), ('G5', .5), ('D5', 1)],
        [('E5', .5), ('A5', .5), ('C6', 1), ('B5', .5), ('A5', .5), ('E5', 1)],
        [('F5', .5), ('A5', .5), ('C6', 1), ('A5', .5), ('F5~', .5), ('A5', 1)],
    ]
    for b in range(8, 36):
        if b % 8 < 4 or b >= 24:
            mel(s, pan, b, P[b % 4], 96)
    s.length = n * 4
    return s


# --------------------------------------------------------------------------
def sono():
    """Sono sur le balcon (Fête de la musique) : fanfare 124 bpm, do majeur, 40 mesures (~77 s).

    La flûte à bec du voisin rate sa note, et à la fin quelqu'un tape sur une casserole.
    """
    s = Song(124, 4, seed=61)
    d = s.drums(volume=116, reverb=18)
    tuba = s.part('tuba', 58, volume=112, pan=60, reverb=12)
    acc = s.part('accordeon', 21, volume=80, pan=44, reverb=30)
    brass = s.part('cuivres', 61, volume=88, pan=80, reverb=40)
    flute = s.part('flute a bec', 74, volume=92, pan=70, reverb=45)
    prog = ['C', 'F', 'G', 'C']
    n = 40
    for b in range(n):
        t = b * 4
        sym = prog[b % 4]
        r = chord(sym, 2)[0]
        if b >= 2:
            for k in range(4):
                put(s, d, t + k, .2, KICK, 106)
                put(s, d, t + k + .5, .2, OHAT if k % 2 else HAT, 68)
            put(s, d, t + 1, .2, CLAP, 98)
            put(s, d, t + 3, .2, CLAP, 98)
        if b % 8 == 7:
            for k in range(4):
                put(s, d, t + 3 + k * .25, .1, SNARE, 74 + k * 11)
        if b % 8 == 0 and b > 0:
            put(s, d, t, .6, CRASH, 98)
        # tuba : fondamentale sur le temps, quinte sur le suivant
        for k in range(4):
            put(s, tuba, t + k, .6, r + (7 if k % 2 else 0), 104 if k % 2 == 0 else 90)
        # accordéon : contretemps
        if b >= 2:
            for k in range(4):
                for p in chord(sym, 4):
                    put(s, acc, t + k + .5, .3, p, 68)
        # casserole des voisins sur la fin
        if b >= 36:
            for k in (0, .75, 1.5, 2.5, 3):
                put(s, d, t + k, .2, COW, 112)
    A = [
        [('E5', .5), ('G5', .5), ('C6', 1), ('B5', .5), ('C6', .5), ('G5', 1)],
        [('A5', .5), ('C6', .5), ('F6', 1), ('E6', .5), ('D6', .5), ('C6', 1)],
        [('D6', 1), ('B5', .5), ('G5', .5), ('D6', 1), ('F6', 1)],
        [('E6', 1), ('C6', 1), ('G5', .5), ('r', .5), ('C6', 1)],
    ]
    B = [
        [('G5', 1.5), ('A5', .5), ('G5', 1), ('E5', 1)],
        [('A5', 1.5), ('C6', .5), ('A5', 2)],
        [('B5', 1), ('D6', 1), ('G6', 1), ('F6', 1)],
        [('E6', 2), ('C6~', 2)],
    ]
    for bar in range(4, 12):
        mel(s, brass, bar, A[bar % 4], 94, shift=-1)
    for bar in range(12, 20):
        mel(s, flute, bar, B[bar % 4] if bar != 19 else [('E6', 2), ('F#6?', 2)], 90)
    for bar in range(20, 28):
        mel(s, brass, bar, B[bar % 4], 90, shift=-1)
    for bar in range(28, 36):
        mel(s, brass, bar, A[bar % 4], 96, shift=-1)
        mel(s, flute, bar, A[bar % 4] if bar != 35 else [('E6', 1), ('C6', 1), ('C#6!', 2)], 78)
    s.length = n * 4
    return s


TRACKS = [
    ('techno-kekette', 'Techno Kekette', techno),
    ('street-slip', 'Street Slip', street),
    ('post-punk-slip', 'Post-punk de Slip', punk),
    ('synthwave-nawak', 'Synthwave Nawak', synthwave),
    ('eurodance-camping', 'Eurodance de camping', eurodance),
]

# Jouées à l'accueil pendant une fête seulement (dossier `musics/festival`).
FESTIVAL_TRACKS = [
    ('sono-balcon', 'Sono sur le balcon', sono),
]
