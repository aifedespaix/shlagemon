"""Render character themes to public/audio/musics/character/<id>.ogg.

    python scripts/character-themes/render.py                # every theme
    python scripts/character-themes/render.py patrick_balkanaille --out /tmp

Needs: fluidsynth, the FluidR3 GM soundfont (apt: fluidsynth fluid-soundfont-gm),
ffmpeg, and the Python packages mido and numpy.
"""
import argparse
import importlib
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from engine import render  # noqa: E402

DEFAULT_OUT = HERE.parent.parent / 'public/audio/musics/character'

ap = argparse.ArgumentParser()
ap.add_argument('themes', nargs='*')
ap.add_argument('--out', type=Path, default=DEFAULT_OUT)
args = ap.parse_args()
names = args.themes or sorted(p.stem for p in (HERE / 'themes').glob('*.py') if not p.stem.startswith('_'))
for name in names:
    mod = importlib.import_module(f'themes.{name}')
    out = render(mod.build(), args.out / f'{mod.ID}.ogg')
    print(out)
