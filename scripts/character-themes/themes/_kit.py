"""Small helpers shared by the themes: strict bars, pads, GM drum patterns."""
from engine import chord, midi

KICK, SNARE, CLAP, HAT, OPEN_HAT, TOM, CRASH, COWBELL = 36, 38, 39, 42, 46, 47, 49, 56


def bars(song, part, bar0, phrases, **kw):
    """Write one phrase per bar; each must fill the bar exactly."""
    for i, ph in enumerate(phrases):
        total = sum(b for _, b in ph)
        assert abs(total - song.bpb) < 1e-6, f'bar {bar0 + i}: {total} beats, expected {song.bpb}'
        song.melody(part, bar0 + i, ph, **kw)


def pad(song, part, bar, sym, octave=3, vel=70, length=None, extra=0):
    """Hold a whole chord for a bar."""
    t = bar * song.bpb
    for n in chord(sym, octave):
        part.add(t, (length or song.bpb) * 0.97, n + extra, vel + song.rng.randint(-4, 4))
    song.length = max(song.length, (bar + 1) * song.bpb)


def hit(song, part, beat, length, pitch, vel=90):
    part.add(beat, length, pitch, vel + song.rng.randint(-5, 5))


def root(sym, octave=2):
    return chord(sym, octave)[0]


def fifth(sym, octave=2):
    return chord(sym, octave)[0] + 7


def drum_bar(song, d, bar, pattern, vel=90):
    """pattern: {note: [beats within the bar]}"""
    t = bar * song.bpb
    for note, beats in pattern.items():
        for b in beats:
            d.add(t + b, 0.2, note, vel + song.rng.randint(-8, 6))
