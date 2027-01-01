<script setup lang="ts">
/**
 * Les décors de l'arrivée, dessinés debout et couchés : rogner l'un pour faire
 * l'autre coupait les maisons et le linge. Le sol est toujours à 62 % de haut,
 * sous les pieds des personnages.
 */
const props = defineProps<{
  scene: 'sea' | 'shore' | 'guard' | 'mon' | 'villages' | 'title'
  wide: boolean
}>()
const W = computed(() => props.wide ? 400 : 240)
const H = computed(() => props.wide ? 230 : 480)
const ground = computed(() => H.value * 0.62)
/** Les maisons du QG, accrochées au sol : [x, largeur, hauteur]. */
const houses = computed(() => props.wide
  ? [
      [-6, 92, 84],
      [70, 66, 58],
      [262, 88, 92],
      [336, 76, 64],
    ]
  : [
      [-14, 88, 132],
      [60, 58, 84],
      [164, 92, 148],
    ])
const line = computed(() => {
  const y = ground.value - (props.wide ? 78 : 142)
  return {
    y,
    from: props.wide
      ? 84
      : 62,
    to: props.wide
      ? 308
      : 196,
  }
})
</script>

<template>
  <svg class="backdrop" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <template v-if="scene === 'sea'">
      <path :d="`M0 0h${W}v${H}H0z`" fill="#151a3a" />
      <circle v-for="n in 22" :key="n" :cx="(n * n * 31 + n * 53) % W" :cy="(n * 67 + n * n * 7) % (ground * 0.7)" r="1.3" fill="#f4f1ea" />
      <circle :cx="W * 0.8" :cy="H * 0.17" :r="wide ? 20 : 24" fill="#f4f1ea" />
      <!-- l'île au loin : le mât, l'antenne, les fenêtres allumées -->
      <g :transform="wide ? `translate(236 ${ground - 62})` : `translate(66 ${ground - 120}) scale(1.1)`" stroke="#0b0a10" stroke-width="2" stroke-linejoin="round">
        <path d="M0 62Q18 30 46 34 62 6 92 26q32-4 48 36z" fill="#2f5a45" />
        <path d="M34 36V14l12-9 12 9v22zM84 30V12l11-9 11 9v20z" fill="#3b3150" />
        <path d="M42 20h8v8h-8zM91 17h8v8h-8z" fill="#ffd23f" />
        <path d="M70 26V-14M70-13h20l-5 6 5 6H70" fill="#e1122f" />
      </g>
      <path :d="`M0 ${ground}h${W}v${H}H0z`" fill="#16324f" />
      <path class="swell swell--far" :d="`M-80 ${ground + 8}q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0`" fill="none" stroke="#3d6c93" stroke-width="3" />
      <path :d="`M-80 ${ground + H * 0.2}q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0`" fill="none" stroke="#2c5780" stroke-width="4" />
      <path :d="`M-100 ${ground + H * 0.31}q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0`" fill="none" stroke="#2c5780" stroke-width="4" />
    </template>

    <template v-else-if="scene === 'villages'">
      <!-- une table en bois, et la marmelade qui a débordé -->
      <path :d="`M0 0h${W}v${H}H0z`" fill="#b98351" />
      <path v-for="n in 9" :key="n" :d="`M0 ${n * H / 9}h${W}`" stroke="#9a6a3e" stroke-width="3" />
      <g :transform="wide ? 'translate(18 128)' : 'translate(178 86)'" stroke="#000" stroke-width="2.5">
        <path d="M4 14h40v34q0 6-6 6H10q-6 0-6-6z" fill="#c2102c" />
        <path d="M2 4h44v11H2z" fill="#fbf9f4" />
        <path d="M10 26h28v14H10z" fill="#fbf9f4" />
      </g>
    </template>

    <template v-else-if="scene === 'title'">
      <path :d="`M0 0h${W}v${H}H0z`" fill="#9d0b22" />
      <g fill="#c2102c">
        <path v-for="n in 12" :key="n" d="M0 0L-34-620h68z" :transform="`translate(${W / 2} ${ground * 0.8}) rotate(${n * 30})`" />
      </g>
      <path :d="`M0 ${ground}h${W}v${H}H0z`" fill="#2c2438" />
      <path :d="`M0 ${ground}h${W}`" stroke="#000" stroke-width="3" />
    </template>

    <template v-else>
      <path :d="`M0 0h${W}v${H}H0z`" :fill="scene === 'shore' ? '#7fc0d6' : '#e9a15a'" />
      <circle :cx="W * 0.5" :cy="ground * 0.55" :r="wide ? 30 : 42" :fill="scene === 'shore' ? '#fbf3cf' : '#ffd890'" />
      <g v-for="([x, w, h], i) in houses" :key="i" stroke="#15131c" stroke-width="2.5" stroke-linejoin="round">
        <path :d="`M${x + 5} ${ground}v${-h * 0.62}h${w - 10}v${h * 0.62}z`" :fill="i % 2 ? '#5b4a78' : '#4a3d66'" />
        <path :d="`M${x - 2} ${ground - h * 0.6}l${w / 2 + 2} ${-h * 0.4}l${w / 2 + 2} ${h * 0.4}z`" :fill="i % 2 ? '#c2413b' : '#3b3150'" />
        <path :d="`M${x + w * 0.56} ${ground - h * 0.48}h16v16h-16z`" fill="#ffd23f" />
        <path :d="`M${x + w * 0.56 + 8} ${ground - h * 0.48}v16m-8-8h16`" stroke-width="2" />
        <path :d="`M${x + w * 0.22} ${ground}v${-h * 0.3}h14v${h * 0.3}z`" fill="#6b4a2b" />
      </g>
      <!-- le linge sèche entre deux toits, avec le poisson -->
      <g stroke="#15131c" stroke-width="2" stroke-linejoin="round">
        <path :d="`M${line.from} ${line.y}Q${(line.from + line.to) / 2} ${line.y + 14} ${line.to} ${line.y}`" fill="none" />
        <g :transform="`translate(${line.from + (wide ? 26 : 10)} ${line.y + 6})`">
          <path d="M0 0h16v20H0z" fill="#fbf9f4" />
          <path d="M24 2h20l-3 9-4-3v10h-6V8l-4 3z" fill="#e1122f" />
        </g>
        <path :transform="`translate(${line.to - (wide ? 52 : 34)} ${line.y + 5})`" d="M8 0v4q8 5 6 14-3 7-6 7t-6-7Q0 9 8 4M8 25l-6 8h12z" fill="#c8d3da" />
      </g>
      <path :d="`M0 ${ground}h${W}v${H}H0z`" fill="#8d7a63" />
      <path :d="`M0 ${ground}h${W}`" stroke="#15131c" stroke-width="3" />
      <path
        v-for="n in 9"
        :key="n"
        :d="`M${(n * 83) % W} ${ground + 14 + (n * 37) % (H * 0.34)}h${12 + n % 3 * 5}`"
        stroke="#75644f"
        stroke-width="6"
        stroke-linecap="round"
      />
    </template>
  </svg>
</template>

<style scoped>
.backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.swell--far {
  animation: swell 5s linear infinite;
}
@keyframes swell {
  to {
    transform: translateX(80px);
  }
}
</style>
