"""Pascal Proute, roi de la Plaine Kékette : générique d'édition spéciale.

Cuivres synthétiques et timbales dramatiques. Toutes les 8 mesures,
l'orchestre est coupé net en pleine phrase (« coupez-lui le micro »), puis
deux mesures de jingle de pub guilleret, et on repart comme si de rien.
Fin de boucle : le thermomètre explose (glockenspiel qui monte et claque).
"""
from engine import Song, chord, midi
from themes._kit import bars, drum_bar, hit, pad, root, KICK, SNARE, HAT, CRASH

ID = 'pascal-proute'

CH = ['Am', 'Am', 'F', 'G', 'Am', 'E7']
MEL = [
    [('A4', .5), ('A4', .5), ('C5', 1), ('E5', 1), ('D5', .5), ('C5', .5)],
    [('A4', 1), ('C5', .5), ('E5', .5), ('A5', 2)],
    [('F5', 1), ('E5', .5), ('D5', .5), ('C5', 1), ('A4', 1)],
    [('G4', .5), ('G4', .5), ('B4', 1), ('D5', 1), ('G5', 1)],
    [('A5', 1), ('E5', .5), ('E5', .5), ('C5', 1), ('A4', 1)],
    [('G#4', 1), ('B4', 1), ('E5', 1), ('B4', .5), ('G#4', .5)],
]


def build() -> Song:
    s = Song(tempo=138, beats_per_bar=4, seed=11)
    brass = s.part('cuivres', 62, volume=108, pan=64, reverb=45)
    strings = s.part('cordes', 48, volume=88, pan=64, reverb=55)
    timp = s.part('timbales', 47, volume=112, pan=64, reverb=50)
    orch = s.part('coup', 55, volume=100, pan=64, reverb=40)
    vibes = s.part('vibraphone', 11, volume=100, pan=40, reverb=30)
    epiano = s.part('piano elec', 4, volume=84, pan=88, reverb=30)
    glock = s.part('glockenspiel', 9, volume=100, pan=64, reverb=40)
    d = s.drums(volume=100)

    for cycle in range(4):
        b0 = cycle * 8
        for i, sym in enumerate(CH):
            pad(s, strings, b0 + i, sym, 3, 62)
            t = (b0 + i) * 4
            hit(s, timp, t, 1.2, root(sym, 2) + 12, 100)
            hit(s, timp, t + 2, 1.2, root(sym, 2) + 12, 92)
            for k in range(4):  # roll at the end of each bar
                hit(s, timp, t + 3 + k * .25, .24, root(sym, 2) + 12, 70 + k * 6)
            if cycle % 2 == 1:
                drum_bar(s, d, b0 + i, {KICK: [0, 2], SNARE: [1, 3], HAT: [0, .5, 1, 1.5, 2, 2.5, 3, 3.5]}, 82)
        bars(s, brass, b0, MEL, velocity=94)
        # bar 6: one last orchestral hit, then the mic is cut
        hit(s, brass, (b0 + 6) * 4, 0.6, 81, 110)
        hit(s, orch, (b0 + 6) * 4, 0.5, 45, 112)
        # bar 7: the ad break
        t = (b0 + 7) * 4
        for k, n in enumerate(['C5', 'E5', 'G5', 'C6', 'G5', 'E5', 'C6', 'E6']):
            hit(s, vibes, t + k * .5, .5, midi(n), 86)
        for n in chord('C', 4):
            hit(s, epiano, t, 1.8, n, 70)
            hit(s, epiano, t + 2, 1.8, n, 66)
        s.length = max(s.length, (b0 + 8) * 4)
    # the thermometer: rising glockenspiel, then a clang
    t = 31 * 4 + 1
    for k, n in enumerate(['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'E6', 'G6']):
        hit(s, glock, t + k * .25, .3, midi(n), 70 + k * 6)
    hit(s, glock, t + 2.2, 1.2, midi('C7'), 118)
    d.add(t + 2.2, 1.0, CRASH, 100)
    return s
