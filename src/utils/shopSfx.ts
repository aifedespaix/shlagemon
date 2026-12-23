/**
 * Sons des commerces et des services, synthétisés comme ceux du PC (voir
 * `pcSfx.ts`) : aucun fichier à télécharger.
 *
 * Une même grammaire partout : la caisse (« ka-ching ») quand l'argent sort,
 * les pièces quand il rentre, un « bonk » quand c'est refusé ; chaque lieu
 * ajoute par-dessus sa propre matière (scanner d'Émmosüce, pneumatique de
 * l'usine, gong du dojo, etc.).
 *
 * - `shCoins` / `shDeny` : argent reçu (revente, pièce jointe), refus.
 * - `shPay` : abonnement souscrit, des pièces qui s'en vont.
 * - `em*` : Émmosüce (achat, arrivage rare, don au bac).
 * - `fx*` : usine à implants (pose, palier).
 * - `dj*` : dojo (entraînement payé, élève récupéré).
 * - `br*` : élevage (accouplement payé, œuf récupéré) ; `egSet` : couveuse.
 * - `lb*` : laboratoire (achat, amélioration, départ et retour d'expédition).
 * - `sl*` : Slip Road (troc, vente d'œufs).
 * - `inn*` : auberge (coucher, réveil, grillons et ronflements de nuit).
 */
import { bus, hz, jingle, note, sweep } from './synthSfx'

export type ShopSfxKind
  = | 'shCoins' | 'shDeny' | 'shPay'
    | 'emBuy' | 'emRare' | 'emDonate'
    | 'fxImplant' | 'fxUpgrade'
    | 'djStart' | 'djDone'
    | 'brStart' | 'brEgg' | 'egSet'
    | 'lbBuy' | 'lbUpgrade' | 'lbLaunch' | 'lbReturn'
    | 'slDeal' | 'slCash'
    | 'innBed' | 'innWake' | 'innCricket' | 'innSnore'

/** Présence face aux sons échantillonnés (mesuré hors ligne : pics vers 0,1 à 0,55, sans saturation). */
const GAIN = 1.6

type Player = (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void

/** Tiroir-caisse : claquement du tiroir puis « ka-ching ». Signature de tout paiement. */
function till(ctx: BaseAudioContext, o: AudioNode, at: number, g = 1): void {
  sweep(ctx, o, at, 0.06, 2500, 900, 0.22 * g)
  note(ctx, o, {
    at: at + 0.05,
    f: 2093,
    d: 0.09,
    wave: 'triangle',
    g: 0.2 * g,
  })
  note(ctx, o, {
    at: at + 0.12,
    f: 3136,
    d: 0.55,
    wave: 'sine',
    g: 0.2 * g,
  })
  note(ctx, o, {
    at: at + 0.12,
    f: 4186,
    d: 0.4,
    wave: 'sine',
    g: 0.07 * g,
  })
}

/** Quelques pièces qui tintent, légèrement irrégulières. */
function coins(ctx: BaseAudioContext, o: AudioNode, at: number, count: number, g = 0.14): void {
  for (let i = 0; i < count; i++) {
    const t = at + i * 0.065 + Math.random() * 0.02
    note(ctx, o, {
      at: t,
      f: hz(28 + (i % 3) * 3 + Math.floor(Math.random() * 2)),
      d: 0.11,
      wave: 'triangle',
      g,
    })
    sweep(ctx, o, t, 0.02, 5500, 3500, g / 3)
  }
}

/** Bip du lecteur de code-barres. */
function beep(ctx: BaseAudioContext, o: AudioNode, at: number): void {
  note(ctx, o, {
    at,
    f: 1976,
    d: 0.09,
    wave: 'square',
    g: 0.07,
  })
  note(ctx, o, {
    at,
    f: 1976,
    d: 0.09,
    wave: 'sine',
    g: 0.14,
  })
}

/** Coup sourd (carton, peau de tambour, objet posé). */
function thud(ctx: BaseAudioContext, o: AudioNode, at: number, f = 140, g = 0.5): void {
  note(ctx, o, {
    at,
    f,
    to: f * 0.45,
    d: 0.14,
    wave: 'sine',
    g,
  })
  sweep(ctx, o, at, 0.05, 900, 300, g * 0.35, 0.8)
}

const PLAYERS: Record<ShopSfxKind, Player> = {
  shCoins: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    coins(ctx, o, 0, 5, 0.18)
    note(ctx, o, {
      at: 0.34,
      f: hz(31),
      d: 0.35,
      wave: 'sine',
      g: 0.16,
    })
  },
  shDeny: (ctx, dest, v) => {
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
  shPay: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    ;[31, 26, 22, 19].forEach((s, i) => note(ctx, o, {
      at: i * 0.09,
      f: hz(s),
      d: 0.16,
      wave: 'triangle',
      g: 0.18,
    }))
    till(ctx, o, 0.36, 0.8)
  },

  emBuy: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.1)
    beep(ctx, o, 0)
    till(ctx, o, 0.13)
    coins(ctx, o, 0.42, 3, 0.1)
  },
  // Arrivage rare : double bip, caisse, puis une envolée de brocante chic.
  emRare: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.8)
    beep(ctx, o, 0)
    beep(ctx, o, 0.11)
    till(ctx, o, 0.24)
    jingle(ctx, o, [15, 19, 22, 27], 0.09, 'triangle', 0.17, 0.6)
    for (let i = 0; i < 6; i++) {
      note(ctx, o, {
        at: 0.7 + i * 0.07,
        f: hz(34 + Math.floor(Math.random() * 8)),
        d: 0.12,
        wave: 'sine',
        g: 0.07,
      })
    }
  },
  // Don : deux objets qui tombent dans le bac, puis les points qui montent.
  emDonate: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.1)
    thud(ctx, o, 0, 150)
    thud(ctx, o, 0.13, 120, 0.4)
    ;[12, 16, 19, 24].forEach((s, i) => note(ctx, o, {
      at: 0.32 + i * 0.08,
      f: hz(s),
      d: 0.18,
      wave: 'sine',
      g: 0.2,
    }))
  },

  // Pose d'implant : pschitt pneumatique, visseuse, clonk métallique.
  fxImplant: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    sweep(ctx, o, 0, 0.16, 6000, 1500, 0.28, 0.5)
    note(ctx, o, {
      at: 0.16,
      f: 180,
      to: 520,
      d: 0.18,
      wave: 'sawtooth',
      g: 0.09,
    })
    thud(ctx, o, 0.36, 190, 0.45)
    note(ctx, o, {
      at: 0.36,
      f: 1244,
      d: 0.3,
      wave: 'square',
      g: 0.05,
    })
    note(ctx, o, {
      at: 0.36,
      f: 1850,
      d: 0.22,
      wave: 'sine',
      g: 0.1,
    })
  },
  fxUpgrade: (ctx, dest, v) => {
    PLAYERS.fxImplant(ctx, dest, v)
    const o = bus(ctx, dest, v, 1.6)
    jingle(ctx, o, [7, 14, 19, 26].map(s => s + 3), 0.09, 'square', 0.08, 0.5)
  },

  // Dojo : tambour, gong grave et pièces dans la sébile du maître.
  djStart: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 2.2)
    thud(ctx, o, 0, 120, 0.6)
    thud(ctx, o, 0.17, 100, 0.5)
    ;[1, 2.4, 3.9].forEach((r, i) => note(ctx, o, {
      at: 0.34,
      f: 147 * r,
      d: 1.6 - i * 0.4,
      wave: 'sine',
      g: 0.24 / (i + 1),
    }))
    coins(ctx, o, 0.5, 3, 0.09)
  },
  djDone: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 2.2)
    ;[1, 2.4, 3.9].forEach((r, i) => note(ctx, o, {
      at: 0,
      f: 294 * r,
      d: 1.4 - i * 0.3,
      wave: 'sine',
      g: 0.22 / (i + 1),
    }))
    jingle(ctx, o, [3, 5, 10, 15, 17], 0.1, 'triangle', 0.16, 0.7)
  },

  // Élevage : des pièces, puis deux petits battements de cœur.
  brStart: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    till(ctx, o, 0, 0.7)
    ;[0.45, 0.62, 0.95, 1.12].forEach((at, i) => note(ctx, o, {
      at,
      f: i % 2
        ? 98
        : 82,
      to: 55,
      d: 0.13,
      wave: 'sine',
      g: 0.55,
    }))
    note(ctx, o, {
      at: 0.5,
      f: hz(12),
      to: hz(19),
      d: 0.5,
      wave: 'sine',
      g: 0.1,
    })
  },
  brEgg: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    note(ctx, o, {
      at: 0,
      f: 300,
      to: 900,
      d: 0.08,
      wave: 'sine',
      g: 0.35,
    })
    ;[0.14, 0.27].forEach(at => note(ctx, o, {
      at,
      f: 2200,
      to: 3300,
      d: 0.09,
      wave: 'triangle',
      g: 0.14,
    }))
    note(ctx, o, {
      at: 0.42,
      f: hz(27),
      d: 0.3,
      wave: 'sine',
      g: 0.16,
    })
  },
  // Couveuse : déclic de la lampe chauffante et « cot » satisfait.
  egSet: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    note(ctx, o, {
      at: 0,
      f: 1400,
      to: 600,
      d: 0.03,
      wave: 'square',
      g: 0.12,
    })
    note(ctx, o, {
      at: 0.12,
      f: 520,
      to: 760,
      d: 0.08,
      wave: 'sawtooth',
      g: 0.08,
    })
    note(ctx, o, {
      at: 0.23,
      f: 880,
      to: 560,
      d: 0.14,
      wave: 'sawtooth',
      g: 0.09,
    })
    note(ctx, o, {
      at: 0.3,
      f: hz(10),
      d: 0.45,
      wave: 'sine',
      g: 0.12,
    })
  },

  // Labo : lecteur de puce, validation électronique.
  lbBuy: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    ;[12, 19, 24, 31].forEach((s, i) => note(ctx, o, {
      at: i * 0.055,
      f: hz(s),
      d: 0.07,
      wave: 'square',
      g: 0.08,
    }))
    note(ctx, o, {
      at: 0.24,
      f: hz(36),
      d: 0.4,
      wave: 'sine',
      g: 0.18,
    })
    thud(ctx, o, 0.24, 160, 0.35)
  },
  lbUpgrade: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    note(ctx, o, {
      at: 0,
      f: 220,
      to: 1320,
      d: 0.32,
      wave: 'sawtooth',
      g: 0.08,
    })
    sweep(ctx, o, 0, 0.32, 600, 5000, 0.14, 2)
    note(ctx, o, {
      at: 0.33,
      f: hz(31),
      d: 0.5,
      wave: 'sine',
      g: 0.2,
    })
    note(ctx, o, {
      at: 0.33,
      f: hz(38),
      d: 0.35,
      wave: 'sine',
      g: 0.09,
    })
  },
  lbLaunch: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.4)
    ;[0, 0.12].forEach(at => note(ctx, o, {
      at,
      f: 1320,
      d: 0.07,
      wave: 'square',
      g: 0.07,
    }))
    sweep(ctx, o, 0.24, 0.8, 200, 3200, 0.35, 0.7)
    note(ctx, o, {
      at: 0.24,
      f: 60,
      to: 180,
      d: 0.8,
      wave: 'sawtooth',
      g: 0.12,
    })
  },
  lbReturn: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    sweep(ctx, o, 0, 0.3, 3500, 400, 0.2, 0.7)
    ;[19, 24, 31].forEach((s, i) => note(ctx, o, {
      at: 0.3 + i * 0.08,
      f: hz(s),
      d: 0.14,
      wave: 'square',
      g: 0.07,
    }))
    coins(ctx, o, 0.58, 5, 0.12)
  },

  // Slip Road : un modem qui crachote et une enveloppe qu'on glisse.
  slDeal: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    for (let i = 0; i < 7; i++) {
      note(ctx, o, {
        at: i * 0.045,
        f: 300 + Math.random() * 1500,
        d: 0.04,
        wave: 'square',
        g: 0.07,
      })
    }
    sweep(ctx, o, 0.34, 0.18, 900, 3500, 0.2, 1.5)
    thud(ctx, o, 0.56, 90, 0.5)
    note(ctx, o, {
      at: 0.56,
      f: hz(-7),
      to: hz(-13),
      d: 0.55,
      wave: 'triangle',
      g: 0.16,
    })
  },
  slCash: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    for (let i = 0; i < 4; i++) {
      note(ctx, o, {
        at: i * 0.045,
        f: 300 + Math.random() * 1500,
        d: 0.04,
        wave: 'square',
        g: 0.07,
      })
    }
    coins(ctx, o, 0.24, 6, 0.12)
    thud(ctx, o, 0.66, 90, 0.35)
  },

  // Auberge : la couette, puis deux notes de berceuse.
  innBed: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.6)
    sweep(ctx, o, 0, 0.3, 500, 1100, 0.2, 0.5)
    note(ctx, o, {
      at: 0.25,
      f: hz(7),
      d: 0.45,
      wave: 'sine',
      g: 0.22,
    })
    note(ctx, o, {
      at: 0.6,
      f: hz(3),
      d: 0.8,
      wave: 'sine',
      g: 0.22,
    })
  },
  // La nuit de l'auberge, à peine audible : un grillon, un ronflement.
  innCricket: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    for (let i = 0; i < 4; i++) {
      note(ctx, o, {
        at: i * 0.07,
        f: 4300,
        d: 0.04,
        wave: 'sine',
        g: 0.05,
      })
    }
  },
  innSnore: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    sweep(ctx, o, 0, 1.1, 110, 170, 0.14, 0.7)
    note(ctx, o, {
      at: 1.4,
      f: 330,
      d: 0.6,
      wave: 'sine',
      g: 0.04,
    })
  },
  innWake: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.4)
    ;[0, 0.16].forEach((at) => {
      note(ctx, o, {
        at,
        f: hz(27),
        d: 0.45,
        wave: 'sine',
        g: 0.2,
      })
      note(ctx, o, {
        at,
        f: hz(27) * 2.76,
        d: 0.2,
        wave: 'sine',
        g: 0.06,
      })
    })
    note(ctx, o, {
      at: 0.36,
      f: hz(34),
      d: 0.6,
      wave: 'sine',
      g: 0.16,
    })
  },
}

export const shopSfxKinds = Object.keys(PLAYERS) as ShopSfxKind[]

export function isShopSfx(kind: string): kind is ShopSfxKind {
  return kind in PLAYERS
}

export function playShopSfx(ctx: BaseAudioContext, destination: AudioNode, kind: ShopSfxKind, volume: number): void {
  if (volume > 0)
    PLAYERS[kind](ctx, destination, volume * GAIN)
}
