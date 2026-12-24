"""Les morceaux de tech house du Schlagumba.

Une machine à groove commune (kick, clap, charleys chaloupés, percussions qui
changent, fills) et, par morceau, sa basse, ses accroches et ses voix. Le
rythme évolue toutes les 4 mesures. Les mêmes évènements servent de partition
au jeu de rythme (voir charts.py) : les flèches tombent pile sur la musique.
"""
from __future__ import annotations

from synth import Track

# Forme commune, en mesures : (nom, début, longueur).
FORM = [('intro', 0, 4), ('drop', 4, 12), ('break', 16, 8), ('climax', 24, 16), ('outro', 40, 2)]
BARS = 42


def steps(pattern: str):
    """(beat, accent) des « x » et « X » d'une mesure de 16 doubles-croches."""
    return [(k / 4, c == 'X') for k, c in enumerate(pattern.replace(' ', '')) if c in 'xX']


# Boucles de percussions : une nouvelle à chaque bloc de 4 mesures.
def perc_rim(t, b, i):
    for p, a in steps('...x .... ..X. .x..' if i % 2 == 0 else '...x ..x. .... .x.X'):
        t.rim(b + p, 0.32 if a else 0.24, pitch=1650)


def perc_conga(t, b, i):
    for p, note in (((0.75, 'G3'), (1.75, 'C4'), (2.25, 'C4'), (3.5, 'G3'))
                    if i % 2 == 0 else ((0.75, 'G3'), (2.25, 'C4'), (2.75, 'A3'), (3.25, 'C4'), (3.75, 'D4'))):
        t.conga(b + p, note, 0.34, pan=0.45 if p < 2 else -0.45)


def perc_wood(t, b, i):
    for p, a in steps('..x. .x.. x..x ..x.' if i % 2 == 0 else '.x.. x..x ..x. x...'):
        t.block(b + p, 1250 if a else 880 + 370 * (p % 2 == 0.5), 0.2)


def perc_bell(t, b, i):
    for p, _ in steps('x.x. ..x. x.x. .x..' if i % 2 == 0 else 'x..x ..x. ..x. x.x.'):
        t.cowbell(b + p, 0.14)


def perc_tom(t, b, i):
    for p, pitch in ((1.75, 150), (2.75, 120), (3.25, 150), (3.75, 100)):
        if i % 2 or p > 3:
            t.tom(b + p, pitch, 0.34, pan=-0.3 if pitch > 130 else 0.3)


def perc_clave(t, b, i):
    """Clave 3-2 sur deux mesures."""
    for p in ((0, 0.75, 1.5) if i % 2 == 0 else (1.0, 2.0)):
        t.block(b + p, 2350, 0.22, pan=0.4)


def perc_snaps(t, b, i):
    for p, a in steps('.... ..x. .... ...x' if i % 2 == 0 else '.x.. .... ..x. x...'):
        t.rim(b + p, 0.3 if a else 0.24, pitch=2400, pan=0.3, dly=0.4)


PERCS = [perc_rim, perc_conga, perc_wood, perc_bell, perc_tom, perc_clave, perc_snaps]

# Charleys : (nom, motif de doubles-croches, accents) ; le motif change aussi par bloc.
HATS = {
    'shuffle': 'x.xx x.xx x.xx x.xx',
    'full': 'xxxx xxxx xxxx xxxx',
    'skip': '...x ..xx ...x .x.x',
    'gallop': '.xx. .xx. .xx. .xxx',
}


def groove(t: Track, bar: int, i: int, length: int, hats: str, percs: tuple, *,
           kick=True, clap=True, open_hat=True, ride=False, tamb=False, fill=True):
    """Une mesure de batterie. La dernière de chaque bloc de 4 se termine par un fill."""
    b = bar * 4
    last = i % 4 == 3
    big = i % 8 == 7 or i == length - 1
    if kick:
        for k in range(4):
            if fill and big and k == 3:
                continue  # le kick s'efface avant de retomber sur le 1
            t.kick(b + k)
        if fill and last and not big:
            t.kick(b + 3.75, 0.55, punch=0.7, length=0.2)
    if clap:
        t.clap(b + 1, 0.9)
        t.clap(b + 3, 0.9)
        if i % 2:
            t.snare(b + 1.75, 0.13, pitch=210)
            t.snare(b + 3.75, 0.18, pitch=230)
    if hats:
        for p, _ in steps(HATS[hats]):
            off = p % 1
            t.hat(b + p, 0.34 if off == 0.5 else 0.2 if off == 0 else 0.15,
                  pan=0.2 if off < 0.5 else 0.32)
    if open_hat:
        for k in range(4):
            t.hat(b + k + 0.5, 0.36, open_=True, pan=-0.12, decay=0.1 if i % 8 < 4 else 0.15)
    if ride:
        for k in range(8):
            t.ride(b + k / 2, 0.12 if k % 2 else 0.07)
    if tamb:
        for k in range(16):
            if k % 4 in (1, 2, 3):
                t.tambourine(b + k / 4, 0.2 if k % 4 == 2 else 0.11)
    for index in percs:
        PERCS[index](t, b, i)
    if fill and big:
        for p in (3.0, 3.25, 3.5, 3.625, 3.75, 3.875):
            t.snare(b + p, 0.2 + 0.1 * (p - 3), pitch=180 + 90 * (p - 3))
    elif fill and last:
        t.tom(b + 3.5, 160, 0.35, pan=-0.3)
        t.tom(b + 3.75, 120, 0.4, pan=0.3)


def line(t: Track, b: int, pattern, **kw):
    """Basse : liste de (beat, note, durée[, options])."""
    for p, note, d, *opt in pattern:
        t.tbass(b + p, note, d, **{**kw, **(opt[0] if opt else {})})


def buildup(t: Track, bar: int, i: int, note: str, word: str, pitch: str):
    """Les quatre dernières mesures du break : montée, roulement, voix, silence, drop."""
    b = bar * 4
    if i == 4:
        t.riser(b, 15.0, 0.34, note)
        t.roll(b + 8, 6.5, 0.4)
    if i >= 4:
        for k in range(8 if i >= 6 else 4):
            if i == 7 and k >= 6:
                break
            t.kick(b + k / (2 if i >= 6 else 1), 0.34 + 0.07 * (i - 4), punch=0.6, length=0.22)
        t.shout(b + 2, word, pitch, 0.2 + 0.04 * (i - 4))
    if i == 7:
        t.shout(b + 3.25, word, pitch, 0.4, dly=0.6)
        t.impact(b + 4, 0.8)


def frame(t: Track, name: str, bar: int, i: int):
    """Crashs d'entrée de bloc et descentes de sortie."""
    b = bar * 4
    if name in ('drop', 'climax') and i % 8 == 0:
        t.crash(b, 0.3 if i == 0 else 0.2)
    if i == 0 and name in ('break', 'outro'):
        t.impact(b, 0.45)
        t.downer(b, 6, 0.2)
    if name in ('drop', 'climax') and i % 4 == 3:
        t.downer(b + 3, 1, 0.1)


def build(t: Track, *, hats, percs, bass, hook, vocal, breakdown, intro_bass=None, riser='F3', word='hey', pitch='F3'):
    """Déroule la forme : chaque bloc de 4 mesures change batterie, basse ou accroche."""
    for name, start, length in FORM:
        for i in range(length):
            bar = start + i
            b = bar * 4
            block = i // 4
            frame(t, name, bar, i)
            if name == 'intro':
                groove(t, bar, i, length, hats[0] if i >= 2 else None, percs['intro'] if i >= 2 else (),
                       clap=i >= 2, open_hat=True, fill=i == 3)
                if intro_bass and i >= 2:
                    line(t, b, intro_bass, cutoff=120, env=300 + 500 * (i - 2))
                if i % 2 == 1:
                    t.shout(b + 3.5, word, pitch, 0.18, dly=0.5)
            elif name == 'drop':
                groove(t, bar, i, length, hats[block % len(hats)], percs['drop'][block],
                       tamb=block == 2)
                bass(t, b, i, block, False)
                hook(t, b, i, block, False)
                vocal(t, b, i, block, False)
            elif name == 'break':
                breakdown(t, b, i)
                if i < 4:
                    for k in range(8):
                        t.tambourine(b + k / 2 + 0.25, 0.12 + 0.02 * i)
                    if i % 2:
                        PERCS[percs['drop'][1][0]](t, b, i)
                buildup(t, bar, i, riser, word, pitch)
            elif name == 'climax':
                # Bloc 2 : le virage (charleys galopants, basse autrement) avant le bouquet final.
                switch = block == 2
                groove(t, bar, i, length, hats[(block + 1) % len(hats)], percs['climax'][block],
                       ride=block in (1, 3), tamb=block in (0, 3), open_hat=not switch or i % 2 == 0)
                bass(t, b, i, block, True)
                hook(t, b, i, block, True)
                vocal(t, b, i, block, True)
            else:
                groove(t, bar, i, length, hats[0], percs['intro'], clap=i == 0, fill=False)
                if i == 0 and intro_bass:
                    line(t, b, intro_bass)


# ------------------------------------------------------- 1. le classique qui roule
def caca_groove() -> Track:
    t = Track(126, BARS, seed=3, swing=0.038)
    A = [(0.5, 'F1', .2), (0.75, 'F1', .2), (1.5, 'F1', .2), (1.75, 'F2', .18, {'env': 2600}),
         (2.5, 'F1', .35), (3.25, 'Ab1', .2), (3.5, 'Bb1', .2), (3.75, 'C2', .2)]
    A2 = A[:5] + [(3.25, 'Eb2', .2), (3.5, 'C2', .18), (3.75, 'F2', .2, {'growl': .7})]
    B = [(0.5, 'F1', .45, {'growl': .65, 'decay': .14}), (1.25, 'F1', .2), (1.5, 'Ab1', .4, {'growl': .65, 'decay': .14}),
         (2.5, 'F1', .2), (2.75, 'Eb2', .2), (3.5, 'C2', .45, {'growl': .8, 'glide': 'F2', 'decay': .18})]
    stab = ('F3', 'Ab3', 'C4', 'Eb4')
    stab2 = ('Eb3', 'G3', 'Bb3', 'D4')

    def bass(t, b, i, block, climax):
        line(t, b, B if climax and block in (0, 2) else (A2 if i % 2 else A))

    def hook(t, b, i, block, climax):
        if (block >= 1 or climax) and i % 2 == 1:
            for p in (1.5, 2.25) if i % 4 == 1 else (0.75, 1.5, 3.5):
                t.chord(b + p, stab if i % 8 < 4 else stab2, 0.22, 0.22, cutoff=600, env=3600, decay=0.07, dly=0.35)
        if climax and block in (1, 3):
            for p, note in ((0, 'C5'), (0.75, 'Ab4'), (1.5, 'F4'), (2.5, 'Eb4'), (3.25, 'F4')):
                t.pluck(b + p, note, 0.19, pan=0.25, cutoff=700 + 300 * (i % 4), env=3800)

    def vocal(t, b, i, block, climax):
        if i % 4 == 0:
            t.shout(b + 3.5, 'hey', 'F3', 0.32)
        if block >= 1 and i % 4 == 2:
            t.shout(b + 1.75, 'jack', 'C3', 0.3, pan=-0.3)
        if climax and block >= 1 and i % 2 == 1:
            t.shout(b + 0.5, 'yeah', 'Eb3', 0.22, pan=0.3)
            t.shout(b + 2.75, 'jack', 'F3', 0.24, pan=-0.3)

    def breakdown(t, b, i):
        t.pad(b, stab if i % 4 < 2 else stab2, 4, 0.19, cutoff=500 + 280 * i)
        for p, note in ((0, 'C5'), (0.75, 'Ab4'), (1.5, 'F4'), (3.0, 'G4')):
            t.pluck(b + p, note, 0.1 + i * 0.014, cutoff=400, env=700 + 520 * i)
        if i in (0, 2):
            t.shout(b + 2, 'ouh', 'F3', 0.34, rev=0.6)

    build(t, hats=['shuffle', 'skip', 'full', 'gallop'],
          percs={'intro': (0,), 'drop': [(0,), (0, 1), (2, 1)], 'climax': [(1,), (1, 3), (4, 2), (0, 1, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='F3', word='hey', pitch='F3')
    return t


# ------------------------------------------------------- 2. disco filtrée
def slip_paillettes() -> Track:
    t = Track(125, BARS, seed=7, swing=0.046)
    prog = [(('D4', 'F4', 'A4', 'C5'), 'D2'), (('D4', 'F4', 'A4', 'C5'), 'D2'),
            (('B3', 'D4', 'F4', 'A4'), 'G1'), (('C4', 'E4', 'G4', 'B4'), 'C2')]

    def up(n):
        return n[:-1] + str(int(n[-1]) + 1)

    def bass(t, b, i, block, climax):
        r = prog[i % 4][1]
        if climax and block == 2:
            pattern = [(0.5, r, .18), (0.75, r, .18), (1.5, up(r), .18), (1.75, r, .18),
                       (2.5, r, .18), (2.75, up(r), .18), (3.5, r, .18), (3.75, up(r), .18)]
        else:
            pattern = [(0.5, r, .35), (1.25, up(r), .2), (1.5, up(r), .2), (2.5, r, .35), (3.25, r, .2), (3.5, up(r), .3)]
        line(t, b, pattern, env=1500, decay=.1, q=1.8, drive=2.0, gain=.6)

    def hook(t, b, i, block, climax):
        chord = prog[i % 4][0]
        sweep = 700 + 500 * (i % 8) if not climax else 2600 + 900 * (block % 2)
        pattern = 'x..x ..x. .x.. x.x.' if block % 2 == 0 else '..x. ..x. ..x. .xx.'
        for p, _ in steps(pattern):
            t.chord(b + p, chord, 0.17, 0.2, cutoff=sweep * 0.5, env=sweep, decay=0.08, detune=0.005, dly=0.18)
        if climax and block >= 1:
            tune = [(0, 'A4', .5), (0.75, 'C5', .25), (1.5, 'E5', 1.0), (3.0, 'D5', .5), (3.5, 'C5', .5)] if i % 2 == 0 \
                else [(0, 'F5', .75), (1.0, 'E5', .5), (1.75, 'D5', .25), (2.5, 'C5', 1.0)]
            for p, note, d in tune:
                t.lead(b + p, note, d * 0.9, 0.12, cutoff=3600)

    def vocal(t, b, i, block, climax):
        if i % 4 == 1:
            t.shout(b + 3.5, 'ouh', 'D4', 0.28, dly=0.5)
        if (climax or block == 2) and i % 2 == 0:
            t.shout(b + 1.75, 'yeah', 'A3', 0.24, pan=0.3)
        if climax and i % 4 == 3:
            t.shout(b + 2.0, 'hey', 'D3', 0.3)
            t.shout(b + 2.5, 'hey', 'F3', 0.3)

    def breakdown(t, b, i):
        chord = prog[i % 4][0]
        t.pad(b, chord, 4, 0.18, cutoff=800 + 320 * i)
        for p, _ in steps('x..x ..x. .x.. x.x.'):
            t.chord(b + p, chord, 0.18, 0.16, cutoff=250 * 2 ** (i * 0.55), env=600, decay=0.08, mark=i < 4)
        if i % 2 == 0:
            t.shout(b + 2.5, 'oh', 'A3', 0.3, rev=0.6)

    build(t, hats=['shuffle', 'full', 'skip', 'shuffle'],
          percs={'intro': (1,), 'drop': [(1,), (1, 3), (1, 0)], 'climax': [(1,), (1, 2), (4, 3), (1, 3, 0)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown,
          intro_bass=[(0.5, 'D2', .35), (2.5, 'D2', .35), (3.5, 'D3', .3)], riser='D3', word='ouh', pitch='A3')
    return t


# ------------------------------------------------------- 3. minimal profonde
def quatre_heures() -> Track:
    t = Track(124, BARS, seed=17, swing=0.055)
    A = [(0.5, 'C2', .3), (1.5, 'C2', .15), (2.25, 'C2', .15), (2.5, 'Eb2', .35, {'growl': .5}), (3.5, 'G1', .3)]
    B = [(0.25, 'C2', .15), (0.75, 'C2', .15), (1.5, 'Bb1', .3), (2.25, 'C2', .15), (2.75, 'F2', .2),
         (3.25, 'Eb2', .2), (3.5, 'C2', .35, {'growl': .6, 'glide': 'C3'})]
    stab = ('Eb3', 'G3', 'Bb3', 'D4')
    stab2 = ('D3', 'F3', 'Ab3', 'C4')

    def bass(t, b, i, block, climax):
        line(t, b, B if (climax and block in (1, 3)) or (not climax and block == 2) else A,
             cutoff=180, env=900, decay=.1, sub=1.25, drive=2.0)

    def hook(t, b, i, block, climax):
        chord = stab if i % 8 < 4 else stab2
        if i % 2 == 0:
            t.keys(b + 0.75, chord, 0.3, 0.34, dly=0.45)
        else:
            t.keys(b + 1.75, chord, 0.3, 0.28, dly=0.45)
            t.keys(b + 2.5, chord, 0.6, 0.24)
        if (block >= 1 or climax) and i % 4 >= 2:
            for p, note in ((0, 'G4'), (0.75, 'Bb4'), (1.5, 'C5'), (3.0, 'D5'), (3.75, 'Bb4')):
                t.pluck(b + p, note, 0.14, pan=-0.35, cutoff=500, env=2200, decay=0.05, dly=0.6)
        if climax and block >= 2 and i % 4 == 0:
            t.lead(b, 'G4', 3.0, 0.09, cutoff=2200, glide_from='C4', vib=0.01, dly=0.6)

    def vocal(t, b, i, block, climax):
        for p, a in steps('.... ...x .... ....' if i % 2 == 0 else '.... .... ..x. ....'):
            t.shout(b + p, 'tch', 'C4', 0.26, pan=0.35)
        if i % 4 == 3:
            t.shout(b + 2.5, 'go', 'G2', 0.34, dly=0.5)
        if climax and i % 4 == 1:
            t.shout(b + 3.5, 'oh', 'C3', 0.28)

    def breakdown(t, b, i):
        t.pad(b, stab if i % 4 < 2 else stab2, 4, 0.22, cutoff=600 + 250 * i)
        t.keys(b + 0.75, stab, 0.5, 0.3, rev=0.6, dly=0.5)
        if i < 4:
            line(t, b, [(0, 'C2', 2.5)], env=200 + 250 * i, decay=.6, role='none')
        for p, note in ((1.5, 'C5'), (3.0, 'D5')):
            t.pluck(b + p, note, 0.16, cutoff=600, env=2600, decay=0.08, dly=0.6)
        if i in (1, 3):
            t.shout(b + 2, 'go', 'G2', 0.3, rev=0.6, dly=0.6)

    build(t, hats=['skip', 'shuffle', 'gallop', 'full'],
          percs={'intro': (2,), 'drop': [(2,), (2, 0), (2, 1)], 'climax': [(2,), (2, 1), (0, 4), (2, 1, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='C3', word='go', pitch='G2')
    return t


# ------------------------------------------------------- 4. à l'orgue, le final
def derniere_boule() -> Track:
    t = Track(127, BARS, seed=29, swing=0.03)
    prog = [(('A3', 'C4', 'E4', 'G4'), 'A1'), (('A3', 'C4', 'E4', 'G4'), 'A1'),
            (('F3', 'A3', 'C4', 'E4'), 'F1'), (('G3', 'B3', 'D4', 'F4'), 'G1')]

    def up(n):
        return n[:-1] + str(int(n[-1]) + 1)

    def bass(t, b, i, block, climax):
        r = prog[i % 4][1]
        if climax and block == 2:
            pattern = [(0.5, r, .45, {'growl': .7, 'decay': .16}), (1.5, r, .45, {'growl': .7, 'decay': .16}),
                       (2.5, r, .2), (2.75, up(r), .2), (3.5, up(r), .4, {'growl': .8})]
        else:
            pattern = [(0.5, r, .22), (0.75, r, .18), (1.5, r, .22), (2.25, up(r), .18), (2.5, r, .22), (3.5, r, .22), (3.75, up(r), .18)]
        line(t, b, pattern)

    def hook(t, b, i, block, climax):
        chord = prog[i % 4][0]
        rhythm = [(0, .5), (0.75, .4), (1.5, .75), (2.75, .4), (3.5, .45)] if block % 2 == 0 and climax \
            else [(0.5, .3), (1.25, .3), (2.5, .3), (3.25, .3)] if block == 1 and not climax \
            else [(0, .4), (0.75, .4), (1.5, .6)]
        for p, d in rhythm:
            t.organ(b + p, chord, d, 0.34)
        if climax and block in (1, 3):
            tune = [(0, 'E5', .75), (0.75, 'E5', .75), (1.5, 'D5', .5), (2.0, 'C5', 1.0), (3.0, 'B4', .5), (3.5, 'C5', .5)] if i % 2 == 0 \
                else [(0, 'A4', 1.5), (1.5, 'C5', .5), (2.0, 'D5', .5), (2.5, 'E5', 1.5)]
            for p, note, d in tune:
                t.lead(b + p, note, d * 0.9, 0.14, cutoff=4800)

    def vocal(t, b, i, block, climax):
        if i % 4 == 0:
            t.shout(b + 2.5, 'yeah', 'A3', 0.3, dly=0.5)
        if i % 4 == 2 and (climax or block >= 1):
            t.shout(b + 3.5, 'hey', 'E3', 0.3)
        if climax and block == 3 and i % 2 == 1:
            t.shout(b + 1.5, 'oh', 'C4', 0.26, pan=-0.3)
            t.shout(b + 2.0, 'oh', 'D4', 0.26, pan=0.3)

    def breakdown(t, b, i):
        chord = prog[i % 4][0]
        t.pad(b, chord, 4, 0.22, cutoff=700 + 350 * i)
        for p, d in ((0, .6), (0.75, .6), (1.5, 1.2), (3.0, .5)):
            t.organ(b + p, chord, d, 0.2 + 0.02 * i, rev=0.6)
        if i >= 4:
            for p, note in ((0, 'E5'), (1.0, 'D5'), (2.0, 'C5'), (3.0, 'B4')):
                t.pluck(b + p, note, 0.17, cutoff=1500, env=3500, decay=0.12, length=0.7)
        if i in (0, 2):
            t.shout(b + 2, 'yeah', 'A3', 0.32, rev=0.6, dly=0.6)

    build(t, hats=['shuffle', 'full', 'gallop', 'full'],
          percs={'intro': (0,), 'drop': [(0,), (0, 3), (1, 0)], 'climax': [(1,), (1, 3), (4, 2), (0, 1, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown,
          intro_bass=[(0.5, 'A1', .25), (1.5, 'A1', .25), (2.5, 'A1', .25), (3.5, 'A2', .25)], riser='A3', word='yeah', pitch='A3')
    return t


# ------------------------------------------------------- 5. tech house acide
def reflux_gastrique() -> Track:
    t = Track(126, BARS, seed=11, swing=0.034)
    A = [(0.5, 'A1', .4), (1.5, 'A1', .2), (1.75, 'A1', .15), (2.5, 'A1', .4), (3.5, 'G1', .2), (3.75, 'A1', .2)]
    notes = {
        'a': [(0, 'A2', 1, 0), (3, 'A2', 0, 0), (6, 'C3', 1, 1), (7, 'A2', 0, 0), (10, 'E3', 1, 0), (11, 'A2', 0, 0), (14, 'G2', 0, 1), (15, 'A2', 1, 0)],
        'b': [(0, 'A2', 0, 0), (2, 'A3', 1, 1), (3, 'G3', 0, 0), (5, 'A2', 0, 0), (6, 'D#3', 1, 1), (7, 'E3', 0, 0),
              (8, 'A2', 1, 0), (10, 'C3', 0, 1), (11, 'D3', 0, 0), (13, 'A3', 1, 0), (14, 'G3', 0, 1), (15, 'E3', 0, 0)],
    }

    def bass(t, b, i, block, climax):
        line(t, b, A, cutoff=150, env=800, decay=.07, sub=1.2, drive=2.2, role='bass')

    def hook(t, b, i, block, climax):
        if i % 4:
            return
        phrase = []
        for k in range(4):
            key = 'b' if (climax and (block % 2 or k % 2)) or k == 3 else 'a'
            phrase += [(k * 16 + p, n, a, s) for p, n, a, s in notes[key]]
        low, high = ((300, 900), (500, 1500), (800, 2400))[block] if not climax \
            else ((700, 2000), (1200, 2800), (350, 1100), (1500, 3400))[block]
        t.acid(phrase, b, lambda beat: low + (high - low) * ((beat - b) / 16), res=0.9 if climax else 0.85, gain=0.24)

    def vocal(t, b, i, block, climax):
        if i % 4 == 2:
            t.shout(b + 3.5, 'jack', 'A2', 0.34, dly=0.45)
        if climax and i % 2 == 0:
            t.shout(b + 1.5, 'go', 'E3', 0.22, pan=0.35)
        if climax and i % 8 == 7:
            for k in range(4):
                t.shout(b + 2 + k / 2, 'jack', 'A2', 0.26, pan=(-1) ** k * 0.4)

    def breakdown(t, b, i):
        t.pad(b, ('A2', 'E3', 'C4', 'G4'), 4, 0.17, cutoff=600 + 240 * i)
        if i % 4 == 0:
            phrase = [(k * 16 + p, n, a, s) for k in range(4) for p, n, a, s in notes['a' if i == 0 else 'b']]
            t.acid(phrase, b, lambda beat: (220 if i == 0 else 320) * 2 ** ((beat - b) / (9 if i else 14)), res=0.9, gain=0.2)
        if i in (1, 3):
            t.shout(b + 2, 'jack', 'A2', 0.3, rev=0.6, dly=0.6)

    build(t, hats=['gallop', 'shuffle', 'full', 'skip'],
          percs={'intro': (3,), 'drop': [(0,), (0, 3), (4, 0)], 'climax': [(1,), (1, 3), (2, 4), (1, 0, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='A3', word='jack', pitch='A2')
    return t


# ------------------------------------------------------- 6. sombre et lourde
def marteau_piqueur() -> Track:
    t = Track(128, BARS, seed=23, swing=0.025)
    A = [(0.25, 'E1', .15), (0.5, 'E1', .3, {'growl': .55}), (1.5, 'E1', .3, {'growl': .55}), (2.25, 'E1', .15),
         (2.5, 'G1', .3, {'growl': .6}), (3.25, 'E1', .15), (3.5, 'D2', .35, {'growl': .8, 'glide': 'E2'})]
    B = [(0.5, 'E1', .2), (0.75, 'E2', .15), (1.25, 'E1', .15), (1.5, 'E1', .2), (1.75, 'F1', .2),
         (2.5, 'E1', .2), (2.75, 'E2', .15), (3.5, 'Bb1', .45, {'growl': .9, 'decay': .2, 'glide': 'E2'})]
    stab = ('E3', 'G3', 'B3', 'D4')
    stab_b = ('F3', 'A3', 'C4', 'E4')

    def bass(t, b, i, block, climax):
        line(t, b, B if (climax and block in (1, 2)) or (not climax and i % 4 == 3) else A, drive=3.2, cutoff=200)

    def hook(t, b, i, block, climax):
        if i % 2 == 0:
            for p in (1.5,) if block == 0 and not climax else (0.75, 1.5):
                t.chord(b + p, stab, 0.3, 0.2, cutoff=500, env=3800, decay=0.09, detune=0.016, rev=0.4, dly=0.35)
        elif i % 4 == 3:
            t.chord(b + 2.5, stab_b, 0.8, 0.18, cutoff=800, env=3200, decay=0.3, detune=0.016, rev=0.5)
        if (climax and block >= 1) or (not climax and block == 2):
            seq = ['E4', 'E4', 'B4', 'E4', 'G4', 'E4', 'D5', 'B4']
            for p, _ in steps('..x. x.x. ..x. x.xx'):
                k = int(p * 4)
                t.pluck(b + p, seq[(k + i) % 8], 0.14, pan=0.35 if k % 2 else -0.35,
                        cutoff=500 + 450 * (i % 4), env=2600, decay=0.035, length=0.15, dly=0.3, role='lead')

    def vocal(t, b, i, block, climax):
        if i % 4 == 1:
            t.shout(b + 3.5, 'go', 'E2', 0.34)
        if climax and i % 4 == 0:
            t.shout(b + 1.5, 'hey', 'E3', 0.34, rev=0.45)
        if climax and block >= 2 and i % 2 == 1:
            t.shout(b + 0.75, 'jack', 'E2', 0.28, pan=-0.3)
            t.shout(b + 2.75, 'tch', 'E4', 0.24, pan=0.3)

    def breakdown(t, b, i):
        t.pad(b, ('E2', 'B2', 'G3', 'F#4'), 4, 0.2, cutoff=400 + 320 * i)
        for k in range(16):
            t.pluck(b + k / 4, ('E4', 'E4', 'B4', 'E4', 'G4', 'E4', 'D5', 'B4')[k % 8], 0.05 + i * 0.012,
                    cutoff=200 * 2 ** (i * 0.55), env=900, length=0.15, role='lead' if k % 4 == 0 else 'none')
        if i in (0, 2):
            t.lead(b + 1, 'B4', 2.5, 0.12, glide_from='E4', vib=0.01)
            t.shout(b + 3, 'go', 'E2', 0.34, rev=0.6, dly=0.6)

    build(t, hats=['full', 'skip', 'shuffle', 'gallop'],
          percs={'intro': (4,), 'drop': [(0,), (0, 4), (2, 4)], 'climax': [(3,), (1, 4), (2, 0), (1, 3, 4)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='E3', word='go', pitch='E2')
    return t


def octave(note: str, by: int = 1) -> str:
    return note[:-1] + str(int(note[-1]) + by)


# ------------------------------------------------------- 7. roulante et sautillante
def kebab() -> Track:
    t = Track(126, BARS, seed=41, swing=0.042)
    A = [(0.5, 'G1', .2), (1.25, 'G1', .15), (1.5, 'G2', .15, {'env': 2800}), (2.25, 'G1', .15),
         (2.5, 'Bb1', .3), (3.5, 'D2', .2), (3.75, 'F2', .18)]
    B = [(0.25, 'G1', .15), (0.5, 'G2', .15), (1.5, 'G1', .35, {'growl': .6}), (2.25, 'C2', .15), (2.5, 'C3', .15),
         (3.25, 'Bb1', .2), (3.5, 'F1', .4, {'growl': .7, 'glide': 'F2'})]
    stab = ('G3', 'Bb3', 'D4', 'F4')
    stab2 = ('F3', 'A3', 'C4', 'Eb4')

    def bass(t, b, i, block, climax):
        line(t, b, B if (climax and block % 2 == 0) or (not climax and block == 2) else A, q=2.8)

    def hook(t, b, i, block, climax):
        phrase = [(0, 'D5'), (0.75, 'G4'), (1.75, 'Bb4'), (2.5, 'C5'), (3.25, 'D5')] if i % 2 == 0 \
            else [(0.5, 'F5'), (1.25, 'D5'), (2.0, 'C5'), (3.0, 'Bb4'), (3.5, 'G4')]
        if block >= 1 or climax:
            for p, note in phrase:
                t.marimba(b + p, note, 0.22 if climax else 0.17, pan=0.3 if p % 1 else -0.3)
        if i % 4 >= 2:
            t.chord(b + 1.5, stab if i % 8 < 4 else stab2, 0.2, 0.2, cutoff=600, env=3400, decay=0.07, dly=0.35)
        if climax and block == 3:
            t.chord(b + 3.25, stab, 0.3, 0.18, cutoff=900, env=3400, decay=0.1, dly=0.4)

    def vocal(t, b, i, block, climax):
        if i % 4 == 0:
            t.shout(b + 1.75, 'hey', 'G3', 0.3)
        if i % 4 == 3 and (block >= 1 or climax):
            t.shout(b + 2.5, 'go', 'D3', 0.28, pan=-0.3)
            t.shout(b + 3.0, 'go', 'F3', 0.28, pan=0.3)
        if climax and i % 2 == 1:
            t.shout(b + 0.5, 'tch', 'D4', 0.24, pan=0.35)

    def breakdown(t, b, i):
        t.pad(b, stab if i % 4 < 2 else stab2, 4, 0.19, cutoff=500 + 300 * i)
        for p, note in ((0, 'D5'), (0.75, 'G4'), (1.75, 'Bb4'), (2.5, 'C5'), (3.25, 'D5')):
            t.marimba(b + p, note, 0.14 + 0.014 * i, dly=0.65)
        if i in (0, 2):
            t.shout(b + 2, 'yeah', 'G3', 0.32, rev=0.6, dly=0.55)

    build(t, hats=['gallop', 'shuffle', 'skip', 'full'],
          percs={'intro': (1,), 'drop': [(1,), (1, 2), (0, 5)], 'climax': [(5,), (1, 3), (2, 5), (1, 3, 5)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='G3', word='hey', pitch='G3')
    return t


# ------------------------------------------------------- 8. profonde et chantée
def videur() -> Track:
    t = Track(123, BARS, seed=53, swing=0.052)
    prog = [(('Bb3', 'Db4', 'F4', 'Ab4', 'C5'), 'Bb1'), (('Bb3', 'Db4', 'F4', 'Ab4'), 'Bb1'),
            (('Gb3', 'Bb3', 'Db4', 'F4'), 'Gb1'), (('Ab3', 'C4', 'Eb4', 'G4'), 'Ab1')]

    def bass(t, b, i, block, climax):
        r = prog[i % 4][1]
        pattern = [(0.5, r, .4), (1.5, r, .2), (2.25, octave(r), .2), (2.5, r, .3), (3.5, r, .4)]
        if climax and block >= 2:
            pattern = [(0.5, r, .25), (0.75, r, .15), (1.5, octave(r), .4, {'growl': .55}), (2.5, r, .25),
                       (3.25, r, .15), (3.5, octave(r), .3, {'growl': .6})]
        line(t, b, pattern, cutoff=170, env=1000, decay=.11, sub=1.25, drive=2.0)

    def hook(t, b, i, block, climax):
        chord = prog[i % 4][0]
        for p, d in (((0.75, .35), (2.5, .7)) if block % 2 == 0 else ((0, .25), (0.75, .25), (1.5, .4), (3.25, .4))):
            t.keys(b + p, chord, d, 0.34, dly=0.4)
        if climax and block >= 1:
            tune = [(0.5, 'F5', .75), (1.5, 'Eb5', .5), (2.0, 'Db5', 1.0), (3.5, 'C5', .5)] if i % 2 == 0 \
                else [(0.5, 'Ab4', .5), (1.0, 'Bb4', .5), (1.75, 'Db5', 1.25)]
            for p, note, d in tune:
                t.lead(b + p, note, d, 0.11, cutoff=2600, vib=0.012, dly=0.55)

    def vocal(t, b, i, block, climax):
        if i % 2 == 1:
            t.shout(b + 3.5, 'ouh', 'F3', 0.26, dly=0.55)
        if (block >= 1 or climax) and i % 4 == 0:
            t.shout(b + 1.5, 'oh', 'Db4', 0.28, pan=-0.3)
        if climax and i % 4 == 2:
            t.shout(b + 2.0, 'yeah', 'Bb3', 0.32, rev=0.5)

    def breakdown(t, b, i):
        chord = prog[i % 4][0]
        t.pad(b, chord, 4, 0.24, cutoff=600 + 260 * i)
        t.keys(b, chord, 1.5, 0.3, rev=0.7, dly=0.5)
        for p, note in ((1.5, 'F5'), (2.5, 'Eb5'), (3.25, 'Db5')):
            t.pluck(b + p, note, 0.15, cutoff=700, env=2600, decay=0.1, length=0.6, dly=0.6)
        if i % 2 == 0:
            t.shout(b + 2, 'oh', 'F3', 0.34, rev=0.7, dly=0.6)

    build(t, hats=['shuffle', 'skip', 'shuffle', 'full'],
          percs={'intro': (0,), 'drop': [(0,), (0, 1), (2, 6)], 'climax': [(6,), (0, 1), (1, 2), (0, 1, 6)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown,
          intro_bass=[(0.5, 'Bb1', .4), (2.5, 'Bb1', .3), (3.5, 'Bb1', .4)], riser='Bb3', word='oh', pitch='F3')
    return t


# ------------------------------------------------------- 9. grosse basse
def parking() -> Track:
    t = Track(127, BARS, seed=67, swing=0.03)
    A = [(0.5, 'C2', .35, {'growl': .8}), (1.5, 'C2', .35, {'growl': .8}), (2.25, 'C1', .15), (2.5, 'Eb2', .35, {'growl': .85}),
         (3.5, 'C2', .15), (3.75, 'Bb1', .18, {'growl': .6})]
    B = [(0.25, 'C2', .2, {'growl': .9}), (0.75, 'C2', .2, {'growl': .9}), (1.5, 'G1', .5, {'growl': .9, 'decay': .22, 'glide': 'G2'}),
         (2.5, 'C2', .2), (2.75, 'C3', .15, {'env': 3000}), (3.25, 'F2', .2, {'growl': .7}), (3.5, 'Eb2', .35, {'growl': .9, 'decay': .2})]
    stab = ('C4', 'Eb4', 'G4')

    def bass(t, b, i, block, climax):
        switch = (climax and block in (1, 3)) or (not climax and i % 4 == 3)
        line(t, b, B if switch else A, drive=3.0, cutoff=210, env=2300, decay=.1, q=3.0)

    def hook(t, b, i, block, climax):
        if block >= 1 or climax:
            for p, _ in steps('.... ..x. ...x ....' if i % 2 == 0 else '..x. .... x..x ....'):
                t.chord(b + p, stab, 0.18, 0.2, cutoff=900, env=4200, decay=0.05, detune=0.012, dly=0.3)
        if climax and block >= 2:
            for p, note in ((0, 'G5'), (0.5, 'Eb5'), (1.75, 'C5'), (3.0, 'F5')):
                t.pluck(b + p, note, 0.14, pan=-0.3, cutoff=800, env=3000, decay=0.04, dly=0.5)

    def vocal(t, b, i, block, climax):
        if i % 2 == 0:
            t.shout(b + 3.75, 'jack', 'C3', 0.28)
        if i % 4 == 1:
            t.shout(b + 2.0, 'yeah', 'G2', 0.34, dly=0.4)
        if climax and i % 8 >= 6:
            for k in range(4):
                t.shout(b + k + 0.5, 'go', 'C3' if k < 2 else 'Eb3', 0.24, pan=(-1) ** k * 0.35)

    def breakdown(t, b, i):
        t.pad(b, ('C3', 'G3', 'Bb3', 'Eb4'), 4, 0.2, cutoff=450 + 300 * i)
        for p, note in ((0, 'C5'), (1.5, 'Eb5'), (2.25, 'G5'), (3.0, 'F5')):
            t.pluck(b + p, note, 0.1 + 0.014 * i, cutoff=300, env=600 + 500 * i, dly=0.55)
        if i < 4:
            t.tbass(b + 2.5, 'C2', 0.9, gain=0.34, growl=.9, env=300 + 400 * i, decay=.4, role='none')
        if i in (1, 3):
            t.shout(b + 2, 'jack', 'C3', 0.34, rev=0.6, dly=0.6)

    build(t, hats=['full', 'gallop', 'shuffle', 'skip'],
          percs={'intro': (4,), 'drop': [(0,), (0, 4), (2, 0)], 'climax': [(3,), (4, 2), (0, 3), (4, 2, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='C3', word='jack', pitch='C3')
    return t


# ------------------------------------------------------- 10. percussions latines
def sueur() -> Track:
    t = Track(125, BARS, seed=71, swing=0.035)
    A = [(0.75, 'D2', .2), (1.5, 'D2', .35), (2.75, 'A1', .2), (3.5, 'C2', .25), (3.75, 'D2', .15)]
    B = [(0.5, 'D2', .2), (0.75, 'D3', .15), (1.75, 'F2', .2), (2.5, 'G2', .35), (3.25, 'F2', .15), (3.5, 'D2', .35, {'growl': .6})]
    stab = ('D4', 'F4', 'A4', 'C5')
    stab2 = ('G3', 'B3', 'D4', 'F4')

    def bass(t, b, i, block, climax):
        line(t, b, B if (climax and block != 1) else A, cutoff=260, env=1700, q=2.0)

    def hook(t, b, i, block, climax):
        chord = stab if i % 4 < 2 else stab2
        for p, _ in steps('...x ..x. ...x ..x.' if block % 2 == 0 else 'x..x ..x. ..x. ....'):
            t.organ(b + p, chord, 0.22, 0.27)
        if (climax or block == 2) and i % 2 == 1:
            for p, note in ((0, 'A5'), (0.5, 'G5'), (0.75, 'F5'), (1.5, 'D5'), (2.25, 'C5'), (3.0, 'D5')):
                t.marimba(b + p, note, 0.18, pan=0.35)
        if climax and block == 3 and i % 2 == 0:
            t.lead(b + 0.5, 'D5', 2.5, 0.12, cutoff=4200, glide_from='A4', vib=0.012)

    def vocal(t, b, i, block, climax):
        if i % 4 == 2:
            for k, note in enumerate(('A3', 'A3', 'C4')):
                t.shout(b + 2.5 + k * 0.5, 'hey', note, 0.24, pan=(k - 1) * 0.35)
        if i % 4 == 0:
            t.shout(b + 3.5, 'ouh', 'D4', 0.28, dly=0.45)
        for p, _ in steps('.x.. .... .x.. ....'):
            if climax:
                t.shout(b + p, 'tch', 'E4', 0.2, pan=-0.35)

    def breakdown(t, b, i):
        chord = stab if i % 4 < 2 else stab2
        t.pad(b, chord, 4, 0.17, cutoff=700 + 260 * i)
        for p, _ in steps('x..x ..x. ..x. x...'):
            t.organ(b + p, chord, 0.3, 0.14 + 0.014 * i, rev=0.5)
        PERCS[1](t, b, i)
        PERCS[5](t, b, i)
        if i in (1, 3):
            t.shout(b + 2, 'hey', 'D3', 0.32, rev=0.6, dly=0.5)

    build(t, hats=['skip', 'gallop', 'shuffle', 'full'],
          percs={'intro': (1, 5), 'drop': [(1, 5), (1, 5, 3), (1, 6)], 'climax': [(1, 5), (1, 5, 4), (1, 6, 3), (1, 5, 3, 4)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='D3', word='hey', pitch='D3')
    return t


# ------------------------------------------------------- 11. hypnotique
def metro() -> Track:
    t = Track(128, BARS, seed=83, swing=0.022)
    A = [(0.5, 'F#1', .3), (1.5, 'F#1', .3), (2.5, 'F#1', .3), (3.25, 'F#1', .15), (3.5, 'A1', .15), (3.75, 'C#2', .15)]
    B = [(0.25, 'F#1', .15), (0.5, 'F#1', .2), (1.25, 'F#2', .15), (1.5, 'F#1', .2), (2.5, 'E2', .35, {'growl': .6}),
         (3.25, 'F#1', .15), (3.5, 'D2', .3, {'growl': .6})]
    seqs = [('F#4', 'C#5', 'A4', 'E5', 'C#5', 'A4', 'B4', 'C#5'), ('D4', 'A4', 'F#4', 'C#5', 'A4', 'F#4', 'G#4', 'A4')]
    pads = [('F#3', 'A3', 'C#4', 'E4'), ('D3', 'F#3', 'A3', 'C#4')]

    def arp(t, b, i, gain, cutoff, pattern='x.xx .x.x x.x. .xx.'):
        seq = seqs[(i % 8) // 4]
        for p, _ in steps(pattern):
            k = int(p * 4)
            t.pluck(b + p, seq[(k + i // 2) % 8], gain, pan=0.4 if k % 2 else -0.4, cutoff=cutoff, env=2400,
                    decay=0.05, length=0.22, dly=0.45, role='lead' if k % 2 == 0 else 'none')

    def bass(t, b, i, block, climax):
        line(t, b, B if climax and block in (0, 2) else A, cutoff=200, env=1400, sub=1.1)

    def hook(t, b, i, block, climax):
        arp(t, b, i, 0.17 if climax else 0.13, 500 + 350 * (i % 8) if not climax else 1600 + 500 * (i % 4))
        if block >= 1 or climax:
            if i % 4 == 0:
                t.pad(b, pads[(i % 8) // 4], 4, 0.13, cutoff=1500)
        if climax and block >= 2 and i % 4 == 2:
            t.lead(b, 'C#5', 3.5, 0.11, cutoff=4600, glide_from='F#4', vib=0.012, dly=0.55)

    def vocal(t, b, i, block, climax):
        if i % 8 == 3:
            t.shout(b + 3.0, 'go', 'F#2', 0.34, dly=0.55)
        if (block >= 1 or climax) and i % 2 == 0:
            t.shout(b + 1.75, 'tch', 'E4', 0.22, pan=0.35)
        if climax and i % 4 == 1:
            t.shout(b + 2.5, 'ouh', 'C#3', 0.28, rev=0.5)

    def breakdown(t, b, i):
        t.pad(b, pads[(i % 8) // 4], 4, 0.24, cutoff=500 + 330 * i)
        arp(t, b, i, 0.07 + 0.012 * i, 250 * 2 ** (i * 0.55), 'x.x. x.x. x.x. x.x.')
        if i in (0, 2):
            t.shout(b + 2, 'oh', 'C#3', 0.34, rev=0.7, dly=0.65)

    build(t, hats=['shuffle', 'full', 'skip', 'gallop'],
          percs={'intro': (2,), 'drop': [(0,), (0, 2), (6, 4)], 'climax': [(2,), (6, 0), (4, 2), (6, 2, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='F#3', word='go', pitch='F#2')
    return t


# ------------------------------------------------------- 12. piano et mains en l'air
def mousse() -> Track:
    t = Track(126, BARS, seed=97, swing=0.033)
    prog = [(('E4', 'G4', 'B4', 'D5'), 'E2'), (('C4', 'E4', 'G4', 'B4'), 'C2'),
            (('G4', 'B4', 'D5'), 'G1'), (('F#4', 'A4', 'D5'), 'D2')]

    def bass(t, b, i, block, climax):
        r = prog[i % 4][1]
        pattern = [(0.5, r, .25), (1.25, r, .15), (1.5, octave(r), .25), (2.5, r, .25), (3.25, r, .15), (3.5, octave(r), .25)]
        if climax and block == 2:
            pattern = [(0.5, r, .45, {'growl': .65}), (1.5, r, .45, {'growl': .65}), (2.5, r, .45, {'growl': .65}), (3.5, octave(r), .3)]
        line(t, b, pattern, env=1800)

    def hook(t, b, i, block, climax):
        chord = prog[i % 4][0]
        rhythm = [(0, .5), (0.75, .5), (1.5, .4), (2.25, .4), (3.0, .5), (3.5, .4)] if climax and block in (1, 3) \
            else [(0, .6), (0.75, .6), (1.5, .9), (3.5, .4)] if block % 2 == 0 else [(0.5, .3), (1.5, .3), (2.25, .3), (3.25, .5)]
        for p, d in rhythm:
            t.piano(b + p, chord, d, 0.34)
        if climax and block >= 2:
            tune = [(0, 'B5', 1.0), (1.0, 'A5', .5), (1.75, 'G5', 1.25), (3.25, 'A5', .5)] if i % 2 == 0 \
                else [(0, 'D5', .75), (0.75, 'E5', .75), (1.5, 'G5', 2.0)]
            for p, note, d in tune:
                t.lead(b + p, note, d * 0.9, 0.12, cutoff=5000)

    def vocal(t, b, i, block, climax):
        if i % 4 == 0:
            t.shout(b + 2.0, 'yeah', 'B3', 0.3, dly=0.5)
        if i % 4 == 2 and (block >= 1 or climax):
            t.shout(b + 3.5, 'hey', 'E3', 0.3)
        if climax and i % 2 == 1:
            t.shout(b + 2.75, 'oh', 'G3', 0.22, pan=-0.35)

    def breakdown(t, b, i):
        chord = prog[i % 4][0]
        t.pad(b, chord, 4, 0.17, cutoff=700 + 330 * i)
        rhythm = [(0, 1.4), (1.5, 1.4), (3.0, .9)] if i < 4 else [(0, .6), (0.75, .6), (1.5, .6), (2.25, .6), (3.0, .9)]
        for p, d in rhythm:
            t.piano(b + p, chord, d, 0.3 + 0.012 * i, rev=0.6, dly=0.3)
        if i in (0, 2):
            t.shout(b + 2.5, 'oh', 'B3', 0.32, rev=0.65, dly=0.6)

    build(t, hats=['shuffle', 'gallop', 'full', 'full'],
          percs={'intro': (0,), 'drop': [(0,), (0, 6), (1, 3)], 'climax': [(1,), (1, 6), (4, 2), (1, 3, 6)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown,
          intro_bass=[(0.5, 'E2', .25), (1.5, 'E2', .25), (2.5, 'E2', .25), (3.5, 'E3', .25)], riser='E3', word='yeah', pitch='B3')
    return t


# ------------------------------------------------------- 13. jackin', syncopée
def toilettes() -> Track:
    t = Track(125, BARS, seed=101, swing=0.058)
    A = [(0.5, 'A1', .25), (1.25, 'A1', .15), (1.75, 'C2', .15), (2.5, 'A1', .3), (3.25, 'G1', .15), (3.5, 'E1', .3)]
    B = [(0.25, 'A1', .15), (0.75, 'A2', .15), (1.5, 'C2', .35, {'growl': .75}), (2.25, 'D2', .15), (2.5, 'D#2', .15),
         (2.75, 'E2', .25), (3.5, 'G1', .4, {'growl': .7, 'glide': 'G2'})]
    stab = ('A3', 'C4', 'E4', 'G4')

    def bass(t, b, i, block, climax):
        line(t, b, B if i % 4 == 3 or (climax and block == 2) else A, q=2.6, env=1900)

    def hook(t, b, i, block, climax):
        for p, _ in steps('..x. .x.. ..x. .x.x' if block % 2 == 0 else 'x.x. .... .x.x ....'):
            t.chord(b + p, stab, 0.16, 0.19, cutoff=700 + 300 * (i % 4), env=2800, decay=0.045)
        if climax and block >= 1:
            for p, note in ((0, 'E5'), (0.75, 'D5'), (1.5, 'C5'), (2.5, 'A4'), (3.25, 'C5')):
                t.marimba(b + p, note, 0.17, pan=0.3)

    def vocal(t, b, i, block, climax):
        if i % 2 == 0:
            for k in range(2):
                t.shout(b + 1.5 + k * 2, 'jack', 'A2', 0.28, pan=(-1) ** k * 0.3)
        if (block >= 1 or climax) and i % 4 == 3:
            t.shout(b + 3.0, 'go', 'E3', 0.3)

    def breakdown(t, b, i):
        t.pad(b, ('A2', 'E3', 'G3', 'C4'), 4, 0.2, cutoff=500 + 280 * i)
        for k in range(8):
            t.shout(b + k / 2, 'jack' if k % 2 == 0 else 'tch', 'A2' if k % 2 == 0 else 'E4', 0.08 + 0.02 * i, pan=(-1) ** k * 0.35)

    build(t, hats=['skip', 'shuffle', 'gallop', 'full'],
          percs={'intro': (6,), 'drop': [(6,), (6, 2), (1, 5)], 'climax': [(1,), (6, 5), (0, 2), (6, 1, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='A3', word='jack', pitch='A2')
    return t


# ------------------------------------------------------- 14. funk filtré
def tournee() -> Track:
    t = Track(124, BARS, seed=113, swing=0.04)
    prog = [(('C4', 'Eb4', 'G4', 'Bb4'), 'C2'), (('C4', 'Eb4', 'G4', 'Bb4'), 'C2'),
            (('C4', 'F4', 'A4'), 'F1'), (('D4', 'F4', 'Bb4'), 'Bb1')]

    def bass(t, b, i, block, climax):
        r = prog[i % 4][1]
        pattern = [(0.5, r, .2), (0.75, octave(r), .15), (1.5, octave(r), .2), (2.25, r, .2), (2.75, r, .15), (3.5, octave(r), .25)]
        line(t, b, pattern, cutoff=300, env=2400, q=3.2, decay=.09)

    def hook(t, b, i, block, climax):
        chord = prog[i % 4][0]
        # le filtre s'ouvre sur quatre mesures puis repart
        cut = 500 + 900 * (i % 4) + (1500 if climax else 0)
        for p, _ in steps('x.xx ..x. x.x. .xx.'):
            t.chord(b + p, chord, 0.2, 0.19, cutoff=cut, env=1800, decay=0.06, detune=0.01)
        if climax and i % 2 == 1:
            for p, note in ((0, 'G5'), (0.75, 'Eb5'), (1.5, 'F5'), (2.25, 'G5'), (3.0, 'Bb5')):
                t.lead(b + p, note, 0.45, 0.1, cutoff=4200, vib=0.012)

    def vocal(t, b, i, block, climax):
        if i % 4 == 1:
            t.shout(b + 3.5, 'yeah', 'G3', 0.3)
        if i % 4 == 3:
            t.shout(b + 2.5, 'hey', 'C3', 0.28, pan=-0.3)
            t.shout(b + 3.0, 'hey', 'Eb3', 0.28, pan=0.3)
        if climax and i % 2 == 0:
            t.shout(b + 1.5, 'ouh', 'G3', 0.24, dly=0.45)

    def breakdown(t, b, i):
        chord = prog[i % 4][0]
        for p, _ in steps('x.x. x.x. x.x. x.x.'):
            t.chord(b + p, chord, 0.3, 0.13, cutoff=220 * 2 ** (i * 0.6), env=700, decay=0.1)
        t.pad(b, chord, 4, 0.16, cutoff=900 + 250 * i)
        if i in (0, 2):
            t.shout(b + 2, 'yeah', 'C3', 0.34, rev=0.65, dly=0.55)

    build(t, hats=['shuffle', 'gallop', 'full', 'skip'],
          percs={'intro': (3,), 'drop': [(1,), (1, 3), (2, 5)], 'climax': [(1,), (3, 5), (1, 6), (1, 3, 5)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown,
          intro_bass=[(0.5, 'C2', .2), (1.5, 'C3', .2), (2.5, 'C2', .2), (3.5, 'C3', .25)], riser='C3', word='yeah', pitch='G3')
    return t


# ------------------------------------------------------- 15. mélodique et planante
def gueule() -> Track:
    t = Track(122, BARS, seed=127, swing=0.02)
    prog = [(('B3', 'D4', 'F#4'), 'B1'), (('G3', 'B3', 'D4'), 'G1'), (('D4', 'F#4', 'A4'), 'D2'), (('A3', 'C#4', 'E4'), 'A1')]
    tune = ['F#5', 'D5', 'B4', 'D5', 'E5', 'D5', 'A4', 'C#5']

    def bass(t, b, i, block, climax):
        r = prog[i % 4][1]
        line(t, b, [(0.5, r, .45), (1.5, r, .45), (2.5, r, .45), (3.25, octave(r), .15), (3.5, r, .35)], cutoff=170, env=900, decay=.16, sub=1.2)

    def hook(t, b, i, block, climax):
        chord = prog[i % 4][0]
        if block >= 1 or climax:
            t.pad(b, chord, 4, 0.15, cutoff=1300 + 200 * block)
        for k, (p, _) in enumerate(steps('x..x ..x. .x.. x.x.')):
            t.pluck(b + p, tune[(k + i) % 8], 0.18 if climax else 0.13, pan=0.4 if k % 2 else -0.4,
                    cutoff=900 + 300 * block, env=2600, decay=0.07, length=0.3, dly=0.55, role='lead')
        if climax and block >= 2 and i % 2 == 0:
            t.lead(b, tune[(i * 3) % 8], 3.0, 0.12, cutoff=3800, vib=0.014, dly=0.6)

    def vocal(t, b, i, block, climax):
        if i % 4 == 2:
            t.shout(b + 3.0, 'oh', 'F#3', 0.28, rev=0.6, dly=0.6)
        if climax and i % 4 == 0:
            t.shout(b + 1.5, 'ouh', 'B3', 0.26, dly=0.5)

    def breakdown(t, b, i):
        chord = prog[i % 4][0]
        t.pad(b, chord, 4, 0.25, cutoff=600 + 350 * i)
        t.keys(b, chord, 2.0, 0.28, rev=0.75, dly=0.5)
        for k in range(8):
            t.pluck(b + k / 2, tune[(k + i) % 8], 0.07 + 0.012 * i, cutoff=300 * 2 ** (i * 0.55), env=1200, length=0.3, dly=0.6, role='lead' if k % 2 == 0 else 'none')
        if i == 2:
            t.shout(b + 2, 'oh', 'B2', 0.34, rev=0.75, dly=0.65)

    build(t, hats=['shuffle', 'skip', 'full', 'gallop'],
          percs={'intro': (0,), 'drop': [(0,), (0, 2), (6, 4)], 'climax': [(2,), (0, 3), (6, 4), (0, 2, 3)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown,
          intro_bass=[(0.5, 'B1', .45), (2.5, 'B1', .45), (3.5, 'B1', .35)], riser='B3', word='oh', pitch='F#3')
    return t


# ------------------------------------------------------- 16. tribale
def slip_mouille() -> Track:
    t = Track(127, BARS, seed=131, swing=0.028)
    A = [(0.5, 'E1', .3), (1.5, 'E1', .3), (2.25, 'E1', .15), (2.5, 'G1', .3), (3.5, 'D1', .2), (3.75, 'E1', .15)]
    B = [(0.5, 'E1', .2), (0.75, 'E2', .15), (1.25, 'E1', .15), (1.75, 'B1', .25), (2.5, 'A1', .35, {'growl': .8}), (3.5, 'G1', .35, {'growl': .8})]
    stab = ('E4', 'G4', 'B4')

    def toms(t, b, i, gain):
        for k, (p, _) in enumerate(steps('..x. .x.x ..x. x.xx')):
            t.tom(b + p, (82, 98, 123, 165)[(k + i) % 4], gain, pan=(-1) ** k * 0.4)

    def bass(t, b, i, block, climax):
        line(t, b, B if climax and block % 2 == 1 else A, drive=2.6, cutoff=190, env=1600)

    def hook(t, b, i, block, climax):
        if block >= 1 or climax:
            toms(t, b, i, 0.2 if climax else 0.15)
        if i % 4 >= 2:
            for p, _ in steps('...x ..x. .... .x..'):
                t.organ(b + p, stab, 0.2, 0.22)
        if climax and block >= 2 and i % 2 == 0:
            t.lead(b + 0.5, 'B4', 3.0, 0.12, cutoff=4400, glide_from='E4', vib=0.012, dly=0.55)

    def vocal(t, b, i, block, climax):
        if i % 2 == 1:
            for k in range(3):
                t.shout(b + 2.5 + k * 0.5, 'go', ('E2', 'G2', 'B2')[k], 0.2 + 0.04 * k, pan=(k - 1) * 0.35)
        if climax and i % 4 == 0:
            t.shout(b + 1.5, 'hey', 'E3', 0.34, rev=0.45)

    def breakdown(t, b, i):
        t.pad(b, ('E2', 'B2', 'E3', 'G3'), 4, 0.22, cutoff=450 + 280 * i)
        toms(t, b, i, 0.1 + 0.02 * i)
        if i in (1, 3):
            t.shout(b + 2, 'go', 'E2', 0.34, rev=0.6, dly=0.6)

    build(t, hats=['gallop', 'full', 'shuffle', 'skip'],
          percs={'intro': (1, 4), 'drop': [(1, 4), (1, 4, 2), (1, 5)], 'climax': [(1, 4), (1, 5), (1, 4, 3), (1, 4, 2, 5)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown, intro_bass=A, riser='E3', word='go', pitch='E2')
    return t


# ------------------------------------------------------- 17. le dernier avant la fermeture
def fermeture() -> Track:
    t = Track(128, BARS, seed=149, swing=0.026)
    prog = [(('Eb4', 'G4', 'Bb4', 'D5'), 'Eb2'), (('F4', 'Ab4', 'C5'), 'F1'), (('G4', 'Bb4', 'D5'), 'G1'), (('F4', 'Bb4', 'D5'), 'Bb1')]

    def bass(t, b, i, block, climax):
        r = prog[i % 4][1]
        pattern = [(0.5, r, .25), (1.25, r, .15), (1.5, r, .25), (2.5, r, .25), (3.25, octave(r), .15), (3.5, r, .25)]
        if climax and block >= 2:
            pattern = [(0.25, r, .15), (0.5, r, .15), (0.75, octave(r), .15), (1.5, r, .3, {'growl': .65}),
                       (2.25, r, .15), (2.5, octave(r), .15), (3.5, r, .35, {'growl': .7})]
        line(t, b, pattern, env=2100, drive=2.4)

    def hook(t, b, i, block, climax):
        chord = prog[i % 4][0]
        for p, d in ((0, .5), (0.75, .5), (1.5, .5), (2.5, .35), (3.25, .35)):
            if climax or block >= 1:
                t.piano(b + p, chord, d, 0.3)
            else:
                t.chord(b + p, chord, 0.2, 0.18, cutoff=1400, env=3000, decay=0.07, dly=0.25)
        if climax:
            top = [(0, 'G5', .75), (0.75, 'Bb5', .75), (1.5, 'D6', 1.0), (2.5, 'C6', 1.25)] if i % 2 == 0 \
                else [(0, 'Bb5', 1.0), (1.0, 'G5', .5), (1.75, 'F5', 2.0)]
            for p, note, d in top:
                t.lead(b + p, note, d * 0.9, 0.11 if block < 2 else 0.13, cutoff=5200)

    def vocal(t, b, i, block, climax):
        if i % 4 == 0:
            t.shout(b + 2.0, 'hey', 'Eb3', 0.32)
        if i % 4 == 2:
            t.shout(b + 3.5, 'yeah', 'G3', 0.3, dly=0.45)
        if climax and i % 2 == 1:
            t.shout(b + 2.5, 'oh', 'Bb3', 0.26, pan=0.3)

    def breakdown(t, b, i):
        chord = prog[i % 4][0]
        t.pad(b, chord, 4, 0.2, cutoff=700 + 350 * i)
        t.piano(b, chord, 1.8, 0.3, rev=0.65, dly=0.35)
        t.piano(b + 2.5, chord, 1.2, 0.24, rev=0.65, dly=0.4)
        if i >= 2:
            for k in range(8):
                t.pluck(b + k / 2, chord[k % len(chord)], 0.06 + 0.012 * i, cutoff=400 * 2 ** ((i - 2) * 0.8), env=1500, dly=0.4)
        if i in (0, 2):
            t.shout(b + 2, 'oh', 'Eb3', 0.34, rev=0.7, dly=0.6)

    build(t, hats=['shuffle', 'gallop', 'full', 'full'],
          percs={'intro': (2,), 'drop': [(0,), (0, 6), (1, 3)], 'climax': [(1,), (1, 3), (4, 6), (1, 3, 5)]},
          bass=bass, hook=hook, vocal=vocal, breakdown=breakdown,
          intro_bass=[(0.5, 'Eb2', .25), (1.5, 'Eb2', .25), (2.5, 'Eb2', .25), (3.5, 'Eb2', .25)], riser='Eb3', word='hey', pitch='G3')
    return t


# id, titre, construction
TRACKS = [
    ('caca-groove', 'Caca Groove', caca_groove),
    ('slip-paillettes', 'Slip à paillettes', slip_paillettes),
    ('quatre-heures', '4 h du mat’', quatre_heures),
    ('derniere-boule', 'La dernière boule', derniere_boule),
    ('reflux-gastrique', 'Reflux gastrique', reflux_gastrique),
    ('marteau-piqueur', 'Marteau-piqueur', marteau_piqueur),
    ('kebab-5h', 'Kebab de 5 h', kebab),
    ('videur-sentimental', 'Videur sentimental', videur),
    ('parking-b', 'Parking B', parking),
    ('sueur-comptoir', 'Sueur de comptoir', sueur),
    ('dernier-metro', 'Dernier métro', metro),
    ('mousse-party', 'Mousse party', mousse),
    ('toilettes-bouchees', 'Toilettes bouchées', toilettes),
    ('tournee-generale', 'Tournée générale', tournee),
    ('gueule-de-bois', 'Gueule de bois', gueule),
    ('slip-mouille', 'Slip mouillé', slip_mouille),
    ('on-ferme', 'On ferme !', fermeture),
]

__all__ = ['BARS', 'FORM', 'TRACKS']
