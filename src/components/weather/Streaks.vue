<script setup lang="ts">
/**
 * Pluie ou vent, trait par trait : longueur, vitesse et position tirées au
 * hasard, chaque trait sorti renaît ailleurs. Aucun motif répété ni boucle.
 * Purement décoratif, remplit son parent.
 */
const props = defineProps<{ kind: 'rain' | 'wind' }>()
const reduced = useReducedMotion()

interface Streak {
  x: number
  y: number
  /** Profondeur, de 0 (lointain) à 1 (proche). */
  z: number
  length: number
  speed: number
  /** Ondulation propre au vent. */
  phase: number
}

/** Décalage horizontal de la pluie pour 1 px de chute. */
const SLANT = -0.2

const canvas = ref<HTMLCanvasElement>()
const { width, height } = useElementSize(canvas)
const streaks: Streak[] = []
let time = 0

function rain(y: number): Streak {
  const z = Math.random()
  return {
    // Déborde à droite : la pluie penche vers la gauche.
    x: Math.random() * (width.value - SLANT * height.value),
    y,
    z,
    length: 10 + z * 18 + Math.random() * 6,
    speed: 520 + z * 420 + Math.random() * 120,
    phase: 0,
  }
}

function wind(x: number): Streak {
  const z = Math.random()
  const length = 40 + z * 90 + Math.random() * 50
  return {
    x: x - length,
    y: Math.random() * height.value,
    z,
    length,
    speed: 190 + z * 260 + Math.random() * 90,
    phase: Math.random() * Math.PI * 2,
  }
}

watch(() => props.kind, () => streaks.length = 0)

useRafFn(({ delta }) => {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  const w = width.value
  const h = height.value
  if (!el || !ctx || !w || !h)
    return
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
  if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
    el.width = Math.round(w * ratio)
    el.height = Math.round(h * ratio)
  }
  const raining = props.kind === 'rain'
  const count = raining
    ? Math.min(160, Math.round(w * h / 3500))
    : Math.min(26, Math.round(w * h / 22000))
  while (streaks.length < count) {
    streaks.push(raining
      ? rain(Math.random() * h)
      : wind(Math.random() * (w + 200)))
  }
  streaks.length = count
  const dark = document.documentElement.classList.contains('dark')
  const color = raining
    ? dark ? '147 197 253' : '30 64 175'
    : '255 255 255'

  // Retour d'onglet : pas de saut.
  const dt = Math.min(delta, 50) / 1000
  time += dt
  // Rafales lentes du vent : deux périodes qui ne tombent jamais d'accord.
  const gust = 1 + Math.sin(time * 0.7) * 0.25 + Math.sin(time * 1.9 + 1) * 0.15
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = 'round'
  for (let i = 0; i < streaks.length; i++) {
    const s = streaks[i]
    ctx.beginPath()
    if (raining) {
      s.y += s.speed * dt
      s.x += s.speed * SLANT * dt
      if (s.y - s.length > h) {
        // Départ à des hauteurs variées : les gouttes ne reviennent pas en rang.
        streaks[i] = rain(-Math.random() * h * 0.3)
        continue
      }
      ctx.strokeStyle = `rgb(${color} / ${0.2 + s.z * 0.35})`
      ctx.lineWidth = 0.8 + s.z * 0.9
      ctx.moveTo(s.x, s.y)
      ctx.lineTo(s.x - s.length * SLANT, s.y - s.length)
    }
    else {
      s.x += s.speed * gust * dt
      if (s.x > w) {
        streaks[i] = wind(-Math.random() * w * 0.6)
        continue
      }
      // Trait courbe qui s'efface vers la queue.
      const wave = Math.sin(time * 2 + s.phase) * (3 + s.z * 5)
      const gradient = ctx.createLinearGradient(s.x, 0, s.x + s.length, 0)
      gradient.addColorStop(0, `rgb(${color} / 0)`)
      gradient.addColorStop(1, `rgb(${color} / ${0.45 + s.z * 0.45})`)
      ctx.strokeStyle = gradient
      ctx.lineWidth = 1.5 + s.z * 2
      ctx.moveTo(s.x, s.y)
      ctx.quadraticCurveTo(s.x + s.length / 2, s.y - wave, s.x + s.length, s.y + wave / 2)
    }
    ctx.stroke()
  }
})
</script>

<template>
  <canvas v-if="!reduced" ref="canvas" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
</template>
