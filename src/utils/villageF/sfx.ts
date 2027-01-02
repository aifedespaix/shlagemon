/**
 * Bruitages du Village F, synthétisés comme les autres sons du jeu : rien à
 * télécharger, et aucun son de combat ou de capture sur l'île.
 */
import { bus, hz, jingle, note, sweep } from '../synthSfx'

export const VF_SFX_KINDS = [
  'vfTap',
  'vfDeny',
  'vfWalkUp',
  'vfTalk',
  'vfStampYes',
  'vfStampNo',
  'vfRight',
  'vfWrong',
  'vfContact',
  'vfPerfect',
  'vfZoom',
  'vfBarrier',
  'vfShiftEnd',
  'vfFired',
  'vfFlag',
  'vfPlaceIn',
  'vfPlaceOut',
  'vfDock',
  'vfLock',
  'vfLost',
  'vfTick',
  'vfStick',
  'vfPeel',
  'vfWallDone1',
  'vfWallDone2',
  'vfWallDone3',
] as const
export type VfSfxKind = typeof VF_SFX_KINDS[number]

type Player = (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void

/** Premier formant des voyelles marmonnées. */
const VOWELS = [380, 520, 700, 950]
const between = (a: number, b: number) => a + Math.random() * (b - a)

/** Pas dans le sable et le gravier. */
function footstep(ctx: BaseAudioContext, o: AudioNode, at: number, g: number) {
  note(ctx, o, {
    at,
    f: between(120, 145),
    to: 65,
    d: 0.08,
    wave: 'sine',
    g: 0.5 * g,
  })
  sweep(ctx, o, at, 0.09, 1900, 800, 0.2 * g, 0.8)
}

/**
 * Coup de tampon : le choc du bois, puis le claquement du papier. Tout reste
 * dans les médiums : un choc trop grave disparaît sur un haut-parleur de téléphone.
 */
function stamp(ctx: BaseAudioContext, o: AudioNode, at: number, body: number) {
  note(ctx, o, {
    at,
    f: body,
    to: body * 0.45,
    d: 0.13,
    wave: 'triangle',
    g: 0.9,
  })
  note(ctx, o, {
    at,
    f: body * 2.6,
    to: body * 1.3,
    d: 0.05,
    wave: 'square',
    g: 0.12,
  })
  sweep(ctx, o, at, 0.06, 3200, 900, 0.7, 0.6)
}

function wallDone(stars: number): Player {
  return (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    jingle(ctx, o, [3, 7, 12].slice(0, stars), 0.11, 'triangle', 0.26, 0.45)
  }
}

const PLAYERS: Record<VfSfxKind, Player> = {
  vfTap: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.15)
    note(ctx, o, {
      at: 0,
      f: 620,
      to: 520,
      d: 0.05,
      wave: 'triangle',
      g: 0.22,
    })
  },
  vfDeny: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    ;[220, 185].forEach((f, i) => note(ctx, o, {
      at: i * 0.09,
      f,
      d: 0.08,
      wave: 'triangle',
      g: 0.34,
    }))
  },
  // Le suivant avance, ses papiers à la main.
  vfWalkUp: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    ;[0, 0.17, 0.34].forEach((at, i) => footstep(ctx, o, at, 0.6 + i * 0.2))
    sweep(ctx, o, 0.5, 0.07, 3200, 4600, 0.16, 0.6)
    sweep(ctx, o, 0.6, 0.11, 4200, 2600, 0.18, 0.6)
  },
  // Une réplique marmonnée : chaque syllabe ouvre la bouche autrement.
  vfTalk: (ctx, dest, v) => {
    const count = 4 + Math.floor(Math.random() * 4)
    const o = bus(ctx, dest, v, count * 0.12)
    const pitch = between(105, 210)
    for (let i = 0; i < count; i++) {
      const mouth = ctx.createBiquadFilter()
      mouth.type = 'bandpass'
      mouth.Q.value = 2.5
      mouth.frequency.value = VOWELS[Math.floor(Math.random() * VOWELS.length)]
      mouth.connect(o)
      const f = pitch * between(0.88, 1.2)
      note(ctx, mouth, {
        at: i * 0.105,
        f,
        to: f * between(0.85, 1.1),
        d: between(0.07, 0.1),
        wave: 'sawtooth',
        g: 0.7,
      })
    }
  },
  // Admis : un seul coup, clair, et la carte qui glisse sur le comptoir.
  vfStampYes: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    stamp(ctx, o, 0, 330)
    sweep(ctx, o, 0.15, 0.14, 2200, 4200, 0.12, 1)
  },
  // Refoulé : le tampon tape deux fois, plus lourd.
  vfStampNo: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    stamp(ctx, o, 0, 200)
    stamp(ctx, o, 0.14, 170)
  },
  // Le verdict arrive après le tampon. Juste : deux clochettes qui montent.
  vfRight: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.3)
    ;[7, 14].forEach((s, i) => {
      note(ctx, o, {
        at: 0.42 + i * 0.12,
        f: hz(s),
        d: 0.5,
        wave: 'sine',
        g: 0.32,
      })
      note(ctx, o, {
        at: 0.42 + i * 0.12,
        f: hz(s + 12),
        d: 0.18,
        wave: 'triangle',
        g: 0.1,
      })
    })
  },
  // Raté : le buzzer du guichet, deux fois, qui frotte.
  vfWrong: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    for (const at of [0.42, 0.62]) {
      for (const f of [196, 208]) {
        note(ctx, o, {
          at,
          f,
          d: at > 0.5
            ? 0.38
            : 0.16,
          wave: 'sawtooth',
          g: 0.2,
        })
      }
    }
  },
  // Le signal secret d'un contact : toc toc… toc.
  vfContact: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    for (const at of [0.95, 1.08, 1.34]) {
      note(ctx, o, {
        at,
        f: 520,
        to: 300,
        d: 0.06,
        wave: 'triangle',
        g: 0.6,
      })
      sweep(ctx, o, at, 0.02, 2000, 1200, 0.25, 0.8)
    }
  },
  // Service sans une faute : la petite fanfare.
  vfPerfect: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.6)
    jingle(ctx, o, [3, 7, 10, 15], 0.12, 'triangle', 0.28, 0.5)
    jingle(ctx, o, [15, 19], 0.5, 'sine', 0.14, 0.8)
  },
  // La carte d'identité qu'on approche des yeux.
  vfZoom: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    sweep(ctx, o, 0, 0.12, 1800, 4200, 0.25, 0.9)
  },
  // La barrière : un petit moteur poussif, puis la butée.
  vfBarrier: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    note(ctx, o, {
      at: 0,
      f: 80,
      to: 122,
      d: 0.55,
      wave: 'sawtooth',
      g: 0.16,
    })
    sweep(ctx, o, 0, 0.5, 500, 900, 0.08, 2)
    note(ctx, o, {
      at: 0.52,
      f: 190,
      to: 90,
      d: 0.09,
      wave: 'square',
      g: 0.14,
    })
  },
  vfShiftEnd: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.6)
    for (const at of [0, 0.28]) {
      note(ctx, o, {
        at,
        f: 880,
        d: 0.9,
        wave: 'sine',
        g: 0.3,
      })
      note(ctx, o, {
        at,
        f: 880 * 2.76,
        d: 0.3,
        wave: 'sine',
        g: 0.08,
      })
    }
  },
  vfFired: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    ;[-2, -3, -4, -5].forEach((s, i) => note(ctx, o, {
      at: i * 0.24,
      f: hz(s - 12),
      to: hz(s - (i === 3
        ? 14
        : 12.3)),
      d: i === 3
        ? 0.6
        : 0.2,
      wave: 'sawtooth',
      g: 0.15,
    }))
  },
  // Un drapeau qu'on hisse : la corde file, puis la toile claque.
  vfFlag: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    sweep(ctx, o, 0, 0.3, 700, 1700, 0.14, 2)
    for (const at of [0.3, 0.42, 0.52]) sweep(ctx, o, at, 0.08, 900, 350, 0.3, 0.7)
  },
  vfPlaceIn: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    footstep(ctx, o, 0, 0.7)
    footstep(ctx, o, 0.14, 0.8)
    note(ctx, o, {
      at: 0.27,
      f: 240,
      to: 120,
      d: 0.1,
      wave: 'triangle',
      g: 0.3,
    })
  },
  vfPlaceOut: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    note(ctx, o, {
      at: 0,
      f: 130,
      to: 230,
      d: 0.1,
      wave: 'triangle',
      g: 0.28,
    })
    footstep(ctx, o, 0.13, 0.7)
    footstep(ctx, o, 0.27, 0.5)
  },
  // La coque contre le ponton, et la chaîne.
  vfDock: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    note(ctx, o, {
      at: 0,
      f: 150,
      to: 70,
      d: 0.18,
      wave: 'triangle',
      g: 0.6,
    })
    sweep(ctx, o, 0, 0.35, 500, 1100, 0.18, 0.6)
    for (const [at, f] of [
      [0.2, 2100],
      [0.27, 2500],
      [0.35, 1900],
    ]) {
      note(ctx, o, {
        at,
        f,
        d: 0.05,
        wave: 'square',
        g: 0.035,
      })
    }
  },
  // Canal capté : l'accord de la réception se pose.
  vfLock: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    ;[220, 277.2, 329.6, 440].forEach((f, i) => note(ctx, o, {
      at: i * 0.08,
      f,
      d: 1.2 - i * 0.08,
      wave: 'triangle',
      g: 0.17,
    }))
  },
  vfLost: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    sweep(ctx, o, 0, 0.7, 2600, 180, 0.35, 0.6)
    note(ctx, o, {
      at: 0.1,
      f: 300,
      to: 90,
      d: 0.5,
      wave: 'sawtooth',
      g: 0.12,
    })
  },
  vfTick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.1)
    note(ctx, o, {
      at: 0,
      f: 1000,
      d: 0.03,
      wave: 'sine',
      g: 0.2,
    })
  },
  // Le scotch qu'on écrase sous le pouce.
  vfStick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    sweep(ctx, o, 0, 0.1, 2400, 3600, 0.35, 0.7)
    note(ctx, o, {
      at: 0.08,
      f: 170,
      to: 90,
      d: 0.07,
      wave: 'sine',
      g: 0.4,
    })
  },
  // Le carton qui se décolle.
  vfPeel: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    for (let i = 0; i < 7; i++)
      sweep(ctx, o, i * 0.075, 0.08, 1500 + i * 260, 2100 + i * 320, 0.14 + i * 0.025, 1)
  },
  vfWallDone1: wallDone(1),
  vfWallDone2: wallDone(2),
  vfWallDone3: wallDone(3),
}

/** Rattrape les sons naturellement faibles, mesurés au même niveau que les autres. */
const LIFT: Partial<Record<VfSfxKind, number>> = {
  vfTap: 2,
  vfDeny: 1.4,
  vfTalk: 2.8,
  vfBarrier: 2,
  vfFired: 2.5,
  vfFlag: 6,
  vfLost: 2.5,
  vfTick: 1.6,
  vfPeel: 3.5,
}

export function isVfSfx(kind: string): kind is VfSfxKind {
  return kind in PLAYERS
}

export function playVfSfx(ctx: BaseAudioContext, destination: AudioNode, kind: VfSfxKind, volume: number): void {
  if (volume > 0)
    PLAYERS[kind](ctx, destination, volume * (LIFT[kind] ?? 1))
}
