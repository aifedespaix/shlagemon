<script setup lang="ts">
/**
 * Chute de neige dessinée flocon par flocon : taille, vitesse et balancement
 * propres à chacun, rafales communes, et chaque flocon sorti renaît au hasard.
 * Aucun motif répété ni boucle. Purement décoratif, remplit son parent.
 */
const reduced = useReducedMotion()

interface Flake {
  x: number
  y: number
  /** Profondeur, de 0 (lointain) à 1 (proche) : règle taille, vitesse et opacité. */
  z: number
  size: number
  fall: number
  /** Balancement : amplitude (px/s), fréquence (rad/s) et phase propres à chaque flocon. */
  sway: number
  freq: number
  phase: number
}

const canvas = ref<HTMLCanvasElement>()
const { width, height } = useElementSize(canvas)
const flakes: Flake[] = []
let sprites: HTMLCanvasElement[] = []
let time = 0

/** Flocon dessiné une seule fois, puis recopié à la taille voulue. */
function sprite(rim: string, alpha: number): HTMLCanvasElement {
  const el = document.createElement('canvas')
  el.width = el.height = 32
  const ctx = el.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    // Bord flou et bleuté : le flocon reste lisible sur fond clair sans faire bulle.
    gradient.addColorStop(0, 'rgb(255 255 255 / 1)')
    gradient.addColorStop(0.35, 'rgb(255 255 255 / 0.95)')
    gradient.addColorStop(0.65, `rgb(${rim} / ${alpha})`)
    gradient.addColorStop(1, `rgb(${rim} / 0)`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 32, 32)
  }
  return el
}

/** Nouveau flocon, tiré au hasard : deux chutes ne se ressemblent jamais. */
function flake(y: number): Flake {
  // Beaucoup de petits au loin, peu de gros au premier plan.
  const z = Math.random() ** 2
  return {
    x: Math.random() * width.value,
    y,
    z,
    size: 3.5 + z * 6.5 + Math.random(),
    fall: 18 + z * 42 + Math.random() * 12,
    sway: 6 + Math.random() * 18,
    freq: 0.5 + Math.random() * 1.4,
    phase: Math.random() * Math.PI * 2,
  }
}

useRafFn(({ delta }) => {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!el || !ctx || !width.value || !height.value)
    return
  const w = width.value
  const h = height.value
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
  if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
    el.width = Math.round(w * ratio)
    el.height = Math.round(h * ratio)
  }
  const count = Math.min(180, Math.round(w * h / 4000))
  while (flakes.length < count)
    flakes.push(flake(Math.random() * h))
  flakes.length = count
  sprites = sprites.length
    ? sprites
    : [
        sprite('150 185 225', 0.75),
        sprite('255 255 255', 0.6),
      ]
  const dot = sprites[document.documentElement.classList.contains('dark')
    ? 1
    : 0]

  // Retour d'onglet : pas de saut.
  const dt = Math.min(delta, 50) / 1000
  time += dt
  // Des rafales lentes, somme de deux périodes qui ne tombent jamais d'accord.
  const wind = Math.sin(time * 0.13) * 14 + Math.sin(time * 0.37 + 2) * 8
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, w, h)
  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i]
    f.x += (wind * (0.3 + f.z) + Math.sin(time * f.freq + f.phase) * f.sway) * dt
    f.y += f.fall * dt
    if (f.y > h + f.size) {
      flakes[i] = flake(-f.size)
      continue
    }
    // Sorti par un côté : il rentre par l'autre.
    if (f.x < -f.size)
      f.x += w + f.size * 2
    else if (f.x > w + f.size)
      f.x -= w + f.size * 2
    ctx.globalAlpha = 0.45 + f.z * 0.45
    ctx.drawImage(dot, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size)
  }
})
</script>

<template>
  <canvas v-if="!reduced" ref="canvas" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
</template>
