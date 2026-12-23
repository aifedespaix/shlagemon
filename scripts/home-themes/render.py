"""Rend les musiques d'accueil : python scripts/home-themes/render.py [--out DIR] [id ...]"""
import argparse
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / 'character-themes'))
from engine import render  # noqa: E402
from songs import FESTIVAL_TRACKS, TRACKS  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('ids', nargs='*')
ap.add_argument('--out', type=Path)
ap.add_argument('--mp3', action='store_true')
a = ap.parse_args()
MUSICS = HERE.parent.parent / 'public/audio/musics'
jobs = [(t, a.out or MUSICS / 'home') for t in TRACKS] + [(t, a.out or MUSICS / 'festival') for t in FESTIVAL_TRACKS]
for (tid, title, build), out in jobs:
    if a.ids and tid not in a.ids:
        continue
    song = build()
    ogg = render(song, out / f'{tid}.ogg')
    secs = song.length * 60 / song.tempo
    print(f'{tid}: {secs:.1f}s')
    if a.mp3:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(ogg), '-b:a', '128k', str(ogg.with_suffix('.mp3'))], check=True)
