"""Rend les morceaux de la boîte de nuit et les partitions du jeu de rythme.

    pip install numpy scipy        # et ffmpeg
    python3 scripts/club-music/render.py [--mp3 DOSSIER] [id ...]

Écrit public/audio/musics/club/<id>.ogg (à -14 LUFS en interne puis -16 comme
le reste du jeu) et src/data/nightclub/charts.json.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
import wave
from multiprocessing import Pool
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))
from charts import description  # noqa: E402
from songs import TRACKS  # noqa: E402
from synth import SR  # noqa: E402

LUFS = -16.0
# Intro et break en retrait, le break remonte jusqu'au drop.
LEVELS = [(0, 0.5), (3.9, 0.68), (4, 1.0), (15.95, 1.0), (16, 0.48), (20, 0.55),
          (23.5, 0.8), (24, 1.08), (39.9, 1.08), (40, 0.65), (42, 0.55)]


def render(job):
    tid, mp3_dir = job
    build = next(b for i, _, b in TRACKS if i == tid)
    track = build()
    track.levels = getattr(track, 'automation', LEVELS)
    audio = track.mixdown()
    out = ROOT / 'public/audio/musics/club' / f'{tid}.ogg'
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        wav = Path(d) / 'mix.wav'
        with wave.open(str(wav), 'wb') as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes())
        level = f'loudnorm=I={LUFS}:TP=-1.0:LRA=20:linear=true'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-af', level,
                        '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '5', str(out)], check=True)
        if mp3_dir:
            Path(mp3_dir).mkdir(parents=True, exist_ok=True)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(out), '-b:a', '192k',
                            str(Path(mp3_dir) / f'{tid}.mp3')], check=True)
    print(f'{tid}: {len(audio) / SR:.1f}s', flush=True)
    return tid, {**description(track), 'duration': round(len(audio) / SR * 1000)}


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--mp3')
    a = ap.parse_args()
    ids = a.ids or [i for i, _, _ in TRACKS]
    with Pool(4) as pool:
        done = dict(pool.map(render, [(i, a.mp3) for i in ids]))
    charts = ROOT / 'src/data/nightclub/charts.json'
    charts.parent.mkdir(parents=True, exist_ok=True)
    known = json.loads(charts.read_text()) if charts.exists() else {}
    known.update(done)
    charts.write_text(json.dumps({i: known[i] for i, _, _ in TRACKS if i in known}, separators=(',', ':')) + '\n')
