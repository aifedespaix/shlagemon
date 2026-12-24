"""Morceaux hors du moule tech house : chacun a sa forme, sa batterie et ses sons.

Synthwave, disco, deep house, French touch, acid cassée, trap, boom bap et
drum and bass, tous instrumentaux. Compositions originales : on emprunte des
couleurs de genre, jamais un thème existant.
"""
from __future__ import annotations

import numpy as np

from synth import SR, Track, fade, filt, hz, midi, saw, sine, square, sweep, t_axis


class Style(Track):
    """Le synthé de base plus les instruments propres à ces genres."""

    def __init__(self, bpm, form, seed, swing=0.0, pump=0.75):
        bars = form[-1][1] + form[-1][2]
        super().__init__(bpm, bars, seed=seed, swing=swing)
        self.form = form
        self.pump = pump
        # L'intro et le break restent en retrait, le reste est plein pot.
        levels = []
        for name, start, length in form:
            gain = {'intro': 0.72, 'drop': 1.0, 'break': 0.62, 'climax': 1.08, 'outro': 0.66}[name]
            levels += [(start, gain), (start + length - 0.05, gain)]
        self.automation = levels

    def play(self, part):
        """Appelle `part(t, nom, i, b)` pour chaque mesure de la forme."""
        for name, start, length in self.form:
            for i in range(length):
                part(self, name, i, (start + i) * 4)
        return self

    def mixdown(self, **kw):
        return super().mixdown(pump=self.pump, **kw)

    def k808(self, beat, note, beats, gain=0.8, glide=None, drive=2.2):
        """Basse 808 : longue, saturée, avec glissé ; les harmoniques passent sur téléphone."""
        sec = beats * self.spb
        t = t_axis(sec)
        f = np.full(len(t), hz(note))
        if glide:
            f *= (hz(glide) / hz(note)) ** np.clip((t - sec * 0.45) / (sec * 0.35), 0, 1)
        f += 90 * np.exp(-t / 0.012)
        x = np.tanh(sine(f, sec) * drive) * np.exp(-t / (sec * 0.9))
        x += filt(np.tanh(sine(f, sec) * 7), 'bandpass', [180, 900]) * 0.22 * np.exp(-t / (sec * 0.6))
        self.add('bass', beat, fade(x, 0.002, 0.04), gain)
        self.mark(beat, 'bass', midi(note))

    def gsnare(self, beat, gain=0.9, gate=0.22, tone=180):
        """Caisse claire à réverbe coupée net, la signature des années 80."""
        sec = gate + 0.02
        t = t_axis(sec)
        wash = np.stack([filt(self.noise(sec), 'bandpass', [900, 8000]) for _ in range(2)], 1)
        wash *= (0.5 + 0.5 * np.exp(-t / 0.05))[:, None]
        body = sine(tone + 120 * np.exp(-t / 0.015), sec) * np.exp(-t / 0.07)
        self.add('drums', beat, fade(np.tanh((wash * 0.75 + body[:, None]) * 1.4) * 0.7, 0.001, 0.012), gain)
        self.mark(beat, 'clap', 38)

    def bell(self, beat, note, gain=0.2, length=1.2, ratio=3.5, pan=0.0, dly=0.4, role='lead'):
        t = t_axis(length)
        f = hz(note)
        x = np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * f * ratio * t) * 2.2 * np.exp(-t / 0.25)) * np.exp(-t / (length * 0.3))
        self.add('lead', beat, fade(x), gain, pan=pan, rev=0.45, dly=dly)
        self.mark(beat, role, midi(note))

    def strings(self, beat, notes, beats, gain=0.2, cutoff=5200, attack=0.07):
        self.chord(beat, notes, beats, gain, cutoff=cutoff, env=0, detune=0.013, attack=attack,
                   release=0.12, rev=0.5, dly=0.08, voices=5)

    def brass(self, beat, notes, beats, gain=0.24):
        self.chord(beat, notes, beats, gain, cutoff=500, env=3600, decay=0.16, detune=0.006,
                   attack=0.022, rev=0.3, dly=0.1)

    def talk(self, beat, note, beats, vowels='oa', gain=0.24, dly=0.3):
        """Boîte à parler : un synthé qui fait « wa-ou » sans dire un mot."""
        forms = {'a': (800, 1250), 'o': (430, 820), 'e': (520, 1850), 'i': (320, 2250), 'u': (320, 700)}
        sec = beats * self.spb
        t = t_axis(sec)
        f = hz(note) * (1 + 0.012 * np.sin(2 * np.pi * 5.8 * t) * np.minimum(1, t / 0.15))
        src = saw(f, sec) + square(f * 0.5, sec) * 0.5
        a, b = forms[vowels[0]], forms[vowels[1]]
        k = np.minimum(1, t / (sec * 0.6))
        x = sum(sweep(src, a[i] + (b[i] - a[i]) * k, q=6 + i * 3, kind='band', block=64) * g
                for i, g in enumerate((1.0, 0.7)))
        self.add('lead', beat, fade(np.tanh(x * 4), 0.01, 0.04), gain, rev=0.25, dly=dly)
        self.mark(beat, 'lead', midi(note))

    def crackle(self, beat, beats, gain=0.05):
        """Poussière de vinyle."""
        sec = beats * self.spb
        n = len(t_axis(sec))
        x = filt(self.noise(sec), 'high', 2000) * 0.12
        x[self.rng.integers(0, n, int(sec * 14))] += self.rng.uniform(-3, 3, int(sec * 14))
        self.add('fx', beat, fade(filt(x, 'low', 9000), 0.05, 0.05), gain)

    def blip(self, beat, pitch, gain=0.2, pan=0.0, length=0.03):
        t = t_axis(length)
        x = np.sign(np.sin(2 * np.pi * pitch * t)) * np.exp(-t / (length * 0.4))
        self.add('drums', beat, fade(x, 0.0005, 0.003), gain, pan=pan, dly=0.15)

    def filter_bus(self, bus, curve):
        """Filtre passe-bas sur toute une piste ; `curve(mesure)` donne la fréquence."""
        self.bus[bus] = sweep(self.bus[bus], lambda s: curve(s / (self.spb * 4)), q=1.6, block=256)


def pad_form(intro=4, drop=12, brk=8, climax=16, outro=2):
    out, at = [], 0
    for name, length in (('intro', intro), ('drop', drop), ('break', brk), ('climax', climax), ('outro', outro)):
        out.append((name, at, length))
        at += length
    return out


def hits(pattern):
    return [k / 4 for k, c in enumerate(pattern.replace(' ', '')) if c in 'xX']


# ---------------------------------------------------- synthwave poisseuse, 108
def neon_sale():
    t = Style(108, pad_form(4, 10, 6, 14, 2), seed=301, pump=0.9)
    roots = ['D1', 'D1', 'F1', 'C1']
    riff = [('D4', 'F4', 'A4', 'D5'), ('D4', 'F4', 'A4', 'E5'), ('F4', 'A4', 'C5', 'F5'), ('C4', 'E4', 'G4', 'D5')]

    def part(t, name, i, b):
        r = roots[i % 4]
        up = r[:-1] + str(int(r[-1]) + 1)
        full = name in ('drop', 'climax')
        if full or (name == 'intro' and i >= 2):
            for k in range(4):
                t.kick(b + k, 1.0, drive=3.4, length=0.34)
        if full:
            t.gsnare(b + 1)
            t.gsnare(b + 3)
            for k in range(8):
                t.hat(b + k / 2, 0.3 if k % 2 else 0.14, decay=0.03)
        for k in range(16):
            if name != 'outro' and k % 4:
                t.tbass(b + k / 4, up if k % 4 == 2 else r, 0.2, gain=0.5 if name != 'break' else 0.28,
                        drive=5.5, cutoff=160 + 60 * (i % 4), env=1100, decay=0.07, role='bass' if k % 4 == 2 else 'none')
        if name != 'intro' or i >= 2:
            for k in range(16):
                t.pluck(b + k / 4, riff[(i // 2) % 4][(k * 3) % 4], 0.07 if name == 'break' else 0.1, pan=(-1) ** k * 0.5,
                        cutoff=500 + 280 * (i % 6) + (900 if name == 'climax' else 0), env=2200, decay=0.04,
                        length=0.16, dly=0.3, role='lead' if k % 3 == 0 else 'none')
        if name == 'break':
            t.pad(b, riff[(i // 2) % 4], 4, 0.22, cutoff=500 + 350 * i)
        if name == 'climax':
            line = [('D5', 1.5), ('F5', 1.5), ('E5', 1.0)] if i % 2 == 0 else [('A5', 2.0), ('G5', 1.0), ('C5', 1.0)]
            at = 0.0
            for note, d in line:
                t.lead(b + at, note, d * 0.95, 0.15, cutoff=2800 + 200 * i, vib=0.016, dly=0.55)
                at += d
        if i == 0 and full:
            t.crash(b, 0.3)

    return t.play(part)


# ---------------------------------------------------- outrun lumineux, 118
def peage_de_nuit():
    t = Style(118, pad_form(4, 12, 8, 16, 2), seed=302, pump=0.6)
    prog = [(('E3', 'G3', 'B3'), 'E2'), (('C3', 'E3', 'G3'), 'C2'), (('G3', 'B3', 'D4'), 'G1'), (('D3', 'F#3', 'A3'), 'D2')]
    theme = [[(0, 'B4', 1.5), (1.5, 'E5', .5), (2, 'G5', 1.5), (3.5, 'F#5', .5)], [(0, 'E5', 2), (2.5, 'D5', .5), (3, 'C5', 1)],
             [(0, 'D5', 1.5), (1.5, 'G5', .5), (2, 'B5', 2)], [(0, 'A5', 1), (1, 'F#5', 1), (2, 'D5', 2)]]

    def part(t, name, i, b):
        chord, r = prog[i % 4]
        full = name in ('drop', 'climax')
        if full:
            t.kick(b, 1.0)
            t.kick(b + 2, 1.0)
            t.kick(b + 2.5, 0.6, punch=0.6)
            t.gsnare(b + 1, 1.0, gate=0.3)
            t.gsnare(b + 3, 1.0, gate=0.3)
            for k in range(8):
                t.hat(b + k / 2, 0.22 if k % 2 else 0.12)
            if i % 4 == 3:
                for k, p in enumerate((220, 165, 130, 98)):
                    t.tom(b + 3 + k / 4, p, 0.5, pan=0.5 - k / 3)
        for k in range(8):
            if name != 'outro':
                t.tbass(b + k / 2, r if k % 2 == 0 else r[:-1] + str(int(r[-1]) + 1), 0.42, gain=0.45, drive=2.0,
                        cutoff=380, env=900, decay=0.15)
        t.pad(b, tuple(n[:-1] + str(int(n[-1]) + 1) for n in chord), 4, 0.14 if full else 0.22, cutoff=1800)
        if name in ('drop', 'climax') and i % 8 >= (0 if name == 'climax' else 4):
            for p, note, d in theme[i % 4]:
                t.lead(b + p, note, d * 0.92, 0.16, cutoff=5200, glide_from=None, vib=0.013, dly=0.5)
        if name != 'climax':
            for k in range(8):
                t.bell(b + k / 2, chord[k % 3][:-1] + str(int(chord[k % 3][-1]) + 2), 0.06, length=0.5, ratio=2.0,
                       pan=(-1) ** k * 0.4, role='hook' if k % 4 == 0 else 'none')

    return t.play(part)


# ---------------------------------------------------- disco 1977, 117
def boule_77():
    t = Style(117, pad_form(4, 12, 8, 16, 2), seed=303, swing=0.012, pump=0.35)
    prog = [(('A3', 'C4', 'E4', 'G4'), 'A1'), (('D4', 'F#4', 'A4', 'C5'), 'D2'), (('G3', 'B3', 'D4', 'F#4'), 'G1'), (('C4', 'E4', 'G4', 'B4'), 'C2')]
    hook = [[(0, 'E5'), (.75, 'G5'), (1.5, 'A5'), (2.5, 'G5'), (3, 'E5')], [(0, 'F#5'), (.75, 'A5'), (1.5, 'C6'), (2.5, 'A5')],
            [(0, 'D5'), (.75, 'F#5'), (1.5, 'B5'), (2.5, 'A5'), (3.25, 'G5')], [(0, 'E5'), (1, 'G5'), (2, 'B5')]]

    def octv(n, by=1):
        return n[:-1] + str(int(n[-1]) + by)

    def part(t, name, i, b):
        chord, r = prog[i % 4]
        full = name in ('drop', 'climax')
        if name != 'break':
            for k in range(4):
                t.kick(b + k, 0.82, punch=0.5, drive=1.1, length=0.26, tune=58)
            for k in range(4):
                t.hat(b + k + 0.5, 0.42, open_=True, decay=0.09)
                t.hat(b + k + 0.25, 0.13)
                t.hat(b + k + 0.75, 0.16)
        if full:
            t.snare(b + 1, 0.55, pitch=200)
            t.snare(b + 3, 0.55, pitch=200)
            t.clap(b + 1, 0.55)
            t.clap(b + 3, 0.55)
            for p in (1.75, 2.25, 3.75):
                t.conga(b + p, 'C4' if p < 3 else 'G3', 0.28)
        if name != 'intro' or i >= 2:
            # La basse en octaves qui court, avec une note d'approche.
            walk = [(0, r), (.5, octv(r)), (1, r), (1.5, octv(r)), (1.75, octv(r)), (2, r), (2.5, octv(r)), (3, octv(r)),
                    (3.25, prog[(i + 1) % 4][1]), (3.5, octv(r)), (3.75, r)]
            for p, n in walk:
                t.bass(b + p, n, 0.22, gain=0.6, cutoff=600, env=1600, decay=0.07, wave='square')
        # Guitare rythmique : cocottes étouffées.
        for p in hits('..x. xx.x ..x. xx.x'):
            t.chord(b + p, tuple(octv(n) for n in chord[1:]), 0.09, 0.11, cutoff=1400, env=3200, decay=0.025, detune=0.003, rev=0.1, dly=0, mark=False)
        if name in ('break', 'climax'):
            t.strings(b, tuple(octv(n) for n in chord), 3.9, 0.17 if name == 'climax' else 0.26, cutoff=4200 + 300 * i, attack=0.25)
        if name in ('drop', 'climax') and i % 4 >= (0 if name == 'climax' else 2):
            for p, n in hook[i % 4]:
                t.strings(b + p, (n, octv(n, -1)), 0.5, 0.26, attack=0.025)
        if full and i % 2 == 1:
            for p in (2.5, 2.75, 3.5):
                t.brass(b + p, chord, 0.2, 0.28)
        if name == 'break' and i >= 4:
            for k in range(16):
                t.tambourine(b + k / 4, 0.08 + 0.012 * i * (k % 2 + 1))
            if i == 7:
                for k, n in enumerate(('E4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5', 'A5', 'B5')):
                    t.strings(b + 1 + k / 4, (n,), 0.3, 0.3, attack=0.01)

    return t.play(part)


# ---------------------------------------------------- deep house de cave, 119
def cave_a_vin():
    t = Style(119, pad_form(4, 12, 8, 16, 2), seed=304, swing=0.05, pump=0.55)
    prog = [(('C4', 'Eb4', 'G4', 'Bb4', 'D5'), 'C2'), (('Ab3', 'C4', 'Eb4', 'G4'), 'Ab1'), (('F3', 'Ab3', 'C4', 'Eb4', 'G4'), 'F1'), (('G3', 'Bb3', 'D4', 'F4'), 'G1')]
    bassline = [(0, 0, .6), (.75, 12, .2), (1.5, 0, .35), (2.25, 7, .3), (2.75, 10, .2), (3.5, 12, .3)]

    def part(t, name, i, b):
        chord, r = prog[(i // 2) % 4]
        full = name in ('drop', 'climax')
        if name != 'break' and name != 'outro':
            for k in range(4):
                t.kick(b + k, 0.9, punch=0.25, drive=1.15, length=0.4, tune=47)
        if name != 'intro' or i >= 2:
            for k in range(16):
                t.shaker(b + k / 4, 0.2 if k % 4 == 2 else 0.09)
        if full:
            t.clap(b + 1, 0.55, rev=0.5, tail=0.13, tone=900)
            t.clap(b + 3, 0.55, rev=0.5, tail=0.13, tone=900)
            for k in range(4):
                t.hat(b + k + 0.5, 0.26, open_=True, decay=0.12)
            for p in hits('...x .... .x.. ..x.'):
                t.rim(b + p, 0.22, pitch=900, dly=0.6)
        if name != 'intro':
            for p, semi, d in bassline:
                note = midi(r) + semi
                name_ = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][note % 12] + str(note // 12 - 1)
                t.bass(b + p, name_, d, gain=0.75, cutoff=260, env=500, decay=0.2, wave='square', drive=1.2)
        t.pad(b, chord, 4, 0.22 if full else 0.3, cutoff=1100 + 90 * i)
        if full and i % 2 == 0:
            t.keys(b + 0.75, chord, 0.5, 0.2, dly=0.55)
            t.keys(b + 2.5, chord, 1.2, 0.17, dly=0.55)
        if name in ('climax', 'break'):
            tune = [(0.5, 'G5'), (1.25, 'Bb5'), (2.75, 'D5')] if i % 2 == 0 else [(1.0, 'Eb5'), (2.0, 'C5'), (3.5, 'D5')]
            for p, n in tune:
                t.bell(b + p, n, 0.17, length=1.6, ratio=1.0, dly=0.65)

    return t.play(part)


# ---------------------------------------------------- French touch filtrée, 122
def robot_du_dimanche():
    t = Style(122, pad_form(4, 12, 8, 16, 2), seed=305, swing=0.02, pump=1.0)
    prog = [(('F#3', 'A3', 'C#4', 'E4'), 'F#1'), (('B3', 'D#4', 'F#4'), 'B1'), (('E3', 'G#3', 'B3', 'D#4'), 'E2'), (('C#3', 'E3', 'G#3', 'B3'), 'C#2')]
    said = [('C#4', 1.0, 'ua'), ('E4', .5, 'oa'), ('F#4', 1.5, 'iu'), ('B3', 1.0, 'ao')]

    def part(t, name, i, b):
        chord, r = prog[i % 4]
        full = name in ('drop', 'climax')
        if name != 'break':
            for k in range(4):
                t.kick(b + k, 1.0, drive=2.4)
        if full:
            t.clap(b + 1, 1.0)
            t.clap(b + 3, 1.0)
            for k in range(4):
                t.hat(b + k + 0.5, 0.45, open_=True, decay=0.11)
        for k in range(16):
            t.hat(b + k / 4, 0.13 if k % 2 else 0.07)
        # La boucle : un accord haché et sa basse, comme un vieux disque découpé.
        for p in (0, 0.75, 1.5, 2.0, 2.75, 3.5):
            t.chord(b + p, tuple(n[:-1] + str(int(n[-1]) + 1) for n in chord), 0.42, 0.3, cutoff=5200, env=1500, decay=0.1, detune=0.012, dly=0.05)
        for p, up in ((0, 0), (0.5, 1), (1.25, 0), (1.75, 1), (2.5, 0), (3.0, 1), (3.25, 1), (3.75, 0)):
            t.tbass(b + p, r[:-1] + str(int(r[-1]) + up), 0.22, gain=0.5, cutoff=420, env=1500, drive=2.0)
        if name == 'climax' and i % 8 >= 4 or name == 'climax' and i >= 8:
            at = 0.0
            for n, d, v in said:
                if (i % 2 == 0) == (at < 2):
                    t.talk(b + at, n, d * 0.85, v, 0.3)
                at += d

    t.play(part)
    start = dict((n, s) for n, s, _ in t.form)

    def curve(bar):
        if bar < start['drop']:
            return 300 + 250 * bar
        if bar < start['break']:
            return 14000 if (bar - start['drop']) % 8 >= 2 else 700 + 1400 * ((bar - start['drop']) % 8) ** 2
        if bar < start['climax']:
            return 250 * 2 ** ((bar - start['break']) * 0.7)
        return 15000

    t.filter_bus('music', curve)
    return t


# ---------------------------------------------------- acid cassée, 136
def evier_bouche():
    t = Style(136, pad_form(4, 12, 6, 18, 2), seed=306, pump=0.45)
    breaks = ['x... ..x. .x.. ....', 'x..x .... ..x. .x..', 'x... ..x. ..x. x..x', 'x.x. .... .x.x ..x.']
    seq = ['A1', 'A2', 'A1', 'C3', 'A1', 'E2', 'G3', 'A1', 'A#2', 'A1', 'A3', 'E2', 'C2', 'A1', 'G2', 'D#3']

    def part(t, name, i, b):
        full = name in ('drop', 'climax')
        if full:
            for p in hits(breaks[(i + i // 4) % 4]):
                t.kick(b + p, 0.95, punch=1.3, length=0.2, drive=2.6)
            t.snare(b + 1, 0.8, pitch=230)
            t.snare(b + 3, 0.8, pitch=230)
            t.mark(b + 1, 'clap', 38)
            t.mark(b + 3, 'clap', 38)
            for p in hits('.... ...x .x.. .x..'):
                t.snare(b + p, 0.18, pitch=330)
            for k in range(16):
                if t.rng.random() < 0.82:
                    t.hat(b + k / 4, float(t.rng.uniform(0.08, 0.34)), pan=float(t.rng.uniform(-0.6, 0.6)), decay=float(t.rng.choice([0.012, 0.02, 0.05])))
            if i % 4 == 3:
                for k in range(int(t.rng.integers(8, 16))):
                    t.snare(b + 3 + k / 16, 0.16 + 0.02 * k, pitch=200 + 25 * k)
            for _ in range(5):
                t.blip(b + int(t.rng.integers(0, 16)) / 4, float(t.rng.uniform(900, 5200)), 0.14, pan=float(t.rng.uniform(-0.8, 0.8)))
        if name != 'outro':
            line = [(k, seq[(k + i * 3 * (name == 'climax')) % 16], k % 5 == 0 or k % 7 == 2, k % 3 == 1)
                    for k in range(16) if name != 'intro' or k % 2 == 0]
            base = {'intro': 200 + 90 * i, 'break': 160 + 220 * i}.get(name, 420 + 170 * (i % 8) + (600 if name == 'climax' else 0))
            t.acid(line, b, lambda s, base=base: base * (1 + 0.6 * np.sin(s * 2.3) ** 2), res=0.93, envmod=2900, gain=0.3, drive=3.4)
        if name in ('break', 'climax') and i % 2 == 0:
            t.pad(b, ('A3', 'B3', 'E4', 'F4') if i % 4 == 0 else ('G3', 'A3', 'D4', 'E4'), 8, 0.2, cutoff=1400)
        if name == 'break':
            for k, n in enumerate(('E5', 'B5', 'F5', 'A5')):
                t.bell(b + k + 0.5 * (i % 2), n, 0.1, length=0.9, ratio=2.76, dly=0.6)

    return t.play(part)


def trap_drums(t, b, i, full=True, rolls=((3.0, 6), (1.5, 3))):
    """Demi-temps : claquement sur le 3, charleys qui bégaient."""
    t.clap(b + 2, 1.1, rev=0.3)
    t.gsnare(b + 2, 0.35, gate=0.1, tone=220)
    start, n = rolls[i % len(rolls)]
    for k in range(8):
        p = k / 2
        if full and start <= p < start + 0.5:
            for j in range(n):
                t.hat(b + p + j * 0.5 / n, 0.16 + 0.03 * j, pan=0.3, decay=0.012)
        else:
            t.hat(b + p, 0.3 if k % 2 == 0 else 0.2, decay=0.016)
    if i % 4 == 3:
        t.hat(b + 3.5, 0.35, open_=True)


# ---------------------------------------------------- trap sombre, 140
def bouillie_808():
    t = Style(140, pad_form(4, 12, 6, 16, 2), seed=307, pump=0.3)
    roots = ['C#2', 'C#2', 'A1', 'B1']
    melody = [[(0, 'G#5'), (.75, 'E5'), (1.5, 'C#5'), (2.5, 'D5')], [(0, 'C#5'), (1, 'G#4'), (2.5, 'B4'), (3, 'C#5')],
              [(0, 'E5'), (.75, 'C#5'), (1.5, 'A4'), (2.5, 'B4')], [(0, 'D#5'), (1, 'B4'), (2, 'F#4'), (3, 'A4')]]

    def part(t, name, i, b):
        r = roots[i % 4]
        for p, n in melody[i % 4]:
            t.bell(b + p, n, 0.22, length=1.1, pan=-0.2 if p < 2 else 0.2)
        if name in ('drop', 'climax'):
            trap_drums(t, b, i)
            pattern = [(0, .9), (1.25, .4), (2.75, .5), (3.25, .75)] if i % 2 == 0 else [(0, .7), (.75, .7), (1.75, .25), (2.5, 1.4)]
            for p, d in pattern:
                t.kick(b + p, 0.8, length=0.16)
                t.k808(b + p, r, d, 0.75, glide='E2' if p > 2.4 and i % 4 == 3 else None)
            if name == 'climax':
                t.pad(b, ('C#4', 'E4', 'G#4') if i % 4 < 2 else ('A3', 'C#4', 'E4'), 4, 0.18, cutoff=2200)
                for p in (0.5, 1.0, 3.5) if i % 2 else (0.5, 1.75):
                    t.brass(b + p, ('C#4', 'G#4', 'C#5'), 0.22, 0.2)
        elif name != 'outro':
            t.pad(b, ('C#3', 'G#3', 'E4'), 4, 0.24, cutoff=600 + 200 * i)
            for k in range(4):
                t.hat(b + k, 0.2)
            if i % 2 == 0:
                t.k808(b, r, 2.0, 0.35)

    return t.play(part)


# ---------------------------------------------------- trap de parking, 150
def frigo_vide():
    t = Style(150, pad_form(4, 12, 8, 16, 2), seed=308, pump=0.3)
    stabs = [('F3', 'Ab3', 'C4', 'F4'), ('F3', 'Ab3', 'C4', 'F4'), ('Gb3', 'Bb3', 'Db4', 'Gb4'), ('Eb3', 'G3', 'Bb3', 'Eb4')]
    roots = ['F1', 'F1', 'F#1', 'D#1']

    def part(t, name, i, b):
        chord, r = stabs[i % 4], roots[i % 4]
        full = name in ('drop', 'climax')
        for p in hits('x..x ..x. .... x...' if i % 2 == 0 else 'x..x ..x. x.x. ....'):
            t.brass(b + p, tuple(n[:-1] + str(int(n[-1]) + 1) for n in chord), 0.3, 0.3 if full else 0.16)
        if full:
            trap_drums(t, b, i, rolls=((3.0, 4), (3.5, 6), (1.0, 3), (3.0, 8)))
            for p, d in ((0, .75), (.75, .75), (1.5, .5), (2.75, .25), (3.0, 1.0)):
                if i % 4 == 3 and p > 2:
                    continue
                t.kick(b + p, 0.9, length=0.16, drive=3)
                t.k808(b + p, r, d, 0.8, drive=3.6, glide=None if i % 2 == 0 or p < 3 else 'G#1')
            if i % 4 == 3:
                t.k808(b + 2.5, 'F2', 1.5, 0.8, glide='F1', drive=3.6)
        elif name != 'outro':
            t.strings(b, chord, 3.9, 0.24, cutoff=900 + 350 * i, attack=0.3)
            for k in range(8 if i >= 4 else 4):
                t.hat(b + k / (2 if i >= 4 else 1), 0.18 + 0.01 * i)
        if name == 'climax':
            for p, n in ((0, 'C6'), (.5, 'Db6'), (1, 'C6'), (2, 'Ab5'), (3, 'Bb5')) if i % 2 == 0 else ((0, 'F5'), (1.5, 'Gb5'), (2.5, 'F5')):
                t.lead(b + p, n, 0.45, 0.12, cutoff=3200, vib=0.02)

    return t.play(part)


# ---------------------------------------------------- boom bap, 92
def banc_public():
    t = Style(92, pad_form(4, 10, 6, 10, 2), seed=309, swing=0.07, pump=0.4)
    prog = [(('F4', 'A4', 'C5', 'E5'), 'D2'), (('E4', 'G4', 'B4', 'D5'), 'C2'), (('D4', 'F4', 'A4', 'C5'), 'Bb1'), (('C#4', 'E4', 'G4', 'Bb4'), 'A1')]

    def part(t, name, i, b):
        chord, r = prog[i % 4]
        full = name in ('drop', 'climax')
        t.crackle(b, 4, 0.09)
        for p, d in ((0, 0.6), (0.75, 0.3), (1.5, 0.9), (2.75, 0.3), (3.25, 0.5)):
            t.keys(b + p, chord, d, 0.26 if p != 0.75 else 0.18, rev=0.2, dly=0.1)
        if full:
            for p in hits('x... ...x ..x. ....' if i % 2 == 0 else 'x.x. .... ..xx ....'):
                t.kick(b + p, 1.0, punch=0.6, drive=2.8, length=0.28)
            for p in (1.0, 3.0):
                t.snare(b + p, 1.1, pitch=175, rev=0.3)
                t.mark(b + p, 'clap', 38)
            for k in range(8):
                t.hat(b + k / 2 + (0.08 if k % 2 else 0), 0.34 if k % 2 == 0 else 0.2, decay=0.03)
        if name != 'intro':
            for p, n, d in ((0, r, .7), (1.5, r, .3), (2.0, r[:-1] + str(int(r[-1]) + 1), .5), (2.75, r, .9)):
                t.bass(b + p, n, d, gain=0.7, cutoff=350, env=700, decay=0.09)
        if name in ('climax', 'break'):
            tune = [(0, 'A5', 1.5), (1.5, 'F5', .5), (2.25, 'G5', 1.5)] if i % 2 == 0 else [(0.5, 'E5', 1.0), (1.75, 'C5', .5), (2.5, 'D5', 1.5)]
            for p, n, d in tune:
                t.lead(b + p, n, d * 0.8, 0.09, cutoff=2400, vib=0.018)

    return t.play(part)


# ---------------------------------------------------- drum and bass, 172
def chute_libre():
    t = Style(172, pad_form(8, 16, 8, 24, 2), seed=310, pump=0.35)
    prog = [(('A3', 'C4', 'E4', 'B4'), 'A1'), (('F3', 'A3', 'C4', 'E4'), 'F1'), (('D3', 'F3', 'A3', 'E4'), 'D2'), (('E3', 'G3', 'B3', 'D4'), 'E2')]

    def part(t, name, i, b):
        chord, r = prog[(i // 2) % 4]
        full = name in ('drop', 'climax')
        if full:
            t.kick(b, 1.0, length=0.2)
            t.kick(b + 2.5, 1.0, length=0.2)
            if i % 4 == 2:
                t.kick(b + 0.75, 0.7, length=0.15)
            for p in (1.0, 3.0):
                t.snare(b + p, 1.0, pitch=215)
                t.clap(b + p, 0.4)
            for p in (1.75, 2.25, 3.75):
                t.snare(b + p, 0.16, pitch=260)
        if name != 'break' or i >= 4:
            for k in range(8):
                t.ride(b + k / 2, 0.13 if k % 2 else 0.07)
                t.hat(b + k / 2 + 0.25, 0.13)
        if full:
            if name == 'climax' and i % 8 >= 4:
                for p, d in ((0, .75), (.75, .75), (1.5, 1.0), (2.5, .5), (3.0, 1.0)):
                    t.tbass(b + p, r, d, gain=0.55, growl=0.9, env=1800, decay=0.2, drive=3.5)
            else:
                t.reese(b, r, 2.4, 0.75, cutoff=700)
                t.reese(b + 2.5, r, 1.4, 0.75, cutoff=900)
        if name != 'outro':
            t.pad(b, chord, 4, 0.24 if not full else 0.15, cutoff=1500 + 70 * i)
        if name in ('intro', 'break', 'climax'):
            for p, n in ((0, chord[2]), (1.5, chord[3]), (3.0, chord[1])):
                t.bell(b + p, n[:-1] + str(int(n[-1]) + 1), 0.15, length=1.4, ratio=2.0, dly=0.6)

    return t.play(part)


STYLE_TRACKS = [
    ('neon-sale', 'Néon sale', neon_sale),
    ('peage-de-nuit', 'Péage de nuit', peage_de_nuit),
    ('boule-77', 'Fièvre du mardi soir', boule_77),
    ('cave-a-vin', 'Cave à vin', cave_a_vin),
    ('robot-du-dimanche', 'Robot du dimanche', robot_du_dimanche),
    ('evier-bouche', 'Évier bouché', evier_bouche),
    ('bouillie-808', 'Bouillie 808', bouillie_808),
    ('frigo-vide', 'Frigo vide', frigo_vide),
    ('banc-public', 'Banc public', banc_public),
    ('chute-libre', 'Chute libre', chute_libre),
]
