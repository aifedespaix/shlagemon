/**
 * Sounds of the cybercafé PC and of its games, synthesised with the Web Audio
 * API like the combat sounds (see `synthSfx.ts`): no file to download.
 *
 * - `pc*`: the computer itself (boot, login, shutdown, click, windows, mail).
 * - `g*`: the games (tap, flag, slide, push, wrong move, win, lose, boom…).
 * - `barClink`: glasses touching, before the gulp of a round at the bar.
 * - `stepA` / `stepB`: footsteps of the trip on the map (left, right).
 * - `boatHorn` / `boatStroke`: leaving the harbour, then the oars and the wash.
 */
import { bus, hz, jingle, note, sweep } from './synthSfx'

export type PcSfxKind
  = | 'pcBoot' | 'pcLogin' | 'pcShutdown' | 'pcClick' | 'pcOpen' | 'pcClose' | 'pcNotify'
    | 'gTap' | 'gMark' | 'gToggle' | 'gSlide' | 'gPush' | 'gWrong' | 'gWin' | 'gLose' | 'gBoom'
    | 'gChessMove' | 'gChessTake' | 'gCoin'
    | 'barClink'
    | 'slotLever' | 'slotTick' | 'slotStop' | 'slotWin' | 'slotJackpot' | 'slotLose'
    | 'czTab' | 'czPick' | 'czStep' | 'czExchange' | 'czCashOut' | 'czBuy' | 'czDeny'
    | 'rouSpin' | 'rouBall' | 'rouDrop' | 'rouSweep'
    | 'czEnter' | 'trTrump' | 'trKing' | 'trTrick' | 'pkKnock' | 'pkAllIn' | 'pkFold' | 'pkPot'
    | 'bjDeal' | 'bjFlip' | 'bjChip' | 'bjWin' | 'bjNatural' | 'bjPush' | 'bjLose'
    | 'stepA' | 'stepB' | 'boatHorn' | 'boatStroke'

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
  // --- Casino : machine à sous ---
  // Levier : ressort qui grince, puis « clac » mécanique.
  slotLever: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    sweep(ctx, o, 0, 0.22, 500, 1500, 0.2, 2)
    note(ctx, o, {
      at: 0.22,
      f: 120,
      to: 60,
      d: 0.1,
      wave: 'square',
      g: 0.3,
    })
    sweep(ctx, o, 0.22, 0.05, 2500, 900, 0.25)
  },
  // Cliquetis d'un rouleau qui défile.
  slotTick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.1)
    note(ctx, o, {
      at: 0,
      f: 900 * (0.92 + Math.random() * 0.16),
      to: 500,
      d: 0.03,
      wave: 'square',
      g: 0.06,
    })
    sweep(ctx, o, 0, 0.025, 3500, 1800, 0.08)
  },
  // Arrêt d'un rouleau : « tok » sec.
  slotStop: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: 220,
      to: 90,
      d: 0.12,
      wave: 'sine',
      g: 0.5,
    })
    sweep(ctx, o, 0, 0.05, 2800, 1000, 0.25)
  },
  // Petit gain : arpège gai et pièces qui tombent.
  slotWin: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.6)
    jingle(ctx, o, [3, 7, 10, 15], 0.09, 'square', 0.1, 0.5)
    for (let i = 0; i < 6; i++) {
      note(ctx, o, {
        at: 0.5 + i * 0.07,
        f: hz(30 + (i % 3) * 3),
        d: 0.1,
        wave: 'triangle',
        g: 0.14,
      })
    }
  },
  // Jackpot : fanfare, montée, pluie de pièces.
  slotJackpot: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 3.6)
    sweep(ctx, o, 0, 0.7, 300, 3000, 0.25, 1)
    ;[0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => {
      note(ctx, o, {
        at: 0.5 + i * 0.12,
        f: hz(s + 3),
        d: 0.25,
        wave: 'square',
        g: 0.12,
      })
      note(ctx, o, {
        at: 0.5 + i * 0.12,
        f: hz(s + 15),
        d: 0.2,
        wave: 'triangle',
        g: 0.14,
      })
    })
    for (let i = 0; i < 18; i++) {
      note(ctx, o, {
        at: 1.5 + i * 0.1 + Math.random() * 0.04,
        f: hz(28 + Math.floor(Math.random() * 10)),
        d: 0.12,
        wave: 'triangle',
        g: 0.14,
      })
    }
  },
  // Perdu : deux notes qui descendent, discrètes.
  slotLose: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    note(ctx, o, {
      at: 0,
      f: hz(0),
      to: hz(-3),
      d: 0.2,
      wave: 'triangle',
      g: 0.2,
    })
    note(ctx, o, {
      at: 0.2,
      f: hz(-5),
      to: hz(-12),
      d: 0.35,
      wave: 'triangle',
      g: 0.2,
    })
  },
  // --- Casino : guichet, salles, roulette ---
  // Changement d'onglet : petit « tic » de bois.
  czTab: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.2)
    note(ctx, o, {
      at: 0,
      f: hz(10),
      to: hz(4),
      d: 0.05,
      wave: 'triangle',
      g: 0.2,
    })
    sweep(ctx, o, 0, 0.03, 3500, 2000, 0.1)
  },
  // Choix d'une monnaie : deux jetons qui s'entrechoquent.
  czPick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: hz(26),
      d: 0.06,
      wave: 'triangle',
      g: 0.2,
    })
    note(ctx, o, {
      at: 0.05,
      f: hz(33),
      d: 0.14,
      wave: 'sine',
      g: 0.18,
    })
    sweep(ctx, o, 0, 0.03, 5500, 3000, 0.1)
  },
  // Quantité qui change : cliquetis très discret, un peu aléatoire.
  czStep: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.1)
    note(ctx, o, {
      at: 0,
      f: hz(22 + Math.floor(Math.random() * 3)),
      d: 0.03,
      wave: 'triangle',
      g: 0.1,
    })
    sweep(ctx, o, 0, 0.02, 4500, 3000, 0.06)
  },
  // Échange validé : tiroir-caisse (« ka-ching ») puis quelques pièces.
  czExchange: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.4)
    sweep(ctx, o, 0, 0.06, 2500, 900, 0.25)
    note(ctx, o, {
      at: 0.05,
      f: 2093,
      d: 0.09,
      wave: 'triangle',
      g: 0.22,
    })
    note(ctx, o, {
      at: 0.12,
      f: 3136,
      d: 0.7,
      wave: 'sine',
      g: 0.22,
    })
    note(ctx, o, {
      at: 0.12,
      f: 4186,
      d: 0.5,
      wave: 'sine',
      g: 0.08,
    })
    for (let i = 0; i < 5; i++) {
      note(ctx, o, {
        at: 0.35 + i * 0.065,
        f: hz(29 + (i % 3) * 2),
        d: 0.09,
        wave: 'triangle',
        g: 0.13,
      })
    }
  },
  // Encaissement des jetons : caisse plus pleine, pluie de pièces qui tombent dans un plateau.
  czCashOut: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 2.2)
    sweep(ctx, o, 0, 0.07, 2200, 800, 0.3)
    note(ctx, o, {
      at: 0.06,
      f: 1568,
      d: 0.1,
      wave: 'triangle',
      g: 0.24,
    })
    note(ctx, o, {
      at: 0.14,
      f: 2349,
      d: 0.9,
      wave: 'sine',
      g: 0.24,
    })
    note(ctx, o, {
      at: 0.14,
      f: 3136,
      d: 0.7,
      wave: 'sine',
      g: 0.1,
    })
    for (let i = 0; i < 14; i++) {
      note(ctx, o, {
        at: 0.4 + i * 0.07 + Math.random() * 0.03,
        f: hz(27 + Math.floor(Math.random() * 9)),
        d: 0.1,
        wave: 'triangle',
        g: 0.12,
      })
      sweep(ctx, o, 0.4 + i * 0.07, 0.03, 5000, 3000, 0.05)
    }
  },
  // Boîte achetée : froissement de papier cadeau et « ding ».
  czBuy: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    sweep(ctx, o, 0, 0.18, 1500, 5000, 0.22, 0.6)
    note(ctx, o, {
      at: 0.2,
      f: hz(15),
      d: 0.35,
      wave: 'sine',
      g: 0.25,
    })
    note(ctx, o, {
      at: 0.3,
      f: hz(22),
      d: 0.45,
      wave: 'sine',
      g: 0.2,
    })
  },
  // Refus (pas assez, plafond atteint) : « bonk » sourd à deux temps.
  czDeny: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    note(ctx, o, {
      at: 0,
      f: hz(-8),
      to: hz(-14),
      d: 0.12,
      wave: 'square',
      g: 0.12,
    })
    note(ctx, o, {
      at: 0.11,
      f: hz(-8),
      to: hz(-16),
      d: 0.18,
      wave: 'square',
      g: 0.12,
    })
  },
  // Lancement de la roue : ventilateur de roue qui s'élance, bille lancée.
  rouSpin: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.4)
    sweep(ctx, o, 0, 1.2, 300, 1800, 0.14, 2.5)
    note(ctx, o, {
      at: 0,
      f: 140,
      to: 220,
      d: 0.4,
      wave: 'sine',
      g: 0.12,
    })
  },
  // Bille qui saute sur les cases : clac sec.
  rouBall: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.15)
    note(ctx, o, {
      at: 0,
      f: 1700 * (0.9 + Math.random() * 0.2),
      to: 1100,
      d: 0.03,
      wave: 'square',
      g: 0.07,
    })
    sweep(ctx, o, 0, 0.025, 6000, 3500, 0.08)
  },
  // Bille qui tombe dans sa case : trois rebonds qui s'espacent.
  rouDrop: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    ;[0, 0.09, 0.22].forEach((at, i) => {
      note(ctx, o, {
        at,
        f: 1400 - i * 250,
        to: 800,
        d: 0.05,
        wave: 'square',
        g: 0.12 - i * 0.03,
      })
      sweep(ctx, o, at, 0.03, 5000, 2500, 0.12 - i * 0.03)
    })
    note(ctx, o, {
      at: 0.3,
      f: 130,
      to: 80,
      d: 0.12,
      wave: 'sine',
      g: 0.25,
    })
  },
  // Jetons balayés (effacer / annuler tout).
  rouSweep: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.4)
    sweep(ctx, o, 0, 0.18, 4500, 1500, 0.2, 0.8)
    note(ctx, o, {
      at: 0.05,
      f: hz(20),
      to: hz(14),
      d: 0.1,
      wave: 'triangle',
      g: 0.1,
    })
  },
  // --- Casino : entrée, tarot, poker ---
  // Porte du casino : carillon d'entrée suivi d'un scintillement.
  czEnter: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.6)
    jingle(ctx, o, [0, 7, 12, 19], 0.11, 'triangle', 0.16, 0.7)
    for (let i = 0; i < 6; i++) {
      note(ctx, o, {
        at: 0.5 + i * 0.07,
        f: hz(36 + (i % 3) * 4),
        d: 0.1,
        wave: 'sine',
        g: 0.08,
      })
    }
  },
  // Coupe à l'atout : coup sourd et grave.
  trTrump: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    note(ctx, o, {
      at: 0,
      f: hz(-12),
      to: hz(-24),
      d: 0.22,
      wave: 'sine',
      g: 0.4,
    })
    sweep(ctx, o, 0, 0.06, 2500, 800, 0.2, 0.8)
  },
  // Roi appelé qui se révèle : petite fanfare de cuivres.
  trKing: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    jingle(ctx, o, [0, 5, 9], 0.12, 'square', 0.1, 0.5)
    note(ctx, o, {
      at: 0.4,
      f: hz(12),
      d: 0.45,
      wave: 'triangle',
      g: 0.18,
    })
  },
  // Pli ramassé : balayage de cartes.
  trTrick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    sweep(ctx, o, 0, 0.16, 1500, 4500, 0.28, 0.7)
    note(ctx, o, {
      at: 0.12,
      f: hz(8),
      to: hz(2),
      d: 0.08,
      wave: 'triangle',
      g: 0.14,
    })
  },
  // Parole : deux coups de phalange sur le bois.
  pkKnock: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.4)
    note(ctx, o, {
      at: 0,
      f: hz(-5),
      to: hz(-12),
      d: 0.07,
      wave: 'triangle',
      g: 0.4,
    })
    note(ctx, o, {
      at: 0.13,
      f: hz(-5),
      to: hz(-12),
      d: 0.07,
      wave: 'triangle',
      g: 0.35,
    })
  },
  // Tapis : avalanche de jetons.
  pkAllIn: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.6)
    for (let i = 0; i < 14; i++) {
      note(ctx, o, {
        at: i * 0.05,
        f: hz(24 + (i * 7) % 12),
        d: 0.08,
        wave: 'triangle',
        g: 0.14,
      })
      sweep(ctx, o, i * 0.05, 0.03, 5000, 3000, 0.08)
    }
    note(ctx, o, {
      at: 0.8,
      f: hz(-5),
      d: 0.5,
      wave: 'sine',
      g: 0.22,
    })
  },
  // Coucher : les cartes glissent vers le croupier.
  pkFold: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.4)
    sweep(ctx, o, 0, 0.2, 5000, 900, 0.22, 0.6)
  },
  // Pot ramassé : jetons qui tombent et petit carillon.
  pkPot: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.6)
    for (let i = 0; i < 6; i++) {
      note(ctx, o, {
        at: i * 0.06,
        f: hz(28 + (i % 3) * 3),
        d: 0.1,
        wave: 'triangle',
        g: 0.15,
      })
    }
    jingle(ctx, o, [0, 4, 7, 12], 0.1, 'triangle', 0.14, 0.6)
  },
  // --- Casino : blackjack ---
  // Carte qui glisse sur le tapis : souffle bref.
  bjDeal: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    sweep(ctx, o, 0, 0.11, 1200, 5000, 0.3, 0.7)
    note(ctx, o, {
      at: 0.1,
      f: 300,
      to: 180,
      d: 0.04,
      wave: 'sine',
      g: 0.15,
    })
  },
  // Carte retournée : claquement léger.
  bjFlip: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    sweep(ctx, o, 0, 0.05, 4000, 2000, 0.3, 0.9)
    sweep(ctx, o, 0.06, 0.07, 1500, 4500, 0.22, 0.8)
  },
  // Jeton posé : « clic » de céramique.
  bjChip: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: hz(24),
      d: 0.05,
      wave: 'triangle',
      g: 0.25,
    })
    note(ctx, o, {
      at: 0.03,
      f: hz(31),
      d: 0.12,
      wave: 'sine',
      g: 0.2,
    })
    sweep(ctx, o, 0, 0.03, 5000, 3000, 0.15)
  },
  bjWin: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    jingle(ctx, o, [0, 4, 7, 12], 0.1, 'triangle', 0.2, 0.5)
  },
  // Blackjack naturel : fanfare plus longue.
  bjNatural: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 2.2)
    jingle(ctx, o, [0, 4, 7, 12, 16, 19], 0.09, 'square', 0.1, 0.9)
    for (let i = 0; i < 8; i++) {
      note(ctx, o, {
        at: 0.7 + i * 0.08,
        f: hz(30 + (i % 4) * 2),
        d: 0.1,
        wave: 'triangle',
        g: 0.13,
      })
    }
  },
  bjPush: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    note(ctx, o, {
      at: 0,
      f: hz(2),
      d: 0.14,
      wave: 'triangle',
      g: 0.2,
    })
    note(ctx, o, {
      at: 0.14,
      f: hz(2),
      d: 0.2,
      wave: 'triangle',
      g: 0.2,
    })
  },
  bjLose: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    ;[4, 1, -3].forEach((s, i) => {
      note(ctx, o, {
        at: i * 0.18,
        f: hz(s),
        d: 0.22,
        wave: 'sawtooth',
        g: 0.12,
      })
    })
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
  // Corne de barque : deux notes graves, un peu enrouées, la seconde qui traîne.
  boatHorn: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    ;[
      [0, 0.35],
      [0.45, 0.9],
    ].forEach(([at, d]) => {
      note(ctx, o, {
        at,
        f: 147,
        d,
        wave: 'sawtooth',
        g: 0.14,
      })
      note(ctx, o, {
        at,
        f: 185,
        d,
        wave: 'sawtooth',
        g: 0.1,
      })
    })
  },
  // Coup de rame : le bois qui grince puis l'eau qui se retire.
  boatStroke: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    note(ctx, o, {
      at: 0,
      f: 210 * (0.95 + Math.random() * 0.1),
      to: 140,
      d: 0.09,
      wave: 'triangle',
      g: 0.18,
    })
    sweep(ctx, o, 0.08, 0.42, 500, 1500, 0.22, 0.7)
  },
}

export function isPcSfx(kind: string): kind is PcSfxKind {
  return kind in PLAYERS
}

export function playPcSfx(ctx: BaseAudioContext, destination: AudioNode, kind: PcSfxKind, volume: number): void {
  if (volume > 0)
    PLAYERS[kind](ctx, destination, volume)
}
