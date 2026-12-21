import type { MotionGesture } from './motionGestures'
import { describe, expect, it } from 'vitest'
import { createMotionDetector } from './motionGestures'

type Axis = 'x' | 'y' | 'z'

/** Joue une séquence d'impulsions {t, amp, axis} (demi-sinus de 60 ms) à 60 Hz, puis du calme. */
function run(impulses: { t: number, amp: number, axis?: Axis }[], total = 3000, sensitivity = 3) {
  const d = createMotionDetector({ sensitivity })
  const out: { g: MotionGesture, t: number }[] = []
  for (let t = 0; t <= total; t += 16) {
    const s = { t: t + 1000, x: 0, y: 0, z: 0 }
    for (const i of impulses) {
      const dt = t - i.t
      if (dt >= 0 && dt < 80)
        s[i.axis ?? 'x'] += i.amp * Math.sin((Math.PI * dt) / 80)
    }
    const g = d.push(s)
    if (g)
      out.push({ g, t })
  }
  return out
}

/** Série de secousses d'amplitude `amp`, un aller-retour toutes les `period` ms. */
function shake(n: number, amp: number, period: number, start = 100, axis: Axis = 'x') {
  return Array.from({ length: n }, (_, i) => ({
    t: start + i * period,
    amp: i % 2
      ? -amp
      : amp,
    axis,
  }))
}

describe('détection de gestes au mouvement', () => {
  it('ignore le bruit et les petits mouvements', () => {
    expect(run(shake(8, 6, 150))).toEqual([])
  })

  it('un lancer net unidirectionnel suivi du calme déclenche un lancer', () => {
    const out = run([
      { t: 200, amp: 28 },
    ])
    expect(out.map(o => o.g)).toEqual(['throw'])
  })

  it('tolère le contre-mouvement faible du poignet qui freine', () => {
    const out = run([
      { t: 200, amp: 28 },
      { t: 300, amp: -10 },
    ])
    expect(out.map(o => o.g)).toEqual(['throw'])
  })

  it('un aller-retour marqué isolé ne fait rien (doute)', () => {
    const out = run([
      { t: 200, amp: 22 },
      { t: 320, amp: -22 },
    ])
    expect(out).toEqual([])
  })

  it('une série de secousses frappe à chaque inversion, jamais de lancer', () => {
    const out = run(shake(10, 24, 150))
    const kinds = new Set(out.map(o => o.g))
    expect(kinds).toEqual(new Set(['hit']))
    expect(out.length).toBeGreaterThanOrEqual(6)
  })

  it('le premier coup n\'arrive qu\'à la 2e inversion', () => {
    const out = run(shake(3, 24, 150))
    expect(out.length).toBe(1)
    expect(out[0]!.t).toBeGreaterThan(300)
  })

  it('la cadence suit le poignet et dépasse un spam au doigt (> 5 coups/s)', () => {
    const out = run(shake(24, 26, 90), 3000)
    const hits = out.filter(o => o.g === 'hit')
    const span = (hits[hits.length - 1]!.t - hits[0]!.t) / 1000
    expect((hits.length - 1) / span).toBeGreaterThan(5)
  })

  it('le délai court entre deux coups limite le rythme', () => {
    const out = run(shake(30, 26, 50), 3000)
    for (let i = 1; i < out.length; i++)
      expect(out[i]!.t - out[i - 1]!.t).toBeGreaterThanOrEqual(120)
  })

  it('fonctionne sur n\'importe quel axe (haut/bas)', () => {
    const out = run(shake(8, 24, 150, 100, 'y'))
    expect(out.some(o => o.g === 'hit')).toBe(true)
  })

  it('pas de lancer juste après une série de secousses', () => {
    const out = run([
      ...shake(6, 24, 150),
      { t: 1500, amp: 28 },
    ])
    expect(out.filter(o => o.g === 'throw')).toEqual([])
  })

  it('un lancer peut suivre une série après un délai de calme', () => {
    const out = run([
      ...shake(6, 24, 150),
      { t: 3200, amp: 28 },
    ], 5000)
    expect(out.filter(o => o.g === 'throw').length).toBe(1)
  })

  it('un lancer ne déclenche aucun coup', () => {
    expect(run([
      { t: 200, amp: 40 },
      { t: 280, amp: -14 },
    ]).filter(o => o.g === 'hit')).toEqual([])
  })

  it('la sensibilité règle les seuils', () => {
    const soft = [
      { t: 200, amp: 14 },
    ]
    expect(run(soft, 3000, 1)).toEqual([])
    expect(run(soft, 3000, 5).map(o => o.g)).toEqual(['throw'])
  })
})
