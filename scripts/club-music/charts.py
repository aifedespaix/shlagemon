"""Partitions du jeu de rythme, tirées des évènements des morceaux.

Une note : [instant en ms, couloir 0-3 (← ↓ ↑ →), durée tenue en ms (option)].
"""
from __future__ import annotations

from songs import FORM

PRIORITY = {'lead': 3.2, 'hook': 3.0, 'vox': 2.8, 'clap': 2.0, 'bass': 1.6, 'kick': 1.4}
# difficulté : (grille et écart minimal en beats, notes par mesure selon la section)
LEVELS = {
    'easy': (1.0, {'intro': 2, 'drop': 3, 'break': 2, 'climax': 4, 'outro': 2}),
    'normal': (0.5, {'intro': 3, 'drop': 5, 'break': 3, 'climax': 6, 'outro': 2}),
    'hard': (0.25, {'intro': 4, 'drop': 8, 'break': 5, 'climax': 10, 'outro': 3}),
}


def section_of(bar: int, form) -> str:
    return next(name for name, start, length in form if start <= bar < start + length)


def chart(track, level: str) -> list[list[int]]:
    grid, density = LEVELS[level]
    form = getattr(track, 'form', FORM)
    bars = track.bars
    events: dict[float, tuple[float, int, str]] = {}
    for beat, role, pitch in track.marks:
        if role not in PRIORITY or abs(beat / grid - round(beat / grid)) > 1e-6:
            continue
        score = PRIORITY[role] + (0.5 if beat % 1 == 0 else 0)
        if beat not in events or score > events[beat][0]:
            events[beat] = (score, pitch, role)

    chosen: list[float] = []
    for bar in range(1, bars - 1):
        name = section_of(bar, form)
        inside = sorted((b for b in events if bar * 4 <= b < bar * 4 + 4),
                        key=lambda b: (-events[b][0] - (0.6 if b % 4 == 0 else 0), (b * 7.31) % 1.7))
        picked: list[float] = []
        for b in inside:
            if len(picked) >= density[name]:
                break
            if all(abs(b - o) >= grid - 1e-6 for o in picked + chosen[-4:]):
                picked.append(b)
        chosen += sorted(picked)
    chosen.append((bars - 2) * 4.0 + 4)

    notes: list[list[int]] = []
    lane, last_pitch, repeat, side = 1, None, 0, 0
    for index, beat in enumerate(chosen):
        _, pitch, role = events.get(beat, (0, 60, 'kick'))
        name = section_of(min(bars - 1, int(beat // 4)), form)
        if role in ('kick', 'clap'):
            side ^= 1
            new = (0, 3)[side] if role == 'clap' else (1, 2)[side]
        else:
            step = 0 if last_pitch is None else (pitch > last_pitch) - (pitch < last_pitch)
            if step and abs(pitch - last_pitch) > 7:
                step *= 2
            new = lane + step
            if new < 0 or new > 3:
                new = lane - step
            new = max(0, min(3, new))
            last_pitch = pitch
        gap_before = beat - chosen[index - 1] if index else 9
        # Pas plus de deux fois la même flèche, ni de répétition en doubles-croches.
        if new == lane and (repeat >= 1 or gap_before < 0.5):
            new = (new + (1 if new < 2 else -1)) % 4
        repeat = repeat + 1 if new == lane else 0
        lane = new

        time = round((beat + swing_of(track, beat)) * track.spb * 1000)
        note = [time, lane]
        nxt = chosen[index + 1] if index + 1 < len(chosen) else beat + 4
        if name == 'break' and nxt - beat >= 1.5 and beat % 1 == 0:
            note.append(round(min(2.0, nxt - beat - 0.5) * track.spb * 1000))
        notes.append(note)
        # Flèches doubles sur les temps forts du final.
        strong = beat % 4 == 0 and name == 'climax'
        if (level == 'hard' and name in ('climax', 'drop') and beat % 4 == 0) or (level == 'normal' and strong and int(beat // 4) % 2 == 0):
            notes.append([time, 3 - lane])
    return notes


def swing_of(track, beat: float) -> float:
    step = beat * 4
    odd = abs(step - round(step)) < 0.01 and int(round(step)) % 2 == 1
    return track.swing if odd else 0.0


def description(track) -> dict:
    """Tout ce que le jeu sait d'un morceau."""
    bar_ms = 4 * track.spb * 1000
    return {
        'bpm': track.bpm,
        'sections': [[name, round(start * bar_ms)] for name, start, _ in getattr(track, 'form', FORM)],
        'charts': {level: chart(track, level) for level in LEVELS},
    }
