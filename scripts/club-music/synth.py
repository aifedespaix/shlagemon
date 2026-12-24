"""Petit synthétiseur maison pour les morceaux de la boîte de nuit (numpy + scipy).

Pas de banque de sons : kick, claps, charleys, basses, 303, nappes et voix sont
synthétisés, avec sidechain, réverbe à convolution, écho ping-pong et limiteur.
Les temps sont donnés en temps musicaux (beats), 4 par mesure.
"""
from __future__ import annotations

import math

import numpy as np
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
BUSES = ('kick', 'drums', 'bass', 'music', 'lead', 'fx')
# Équilibre des pistes : le kick reste contenu pour qu'un téléphone entende le reste.
MIX = {'kick': 0.7, 'drums': 1.5, 'bass': 0.95, 'music': 2.0, 'lead': 1.95, 'fx': 1.3}
SEMI = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name: str) -> int:
    acc = 1 if '#' in name else -1 if 'b' in name[1:] else 0
    return 12 * (int(name[-1]) + 1) + SEMI[name[0]] + acc


def hz(note) -> float:
    n = midi(note) if isinstance(note, str) else note
    return 440.0 * 2 ** ((n - 69) / 12)


def t_axis(seconds: float) -> np.ndarray:
    return np.arange(max(1, int(seconds * SR))) / SR


def fade(x: np.ndarray, attack=0.002, release=0.008) -> np.ndarray:
    a = min(len(x), int(attack * SR))
    r = min(len(x), int(release * SR))
    shape = (-1,) + (1,) * (x.ndim - 1)
    if a:
        x[:a] *= np.linspace(0, 1, a).reshape(shape)
    if r:
        x[-r:] *= np.linspace(1, 0, r).reshape(shape)
    return x


def filt(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, btype=kind, fs=SR, output='sos'), x, axis=0)


def _biquad(kind, f, q):
    w = 2 * np.pi * min(max(f, 20.0), SR * 0.45) / SR
    alpha = np.sin(w) / (2 * q)
    c = np.cos(w)
    if kind == 'low':
        b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2])
    elif kind == 'high':
        b = np.array([(1 + c) / 2, -(1 + c), (1 + c) / 2])
    else:  # passe-bande
        b = np.array([alpha, 0, -alpha])
    a = np.array([1 + alpha, -2 * c, 1 - alpha])
    return b / a[0], a / a[0]


def sweep(x, freqs, q=0.9, kind='low', block=128):
    """Filtre dont la fréquence suit `freqs` (tableau de la taille de x, ou fonction du temps en s)."""
    out = np.empty_like(x)
    zi = np.zeros((2,) + x.shape[1:])
    for i in range(0, len(x), block):
        f = freqs(i / SR) if callable(freqs) else freqs[i]
        b, a = _biquad(kind, f, q)
        out[i:i + block], zi = lfilter(b, a, x[i:i + block], axis=0, zi=zi)
    return out


def saw(freq, seconds, phase=0.0):
    """Dent de scie anticrénelée (polyBLEP). `freq` : nombre ou tableau."""
    n = max(1, int(seconds * SR))
    f = np.broadcast_to(freq, n) if np.ndim(freq) == 0 else freq[:n]
    dt = f / SR
    p = (phase + np.cumsum(dt)) % 1.0
    y = 2 * p - 1
    lo = p < dt
    x = p[lo] / dt[lo]
    y[lo] -= x + x - x * x - 1
    hi = p > 1 - dt
    x = (p[hi] - 1) / dt[hi]
    y[hi] -= x * x + x + x + 1
    return y


def square(freq, seconds, phase=0.0):
    return (saw(freq, seconds, phase) - saw(freq, seconds, phase + 0.5)) * 0.5


def sine(freq, seconds, phase=0.0):
    n = max(1, int(seconds * SR))
    f = np.broadcast_to(freq, n) if np.ndim(freq) == 0 else freq[:n]
    return np.sin(2 * np.pi * (phase + np.cumsum(f) / SR))


def envelope(x, attack, release, block=64):
    """Suiveur de crête (attaque / retombée en secondes), calculé par blocs."""
    level = np.abs(x).max(1)
    n = len(level) // block + 1
    peaks = np.pad(level, (0, n * block - len(level))).reshape(n, block).max(1)
    a = 1 - np.exp(-block / SR / attack)
    r = 1 - np.exp(-block / SR / release)
    out = np.empty(n)
    v = 0.0
    for i, p in enumerate(peaks.tolist()):
        v += (p - v) * (a if p > v else r)
        out[i] = v
    return np.interp(np.arange(len(level)), np.arange(n) * block + block / 2, out)


def compress(x, threshold, ratio, attack=0.012, release=0.12):
    env = np.maximum(envelope(x, attack, release), 1e-6)
    gain = np.where(env > threshold, (env / threshold) ** (1 / ratio - 1), 1.0)
    return x * gain[:, None]


def limit(x, ceiling=0.93):
    """Limiteur à anticipation : écrase les crêtes sans les tordre."""
    look = int(0.004 * SR)
    peak = maximum_filter1d(np.abs(x).max(1), look * 2 + 1)
    gain = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    gain = minimum_filter1d(gain, look)
    gain = uniform_filter1d(gain, look)
    return np.clip(x * gain[:, None], -ceiling, ceiling)


class Track:
    def __init__(self, bpm: float, bars: int, seed: int = 1, swing: float = 0.0):
        self.bpm = bpm
        self.bars = bars
        self.spb = 60.0 / bpm
        self.swing = swing  # retard des doubles-croches impaires, en beats
        self.rng = np.random.default_rng(seed)
        n = int((bars * 4 * self.spb + 4) * SR)
        self.bus = {b: np.zeros((n, 2)) for b in BUSES}
        self.rev = np.zeros((n, 2))
        self.dly = np.zeros((n, 2))
        self.kicks: list[float] = []
        self.levels: list[tuple[float, float]] = []  # (mesure, gain)
        self.marks: list[tuple[float, str, int]] = []  # (beat, rôle, hauteur) pour la partition du jeu
        self._cache: dict = {}

    # -- placement -------------------------------------------------------
    def add(self, bus, beat, x, gain=1.0, pan=0.0, rev=0.0, dly=0.0):
        step = beat * 4
        if self.swing and abs(step - round(step)) < 0.01 and int(round(step)) % 2 == 1:
            beat += self.swing
        i = int(beat * self.spb * SR)
        if x.ndim == 1:
            x = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414
        x = x[:max(0, len(self.bus[bus]) - i)] * gain
        j = i + len(x)
        self.bus[bus][i:j] += x
        if rev:
            self.rev[i:j] += x * rev
        if dly:
            self.dly[i:j] += x * dly

    def mark(self, beat, role, pitch=60):
        self.marks.append((beat, role, pitch))

    def noise(self, seconds):
        return self.rng.uniform(-1, 1, max(1, int(seconds * SR)))

    def cached(self, key, make):
        if key not in self._cache:
            self._cache[key] = make()
        return self._cache[key]

    # -- batterie --------------------------------------------------------
    def kick(self, beat, gain=1.0, punch=1.0, length=0.36, drive=1.7, tune=51.0):
        """Kick de club : claquement net, corps tenu puis coupé court pour laisser la basse."""
        def make():
            t = t_axis(length)
            f = tune + 105 * np.exp(-t / 0.022) + 230 * punch * np.exp(-t / 0.0045)
            amp = np.where(t < 0.09, 1 - t * 1.2, 0.89 * np.exp(-(t - 0.09) / (length * 0.3)))
            body = sine(f, length) * amp
            body = np.tanh(body * drive) / np.tanh(drive)
            click = filt(self.noise(length), 'bandpass', [1800, 9000]) * np.exp(-t / 0.0022) * 0.55 * punch
            knock = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.014) * 0.25
            return fade(body + click + knock, 0.0004, 0.035)
        self.add('kick', beat, self.cached(('kick', punch, length, drive, tune), make), gain * 0.9)
        self.kicks.append(beat)
        self.mark(beat, 'kick', 36)

    def clap(self, beat, gain=1.0, rev=0.22, tail=0.085, tone=1250):
        def make():
            length = 0.34
            t = t_axis(length)
            env = sum(np.where(t >= d, np.exp(-(t - d) / 0.0045), 0) for d in (0, 0.009, 0.019))
            env = env + np.where(t >= 0.027, np.exp(-(t - 0.027) / tail), 0)
            sides = [filt(self.noise(length), 'bandpass', [tone * 0.75, tone * 4.5]) * env for _ in range(2)]
            snap = np.sin(2 * np.pi * 215 * t) * np.exp(-t / 0.025) * 0.35
            x = np.stack([sides[0] * 0.62 + sides[1] * 0.18 + snap, sides[1] * 0.62 + sides[0] * 0.18 + snap], 1)
            return np.tanh(x * 1.3) * 0.62
        self.add('drums', beat, self.cached(('clap', tail, tone), make), gain, rev=rev)
        self.mark(beat, 'clap', 38)

    def hat(self, beat, gain=0.5, open_=False, pan=0.18, rev=0.05, decay=None):
        dec = decay or (0.11 if open_ else 0.02)

        def make():
            length = min(0.45, dec * 3.5 + 0.02)
            t = t_axis(length)
            metal = sum(square(f, length, i * 0.17) for i, f in enumerate((317, 465, 540, 678, 801, 1053))) / 6
            x = filt(metal * 2.2 + self.noise(length) * 0.6, 'bandpass', [7200, 15500], 3)
            return fade(x * np.exp(-t / dec) * 1.5, 0.0008, 0.015)
        vel = 1 + self.rng.uniform(-0.12, 0.1)
        self.add('drums', beat, self.cached(('hat', dec), make), gain * vel * 0.68, pan=pan, rev=rev)

    def block(self, beat, pitch=900, gain=0.3, pan=-0.4, dly=0.12):
        """Bloc de bois ou clave."""
        t = t_axis(0.09)
        x = (np.sin(2 * np.pi * pitch * t) + 0.5 * np.sin(2 * np.pi * pitch * 1.51 * t)) * np.exp(-t / 0.014)
        self.add('drums', beat, fade(x), gain, pan=pan, rev=0.12, dly=dly)

    def cowbell(self, beat, gain=0.22, pan=0.35):
        t = t_axis(0.25)
        x = (square(545, 0.25) + square(815, 0.25)) * np.exp(-t / 0.06)
        self.add('drums', beat, fade(filt(x, 'bandpass', [500, 4000])), gain, pan=pan, rev=0.15)

    def tom(self, beat, pitch=110, gain=0.4, pan=0.0):
        t = t_axis(0.3)
        x = sine(pitch * (1 + 0.6 * np.exp(-t / 0.02)), 0.3) * np.exp(-t / 0.09)
        self.add('drums', beat, fade(x), gain, pan=pan, rev=0.2)

    def tambourine(self, beat, gain=0.25, pan=-0.25):
        t = t_axis(0.16)
        x = filt(self.noise(0.16), 'bandpass', [6000, 13000]) * (np.exp(-t / 0.04) + 0.5 * np.exp(-np.abs(t - 0.05) / 0.012))
        self.add('drums', beat, fade(x), gain * (1 + self.rng.uniform(-0.2, 0.15)), pan=pan, rev=0.1)

    def snare(self, beat, gain=1.0, rev=0.2, pitch=190):
        t = t_axis(0.2)
        x = sine(pitch + 80 * np.exp(-t / 0.02), 0.2) * np.exp(-t / 0.05) * 0.6
        x += filt(self.noise(0.2), 'high', 1500) * np.exp(-t / 0.06) * 0.5
        self.add('drums', beat, fade(x), gain, rev=rev)

    def shaker(self, beat, gain=0.25, pan=-0.35):
        t = t_axis(0.09)
        x = filt(self.noise(0.09), 'bandpass', [5000, 11000]) * np.minimum(1, t / 0.025) * np.exp(-t / 0.03)
        self.add('drums', beat, x, gain * (1 + self.rng.uniform(-0.25, 0.2)), pan=pan)

    def ride(self, beat, gain=0.2, pan=0.4):
        def make():
            t = t_axis(0.6)
            m = sum(sine(f, 0.6) for f in (3120, 4385, 5240, 6730)) / 4
            return fade((m * 0.5 + filt(self.noise(0.6), 'high', 6000) * 0.6) * np.exp(-t / 0.18))
        self.add('drums', beat, self.cached('ride', make), gain, pan=pan, rev=0.1)

    def rim(self, beat, gain=0.4, pitch=1750, pan=-0.3, dly=0.25):
        t = t_axis(0.06)
        x = (sine(pitch, 0.06) + sine(pitch * 0.47, 0.06)) * np.exp(-t / 0.008)
        self.add('drums', beat, fade(x), gain, pan=pan, rev=0.15, dly=dly)

    def conga(self, beat, note='G3', gain=0.35, pan=0.45):
        t = t_axis(0.25)
        f = hz(note) * (1 + 0.35 * np.exp(-t / 0.012))
        x = sine(f, 0.25) * np.exp(-t / 0.07) + filt(self.noise(0.25), 'high', 3000) * np.exp(-t / 0.004) * 0.2
        self.add('drums', beat, fade(x), gain, pan=pan, rev=0.18)

    def crash(self, beat, gain=0.35):
        t = t_axis(2.6)
        x = np.stack([filt(self.noise(2.6), 'high', 3500), filt(self.noise(2.6), 'high', 3500)], 1)
        self.add('fx', beat, x * np.exp(-t / 0.7)[:, None], gain, rev=0.3)

    def impact(self, beat, gain=0.7):
        t = t_axis(1.8)
        x = sine(32 + 90 * np.exp(-t / 0.12), 1.8) * np.exp(-t / 0.6)
        self.add('fx', beat, fade(np.tanh(x * 1.5)), gain, rev=0.25)
        self.crash(beat, gain * 0.5)

    def riser(self, beat, beats, gain=0.3, tone='A3'):
        sec = beats * self.spb
        t = t_axis(sec)
        k = t / sec
        x = np.stack([self.noise(sec), self.noise(sec)], 1)
        x = sweep(x, 300 * 2 ** (k * 5), q=2.2, kind='band') * (k ** 2)[:, None]
        s = saw(hz(tone) * 2 ** (k ** 2 * 2), sec) * (k ** 3) * 0.25
        self.add('fx', beat, fade(x * 1.6 + s[:, None], 0.01, 0.01), gain, rev=0.3)

    def downer(self, beat, beats=4, gain=0.25):
        sec = beats * self.spb
        t = t_axis(sec)
        x = np.stack([self.noise(sec), self.noise(sec)], 1)
        x = sweep(x, 8000 * 2 ** (-t / sec * 5), q=1.8, kind='band') * np.exp(-t / (sec * 0.5))[:, None]
        self.add('fx', beat, fade(x, 0.005, 0.05), gain, rev=0.4)

    def roll(self, beat, beats, gain=0.5):
        """Roulement de caisse claire qui accélère avant un drop."""
        pos = 0.0
        while pos < beats - 1e-6:
            k = pos / beats
            step = 1.0 if k < 0.25 else 0.5 if k < 0.5 else 0.25 if k < 0.8 else 0.125
            self.snare(beat + pos, gain * (0.35 + 0.65 * k), pitch=170 + 130 * k)
            pos += step

    # -- instruments -----------------------------------------------------
    def tbass(self, beat, note, beats, gain=0.62, cutoff=220, env=1900, decay=0.075, q=2.4,
              growl=0.0, sub=0.9, drive=2.6, glide=None, role='bass'):
        """Basse de tech house : courte, grasse, avec un « wah » d'enveloppe et des harmoniques
        qui passent aussi sur un haut-parleur de téléphone."""
        sec = beats * self.spb
        t = t_axis(sec)
        f = np.full(len(t), hz(note))
        if glide:
            f *= (hz(glide) / hz(note)) ** np.exp(-t / 0.045)
        osc = square(f, sec) * 1.2 + saw(f * 1.004, sec) * 0.5
        if growl:  # modulation de fréquence : la basse qui « parle »
            index = growl * 3.5 * np.exp(-t / 0.12)
            phase = 2 * np.pi * np.cumsum(f) / SR
            osc = osc * (1 - growl) + np.sin(phase + index * np.sin(phase * 2.01)) * growl * 1.4
        x = sweep(osc, cutoff + env * np.exp(-t / decay), q=q, block=48)
        x = np.tanh(x * drive) * 0.55 + sine(f, sec) * sub * 0.6
        x += filt(np.tanh(x * 3), 'bandpass', [700, 2600]) * 0.16
        self.add('bass', beat, fade(x, 0.003, 0.014), gain)
        self.mark(beat, role, midi(note))

    def organ(self, beat, notes, beats, gain=0.3, rev=0.25, dly=0.18):
        """Orgue percussif des années 90, le « poum » de la house."""
        sec = beats * self.spb + 0.05
        t = t_axis(sec)
        lr = []
        for side in (1.0, 1.004):
            x = np.zeros(len(t))
            for note in notes:
                f = hz(note) * side
                x += (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.25)
                      + 0.35 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t / 0.09)
                      + 0.25 * np.sin(2 * np.pi * f * 4.01 * t) * np.exp(-t / 0.05))
            lr.append(np.tanh(x / len(notes) ** 0.5 * 1.3))
        x = np.stack(lr, 1) * np.exp(-t / 0.5)[:, None]
        self.add('music', beat, fade(x, 0.003, 0.05), gain, rev=rev, dly=dly)
        self.mark(beat, 'hook', max(midi(n) for n in notes))

    def piano(self, beat, notes, beats, gain=0.3, rev=0.25, dly=0.12):
        """Piano de house : partiels légèrement faux et attaque de marteau."""
        sec = beats * self.spb + 0.12
        t = t_axis(sec)
        lr = []
        for side in (0.9992, 1.0012):
            x = np.zeros(len(t))
            for note in notes:
                f = hz(note) * side
                for k, amp in enumerate((1.0, 0.55, 0.36, 0.22, 0.14, 0.09), 1):
                    x += amp * np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0004 * k * k) * t) * np.exp(-t * (1.6 + k * 1.3))
            x += filt(self.noise(sec), 'bandpass', [2000, 6000]) * np.exp(-t / 0.006) * 0.4
            lr.append(np.tanh(x / len(notes) ** 0.6))
        self.add('music', beat, fade(np.stack(lr, 1), 0.002, 0.1), gain * 1.3, rev=rev, dly=dly)
        self.mark(beat, 'hook', max(midi(n) for n in notes))

    def marimba(self, beat, note, gain=0.24, pan=0.0, dly=0.45, role='lead'):
        t = t_axis(0.4)
        f = hz(note)
        x = np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * f * 3.9 * t) * 1.6 * np.exp(-t / 0.03)) * np.exp(-t / 0.11)
        self.add('lead', beat, fade(x, 0.002, 0.03), gain, pan=pan, rev=0.3, dly=dly)
        self.mark(beat, role, midi(note))

    def shout(self, beat, word, note='F3', gain=0.3, pan=0.0, rev=0.25, dly=0.35):
        """Bribes de voix scandées : « hey », « yeah », « ouh », « jack », « go »."""
        words = {'hey': ('e', 'i', 0.42, 'h'), 'yeah': ('i', 'a', 0.55, None), 'ouh': ('o', 'u', 0.45, None),
                 'jack': ('a', 'e', 0.3, 'j'), 'go': ('o', 'u', 0.35, 'g'), 'oh': ('o', 'o', 0.5, None),
                 'tch': ('e', 'e', 0.12, 'j')}
        v1, v2, beats, onset = words[word]
        if onset:
            d = {'h': 0.07, 'j': 0.045, 'g': 0.015}[onset]
            t = t_axis(d)
            band = {'h': [800, 3500], 'j': [2200, 6500], 'g': [300, 1400]}[onset]
            x = filt(self.noise(d), 'bandpass', band) * np.exp(-t / (d * 0.5))
            self.add('lead', beat - d / self.spb * 0.5, fade(x), gain * 0.7, pan=pan, rev=rev)
        self.vox(beat, note, beats, (v1, v2), gain, pan=pan, rev=rev, dly=dly)
    def bass(self, beat, note, beats, gain=0.6, cutoff=500, env=1400, decay=0.11, sub=0.8, drive=1.5, wave='saw', role='bass'):
        sec = beats * self.spb
        t = t_axis(sec)
        f = hz(note)
        osc = saw(f, sec) if wave == 'saw' else square(f, sec)
        x = sweep(osc, cutoff + env * np.exp(-t / decay), q=1.4, block=64)
        x = np.tanh((x + sine(f, sec) * sub) * drive) * 0.6
        self.add('bass', beat, fade(x, 0.004, 0.02), gain)
        self.mark(beat, role, midi(note))

    def reese(self, beat, note, beats, gain=0.45, cutoff=600):
        sec = beats * self.spb
        f = hz(note)
        x = saw(f * 1.006, sec) + saw(f * 0.994, sec, 0.3)
        x = filt(x, 'low', cutoff) + sine(f, sec) * 0.9
        self.add('bass', beat, fade(np.tanh(x), 0.008, 0.03), gain * 0.6)
        self.mark(beat, 'bass', midi(note))

    def chord(self, beat, notes, beats, gain=0.3, cutoff=2400, env=2500, decay=0.18, detune=0.008,
              attack=0.004, release=0.04, rev=0.25, dly=0.2, bus='music', voices=3, mark=True):
        sec = beats * self.spb + release
        t = t_axis(sec)
        lr = []
        for side in (0, 1):
            x = np.zeros(len(t))
            for note in notes:
                for v in range(voices):
                    d = 1 + detune * (v - (voices - 1) / 2) * (1 if side else -1)
                    x += saw(hz(note) * d, sec, self.rng.random())
            lr.append(x / (len(notes) * voices) ** 0.6)
        x = np.stack(lr, 1)
        x = sweep(x, cutoff + env * np.exp(-t / decay), q=1.0)
        self.add(bus, beat, fade(x, attack, release), gain, rev=rev, dly=dly)
        if mark:
            self.mark(beat, 'hook', max(midi(n) for n in notes))

    def pad(self, beat, notes, beats, gain=0.16, cutoff=1500):
        self.chord(beat, notes, beats, gain, cutoff=cutoff, env=0, detune=0.011, attack=0.35, release=0.6,
                   rev=0.6, dly=0.0, voices=4, mark=False)

    def pluck(self, beat, note, gain=0.25, pan=0.0, cutoff=900, env=4500, decay=0.06, length=0.35, rev=0.2, dly=0.4, role='hook'):
        t = t_axis(length)
        f = hz(note)
        x = (saw(f, length) + square(f * 1.004, length)) * 0.5
        x = sweep(x, cutoff + env * np.exp(-t / decay), q=2.0, block=64) * np.exp(-t / (length * 0.4))
        self.add('lead', beat, fade(x), gain, pan=pan, rev=rev, dly=dly)
        self.mark(beat, role, midi(note))

    def keys(self, beat, notes, beats, gain=0.3, rev=0.4, dly=0.15):
        """Piano électrique par modulation de fréquence, avec un trémolo stéréo."""
        sec = beats * self.spb + 0.25
        t = t_axis(sec)
        x = np.zeros(len(t))
        for note in notes:
            f = hz(note)
            mod = np.sin(2 * np.pi * f * t) * (1.3 * np.exp(-t / 0.5) + 0.25)
            tine = np.sin(2 * np.pi * f * 14 * t) * np.exp(-t / 0.02) * 0.08
            x += (np.sin(2 * np.pi * f * t + mod) + tine) * np.exp(-t / 1.4)
        x /= len(notes) ** 0.6
        trem = 0.22 * np.sin(2 * np.pi * 4.6 * t)
        self.add('music', beat, fade(np.stack([x * (1 + trem), x * (1 - trem)], 1), 0.006, 0.12), gain, rev=rev, dly=dly)
        self.mark(beat, 'hook', max(midi(n) for n in notes))

    def lead(self, beat, note, beats, gain=0.22, cutoff=4200, glide_from=None, vib=0.006, rev=0.35, dly=0.35):
        sec = beats * self.spb
        t = t_axis(sec)
        f = np.full(len(t), hz(note))
        if glide_from:
            f *= (hz(glide_from) / hz(note)) ** np.exp(-t / 0.05)
        f *= 1 + vib * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.2)
        lr = [sum(saw(f * d, sec, self.rng.random()) for d in ds) / 2.4
              for ds in ((0.991, 1.0, 1.006), (0.994, 1.003, 1.01))]
        x = filt(np.stack(lr, 1), 'low', cutoff)
        self.add('lead', beat, fade(x, 0.012, 0.05), gain, rev=rev, dly=dly)
        self.mark(beat, 'lead', midi(note))

    def vox(self, beat, note, beats, vowels=('e', 'i'), gain=0.35, pan=0.0, rev=0.35, dly=0.3):
        """Voix synthétique : une source en dent de scie passée dans des formants qui glissent."""
        forms = {'a': (750, 1200, 2600), 'e': (500, 1900, 2550), 'i': (300, 2300, 3000),
                 'o': (450, 850, 2500), 'u': (330, 750, 2400), 'h': (600, 1400, 2500)}
        sec = beats * self.spb
        t = t_axis(sec)
        k = t / sec
        f = hz(note) * (1 - 0.07 * np.exp(-t / 0.035)) * (1 + 0.01 * np.sin(2 * np.pi * 6 * t))
        src = saw(f, sec) + self.noise(sec) * 0.08
        a, b = forms[vowels[0]], forms[vowels[1]]
        x = sum(sweep(src, a[i] + (b[i] - a[i]) * k, q=7 + i * 3, kind='band', block=64) * g
                for i, g in enumerate((1.0, 0.75, 0.4)))
        self.add('lead', beat, fade(np.tanh(x * 3), 0.015, 0.05), gain, pan=pan, rev=rev, dly=dly)
        self.mark(beat, 'vox', midi(note))

    def acid(self, line, start_beat, cutoff, res=0.86, envmod=2600, gain=0.34, drive=3.0):
        """Ligne de 303 : liste de (pas, note, accent, glissé) sur des doubles-croches."""
        step = self.spb / 4
        total = max(p for p, *_ in line) + 2
        n = int(total * step * SR)
        freq = np.zeros(n)
        amp = np.zeros(n)
        cut = np.zeros(n)
        prev = None
        for idx, (pos, note, accent, slide) in enumerate(line):
            i = int(pos * step * SR)
            slid_next = slide and idx + 1 < len(line) and line[idx + 1][0] == pos + 1
            j = min(n, i + int(step * SR * (1.0 if slid_next else 0.62)))
            t = np.arange(j - i) / SR
            target = hz(note)
            tied = prev is not None and prev[1] and prev[0] + 1 == pos
            freq[i:] = target
            if tied:
                freq[i:j] = target + (hz(prev[2]) - target) * np.exp(-t / 0.028)
            amp[i:j] = 1.25 if accent else 0.85
            c = cutoff(start_beat + pos / 4)
            cut[i:j] = c + envmod * (1.5 if accent else 0.75) * np.exp(-t / (0.09 if accent else 0.14)) * min(1, c / 900 + 0.35)
            if j < n:
                cut[j:] = c
            prev = (pos, slide, note)
            self.mark(start_beat + pos / 4, 'lead', midi(note))
        osc = saw(np.maximum(freq, 20), n / SR)[:n]
        g = 0.0
        a = int(0.003 * SR)
        amp = np.convolve(amp, np.ones(a) / a, mode='same')
        # Filtre en échelle à 4 pôles, échantillon par échantillon.
        out = np.empty(n)
        s1 = s2 = s3 = s4 = 0.0
        coef = (1 - np.exp(-2 * np.pi * np.clip(cut, 40, 11000) / SR)).tolist()
        k = res * 4.0
        tanh = math.tanh
        for i, (x, g) in enumerate(zip(osc.tolist(), coef)):
            u = tanh(x * 0.9 - k * s4 * 0.98)
            s1 += g * (u - s1)
            s2 += g * (s1 - s2)
            s3 += g * (s2 - s3)
            s4 += g * (s3 - s4)
            out[i] = s4
        x = np.tanh(out * drive * (1 + k * 0.3)) * amp
        self.add('lead', start_beat, filt(x, 'high', 120), gain, rev=0.16, dly=0.28)

    # -- mixage ------------------------------------------------------------
    def mixdown(self, pump=0.75, gains=None) -> np.ndarray:
        gains = gains or {}
        n = len(self.rev)
        duck = np.ones(n)
        dn = int(self.spb * 0.9 * SR)
        td = np.arange(dn) / SR
        curve = 1 - np.clip(1 - (td / (self.spb * 0.62)) ** 1.6, 0, 1)
        curve[:int(0.004 * SR)] = np.linspace(1, 0, int(0.004 * SR))
        for b in self.kicks:
            i = int(b * self.spb * SR)
            j = min(n, i + dn)
            duck[i:j] = np.minimum(duck[i:j], curve[:j - i])
        depth = {'kick': 0, 'drums': 0.15, 'bass': 1.0, 'music': 0.9, 'lead': 0.55, 'fx': 0.4}

        # Écho ping-pong à la croche pointée.
        d = int(self.spb * 0.75 * SR)
        src = filt(filt(self.dly, 'high', 300), 'low', 5500)
        echo = np.zeros_like(src)
        tap = src.mean(1)
        for r in range(1, 6):
            if d * r >= n:
                break
            echo[d * r:, r % 2] += tap[:n - d * r] * 0.55 ** (r - 1)
        ir_t = t_axis(2.2)
        ir = np.stack([self.noise(2.2), self.noise(2.2)], 1) * np.exp(-ir_t / 0.42)[:, None]
        ir = filt(filt(ir, 'high', 280), 'low', 7000)
        ir[:int(0.018 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum(0))
        send = self.rev + echo * 0.25
        verb = np.stack([fftconvolve(send[:, c], ir[:, c])[:n] for c in (0, 1)], 1)

        mix = np.zeros((n, 2))
        for name, data in self.bus.items():
            g = gains.get(name, MIX[name])
            if name == 'bass':
                data = filt(data, 'high', 30)
            elif name in ('music', 'lead'):
                data = filt(data, 'high', 170)
            if name == 'drums' and np.abs(data).max() > 0:
                # Compression parallèle : la batterie colle et claque.
                peak = np.percentile(np.abs(data), 99.9) + 1e-9
                data = data + compress(data, peak * 0.22, 6.0, 0.004, 0.09) * 0.7
                g *= 0.75
            mix += data * g * (1 - pump * depth[name] * (1 - duck))[:, None]
        wet = (verb * 0.9 + echo * 0.8) * (1 - pump * 0.6 * (1 - duck))[:, None]
        mix += wet
        # Basses en mono, un peu d'air en haut, saturation douce puis limiteur.
        low = filt(mix, 'low', 130)
        mix = mix - low + low.mean(1, keepdims=True)
        mix += filt(mix, 'high', 2000, 1) * 0.42
        mix = filt(mix, 'high', 28)
        end = int((self.bars * 4 * self.spb + 1.5) * SR)
        mix = mix[:end]
        # Courbe de niveau du morceau (en mesures) : le drop doit frapper plus fort que le reste.
        if self.levels:
            bar = 4 * self.spb * SR
            xs, ys = zip(*self.levels)
            mix *= np.interp(np.arange(len(mix)) / bar, xs, ys)[:, None]
        mix /= np.percentile(np.abs(mix), 99.5) + 1e-9
        mix = compress(mix, 0.5, 2.2, 0.025, 0.14)  # la « colle » du mix
        mix /= np.percentile(np.abs(mix), 99.3) + 1e-9
        mix = limit(np.tanh(mix * 0.75) / np.tanh(0.75))
        tail = int(1.2 * SR)
        mix[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 1.5
        return mix
