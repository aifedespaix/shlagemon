"""Tiny composition engine for Shlagémon character themes.

A theme is written as code: a tempo, two or three General MIDI instruments,
a melody written as note strings and a chord grid. The engine turns that into
a MIDI file, renders it with FluidSynth (FluidR3 GM soundfont), normalises the
loudness and encodes the .ogg the game loads.

Wrong notes are written on purpose, never random, so each theme keeps the
same jokes every time it is rendered:

- ``"F5~"``   slip: a semitone-off grace note, then the right note (fumbled)
- ``"F5!"``   plain wrong note: a semitone too high (``"F5!-"``: too low)
- ``"F5?"``   sour note: the right pitch, but it sags flat while it is held
- ``"r"``     rest
"""
from __future__ import annotations

import random
import re
import subprocess
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

import mido

TICKS = 480  # ticks per beat
NOTE_RE = re.compile(r'^([A-G])([#b]?)(-?\d)(.*)$')
SEMI = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

CHORD_SHAPES = {
    '': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10),
    'maj7': (0, 4, 7, 11), 'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9),
    '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), 'sus4': (0, 5, 7), 'aug': (0, 4, 8),
}
CHORD_RE = re.compile(r'^([A-G][#b]?)(.*)$')


def midi(name: str) -> int:
    m = NOTE_RE.match(name)
    if not m:
        raise ValueError(f'bad note {name!r}')
    letter, acc, octave, _ = m.groups()
    n = SEMI[letter] + (1 if acc == '#' else -1 if acc == 'b' else 0)
    return 12 * (int(octave) + 1) + n


def chord(symbol: str, octave: int = 3) -> list[int]:
    """'Am' -> MIDI notes, root in the given octave."""
    m = CHORD_RE.match(symbol)
    root, kind = m.groups()
    base = midi(f'{root}{octave}')
    return [base + i for i in CHORD_SHAPES[kind]]


@dataclass
class Note:
    start: float  # beats
    length: float
    pitch: int
    velocity: int
    bend: str | None = None  # 'sag' = pitch drifts flat while held


@dataclass
class Part:
    name: str
    program: int
    channel: int
    volume: int = 100
    pan: int = 64
    reverb: int = 40
    notes: list[Note] = field(default_factory=list)

    def add(self, start, length, pitch, velocity, bend=None):
        self.notes.append(Note(start, length, pitch, velocity, bend))


class Song:
    def __init__(self, tempo: float, beats_per_bar: int = 4, seed: int = 1):
        self.tempo = tempo
        self.bpb = beats_per_bar
        self.parts: list[Part] = []
        self.rng = random.Random(seed)
        self.length = 0.0

    def part(self, name, program, **kw) -> Part:
        used = {q.channel for q in self.parts}
        channel = next(c for c in range(16) if c != 9 and c not in used)
        p = Part(name, program, channel=channel, **kw)
        self.parts.append(p)
        return p

    def drums(self, name='batterie', **kw) -> Part:
        """The General MIDI kit, on channel 10. Pitches are percussion notes:
        36 kick, 38 snare, 42 closed hat, 46 open hat, 47 tom, 49 crash, 56 cowbell."""
        p = Part(name, 0, channel=9, **kw)
        self.parts.append(p)
        return p

    # -- writing helpers -------------------------------------------------
    def melody(self, part: Part, bar: int, phrase: list[tuple[str, float]],
               velocity: int = 90, legato: float = 0.92, octave_shift: int = 0) -> int:
        """Write (note, beats) pairs from the given bar. Returns the next bar."""
        t = bar * self.bpb
        for name, beats in phrase:
            if name != 'r':
                pitch = midi(name) + 12 * octave_shift
                mark = NOTE_RE.match(name).group(4)
                vel = velocity + self.rng.randint(-8, 6)
                if mark.startswith('~'):  # fumbled: wrong grace note, then right one
                    grace = min(0.12, beats / 4)
                    part.add(t, grace, pitch + 1, vel - 10)
                    part.add(t + grace, (beats - grace) * legato, pitch, vel)
                elif mark.startswith('!'):
                    part.add(t, beats * legato, pitch + (-1 if mark == '!-' else 1), vel + 6)
                elif mark.startswith('?'):
                    part.add(t, beats * legato, pitch, vel, bend='sag')
                else:
                    part.add(t, beats * legato, pitch, vel)
            t += beats
        self.length = max(self.length, t)
        return -(-int(t * 1000) // int(self.bpb * 1000))

    def grid(self, bar: int, chords: list[str], pattern, *parts: Part) -> int:
        """Lay one chord per bar with an accompaniment pattern function."""
        for i, sym in enumerate(chords):
            pattern(self, bar + i, i, sym, *parts)
        self.length = max(self.length, (bar + len(chords)) * self.bpb)
        return bar + len(chords)

    # -- output ----------------------------------------------------------
    def to_midi(self, path: Path, humanize_ms: float = 10):
        mf = mido.MidiFile(ticks_per_beat=TICKS)
        tempo = mido.bpm2tempo(self.tempo)
        jitter = humanize_ms / 1000 * self.tempo / 60  # in beats
        for p in self.parts:
            tr = mido.MidiTrack()
            mf.tracks.append(tr)
            tr.append(mido.MetaMessage('set_tempo', tempo=tempo, time=0))
            ch = p.channel
            tr += [
                mido.Message('program_change', program=p.program, channel=ch, time=0),
                mido.Message('control_change', control=7, value=p.volume, channel=ch, time=0),
                mido.Message('control_change', control=10, value=p.pan, channel=ch, time=0),
                mido.Message('control_change', control=91, value=p.reverb, channel=ch, time=0),
            ]
            events = []
            for n in p.notes:
                j = self.rng.uniform(-jitter, jitter)
                s = max(0, n.start + j)
                e = s + n.length
                vel = max(1, min(127, n.velocity))
                events.append((s, 1, mido.Message('note_on', note=n.pitch, velocity=vel, channel=ch)))
                events.append((e, 0, mido.Message('note_off', note=n.pitch, velocity=0, channel=ch)))
                if n.bend == 'sag':
                    steps = 16
                    for k in range(steps + 1):
                        when = s + n.length * (0.25 + 0.75 * k / steps)
                        val = int(-2600 * (k / steps) ** 1.5)  # about a quarter tone and a bit flat
                        events.append((when, 2, mido.Message('pitchwheel', pitch=val, channel=ch)))
                    events.append((e + 0.001, 3, mido.Message('pitchwheel', pitch=0, channel=ch)))
            events.sort(key=lambda x: (x[0], x[1]))
            last = 0
            for when, _, msg in events:
                tick = int(round(when * TICKS))
                msg.time = tick - last
                last = tick
                tr.append(msg)
            # silent event two bars after the end, so the reverb tail is rendered
            end = int((self.length + 2 * self.bpb) * TICKS)
            tr.append(mido.Message('control_change', control=64, value=0, channel=ch, time=max(0, end - last)))
        mf.save(path)


SOUNDFONT = '/usr/share/sounds/sf2/FluidR3_GM.sf2'


def render(song: Song, out_ogg: Path, lufs: float = -16.0):
    """MIDI -> FluidSynth WAV -> loudness-normalised, trimmed .ogg."""
    out_ogg.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        mid = Path(d) / 'theme.mid'
        wav = Path(d) / 'theme.wav'
        song.to_midi(mid)
        subprocess.run(['fluidsynth', '-ni', '-g', '0.6', '-r', '44100',
                        '-R', '1', '-C', '1', '-F', str(wav), SOUNDFONT, str(mid)],
                       check=True, capture_output=True)
        looped = Path(d) / 'looped.wav'
        _fold_tail(wav, looped, song.length * 60 / song.tempo)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(looped),
                        '-af', f'loudnorm=I={lufs}:TP=-1.5:LRA=11:linear=true',
                        '-ar', '44100', '-ac', '2', '-c:a', 'libvorbis', '-q:a', '5', str(out_ogg)],
                       check=True)
    return out_ogg


def _fold_tail(src: Path, dst: Path, seconds: float):
    """Cut the render at the loop point and mix the reverb tail that rings
    past it onto the start, so the game's loop has no click or gap."""
    import wave
    import numpy as np
    with wave.open(str(src)) as w:
        rate, ch = w.getframerate(), w.getnchannels()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, ch).astype(np.float32)
    cut = int(round(seconds * rate))
    body = data[:cut].copy()
    rest = data[cut:]
    n = min(len(rest), len(body))
    body[:n] += rest[:n]
    body = np.clip(body, -32768, 32767).astype(np.int16)
    with wave.open(str(dst), 'wb') as w:
        w.setnchannels(ch)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(body.tobytes())
