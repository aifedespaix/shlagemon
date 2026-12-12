/**
 * Sounds of the cybercafé PC and of its games, synthesised with the Web Audio
 * API like the combat sounds (see `synthSfx.ts`): no file to download.
 *
 * - `pc*`: the computer itself (boot, login, shutdown, click, windows, mail).
 * - `g*`: the games (tap, flag, slide, push, wrong move, win, lose, boom…).
 * - `barClink`: glasses touching, before the gulp of a round at the bar.
 * - `stepA` / `stepB`: footsteps of the trip on the map (left, right).
 */
import { bus, hz, jingle, note, sweep } from './synthSfx'

export type PcSfxKind
  = | 'pcBoot' | 'pcLogin' | 'pcShutdown' | 'pcClick' | 'pcOpen' | 'pcClose' | 'pcNotify'
    | 'gTap' | 'gMark' | 'gToggle' | 'gSlide' | 'gPush' | 'gWrong' | 'gWin' | 'gLose' | 'gBoom'
    | 'gChessMove' | 'gChessTake' | 'gCoin'
    | 'barClink'
    | 'stepA' | 'stepB'

type Player = (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void

const PLAYERS: Record<PcSfxKind, Player> = {
  // Démarrage de tour : ventilateur qui s'emballe, bip, petit jingle, « pouet » un peu faux.
  pcBoot: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 2.4)
    sweep(ctx, o, 0, 0.7, 120, 900, 0.3, 0.6)
    note(ctx, o, {
      at: 0.7,
      f: 1760,
      d: 0.09,
      wave: 'square',
      g: 0.12,
    })
    ;[0, 4, 7, 12].forEach((s, i) => {
      note(ctx, o, {
        at: 0.95 + i * 0.16,
        f: hz(s + 3),
        d: 0.3,
        wave: 'sine',
        g: 0.3,
      })
      note(ctx, o, {
        at: 0.95 + i * 0.16,
        f: hz(s + 27),
        d: 0.12,
        wave: 'sine',
        g: 0.1,
      })
    })
    // Le « pouet » : une note de clarinette qui retombe, un demi-ton trop bas.
    note(ctx, o, {
      at: 1.62,
      f: hz(4),
      to: hz(1.6),
      d: 0.38,
      wave: 'sawtooth',
      g: 0.16,
    })
  },
  pcLogin: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    note(ctx, o, {
      at: 0,
      f: hz(27),
      d: 0.12,
      wave: 'sine',
      g: 0.3,
    })
    note(ctx, o, {
      at: 0.09,
      f: hz(34),
      d: 0.3,
      wave: 'sine',
      g: 0.28,
    })
  },
  // Le jingle de démarrage à l'envers, qui s'éteint.
  pcShutdown: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    ;[12, 7, 4, 0].forEach((s, i) => {
      note(ctx, o, {
        at: i * 0.15,
        f: hz(s + 3),
        d: 0.28,
        wave: 'sine',
        g: 0.28 * (1 - i * 0.15),
      })
    })
    sweep(ctx, o, 0.5, 0.6, 700, 90, 0.25, 0.6)
  },
  pcClick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.1)
    note(ctx, o, {
      at: 0,
      f: 1500,
      to: 700,
      d: 0.035,
      wave: 'square',
      g: 0.1,
    })
  },
  pcOpen: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: 420,
      to: 840,
      d: 0.1,
      wave: 'triangle',
      g: 0.2,
    })
    sweep(ctx, o, 0, 0.1, 900, 2400, 0.12)
  },
  pcClose: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: 760,
      to: 360,
      d: 0.1,
      wave: 'triangle',
      g: 0.2,
    })
  },
  // Un nouveau message : deux notes, la seconde plus haute.
  pcNotify: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.7)
    note(ctx, o, {
      at: 0,
      f: hz(14),
      d: 0.14,
      wave: 'sine',
      g: 0.3,
    })
    note(ctx, o, {
      at: 0.12,
      f: hz(21),
      d: 0.3,
      wave: 'sine',
      g: 0.3,
    })
    note(ctx, o, {
      at: 0.12,
      f: hz(33),
      d: 0.1,
      wave: 'sine',
      g: 0.08,
    })
  },

  gTap: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.15)
    note(ctx, o, {
      at: 0,
      f: 620 * (0.95 + Math.random() * 0.1),
      to: 380,
      d: 0.06,
      wave: 'triangle',
      g: 0.3,
    })
  },
  // Un drapeau ou une marque posée : « tchic » plus aigu.
  gMark: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.15)
    note(ctx, o, {
      at: 0,
      f: 1100,
      to: 820,
      d: 0.05,
      wave: 'square',
      g: 0.1,
    })
    sweep(ctx, o, 0, 0.04, 3200, 2000, 0.1)
  },
  gToggle: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.2)
    note(ctx, o, {
      at: 0,
      f: 260,
      to: 180,
      d: 0.05,
      wave: 'square',
      g: 0.14,
    })
    note(ctx, o, {
      at: 0.04,
      f: 880,
      d: 0.06,
      wave: 'sine',
      g: 0.14,
    })
  },
  gSlide: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    sweep(ctx, o, 0, 0.14, 600, 2200, 0.3)
    note(ctx, o, {
      at: 0.11,
      f: 300,
      to: 160,
      d: 0.05,
      wave: 'sine',
      g: 0.3,
    })
  },
  // Une caisse poussée : raclement sourd.
  gPush: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    sweep(ctx, o, 0, 0.16, 500, 220, 0.5, 0.8)
    note(ctx, o, {
      at: 0.02,
      f: 130,
      to: 70,
      d: 0.14,
      wave: 'sine',
      g: 0.6,
    })
  },
  gWrong: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: 190,
      d: 0.09,
      wave: 'square',
      g: 0.15,
    })
    note(ctx, o, {
      at: 0.1,
      f: 150,
      d: 0.12,
      wave: 'square',
      g: 0.15,
    })
  },
  gWin: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.4)
    jingle(ctx, o, [3, 7, 10, 15], 0.1, 'triangle', 0.24, 0.6)
  },
  // Perdu : trombone triste qui descend, un peu faux.
  gLose: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.4)
    ;[7, 6, 5].forEach((s, i) => {
      note(ctx, o, {
        at: i * 0.22,
        f: hz(s),
        d: 0.24,
        wave: 'sawtooth',
        g: 0.15,
      })
    })
    note(ctx, o, {
      at: 0.66,
      f: hz(4),
      to: hz(-6),
      d: 0.6,
      wave: 'sawtooth',
      g: 0.16,
    })
  },
  gBoom: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    sweep(ctx, o, 0, 0.5, 1800, 120, 0.9, 0.5)
    note(ctx, o, {
      at: 0,
      f: 110,
      to: 38,
      d: 0.5,
      wave: 'sine',
      g: 0.8,
    })
  },
  // Pièce de bois posée sur l'échiquier.
  gChessMove: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.2)
    note(ctx, o, {
      at: 0,
      f: 520 * (0.97 + Math.random() * 0.06),
      to: 240,
      d: 0.07,
      wave: 'triangle',
      g: 0.4,
    })
    sweep(ctx, o, 0, 0.04, 2400, 1200, 0.2)
  },
  gChessTake: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: 420,
      to: 160,
      d: 0.1,
      wave: 'triangle',
      g: 0.5,
    })
    note(ctx, o, {
      at: 0.06,
      f: 300,
      to: 130,
      d: 0.1,
      wave: 'triangle',
      g: 0.4,
    })
    sweep(ctx, o, 0, 0.07, 2600, 900, 0.3)
  },
  gCoin: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    note(ctx, o, {
      at: 0,
      f: hz(26),
      d: 0.07,
      wave: 'square',
      g: 0.1,
    })
    note(ctx, o, {
      at: 0.07,
      f: hz(33),
      d: 0.28,
      wave: 'square',
      g: 0.1,
    })
  },
  // Deux verres qui trinquent.
  barClink: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    note(ctx, o, {
      at: 0,
      f: 2637,
      d: 0.45,
      wave: 'sine',
      g: 0.22,
    })
    note(ctx, o, {
      at: 0,
      f: 3951,
      d: 0.3,
      wave: 'sine',
      g: 0.12,
    })
    note(ctx, o, {
      at: 0.012,
      f: 2793,
      d: 0.4,
      wave: 'sine',
      g: 0.16,
    })
    sweep(ctx, o, 0, 0.03, 6000, 3000, 0.15)
  },
  // Pas sur la carte : « toc » sourd + un peu de gravier. B est un cran plus aigu.
  stepA: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.2)
    note(ctx, o, {
      at: 0,
      f: 150 * (0.95 + Math.random() * 0.1),
      to: 70,
      d: 0.08,
      wave: 'sine',
      g: 0.5,
    })
    sweep(ctx, o, 0, 0.06, 1800, 700, 0.18, 0.8)
  },
  stepB: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.2)
    note(ctx, o, {
      at: 0,
      f: 175 * (0.95 + Math.random() * 0.1),
      to: 80,
      d: 0.08,
      wave: 'sine',
      g: 0.45,
    })
    sweep(ctx, o, 0, 0.06, 2200, 800, 0.16, 0.8)
  },
}

export function isPcSfx(kind: string): kind is PcSfxKind {
  return kind in PLAYERS
}

export function playPcSfx(ctx: BaseAudioContext, destination: AudioNode, kind: PcSfxKind, volume: number): void {
  if (volume > 0)
    PLAYERS[kind](ctx, destination, volume)
}
