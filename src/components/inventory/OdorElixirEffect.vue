<script setup lang="ts">
/**
 * Retour de l'Élixir d'Odeur : au moment où il est utilisé, un nuage de parfum
 * monte devant le Shlagémon, des paillettes jaillissent et une carte annonce
 * « rareté = niveau ». Son : vaporisation puis halo (`odorSpray`, `odorAura`).
 * Animations réduites : plus de nuage ni de paillettes, la carte seule reste.
 * Le volume suit le réglage SFX (le store audio coupe le son si SFX coupés).
 */
const store = useOdorElixirStore()
const audio = useAudioStore()
const reduced = useReducedMotion()
const { t } = useI18n()

const active = ref<typeof store.lastUse>(null)
let timer: ReturnType<typeof setTimeout> | undefined
let soundTimer: ReturnType<typeof setTimeout> | undefined

watch(() => store.lastUse?.key, () => {
  if (!store.lastUse)
    return
  active.value = store.lastUse
  audio.playSynthSfx('odorSpray')
  clearTimeout(soundTimer)
  soundTimer = setTimeout(() => audio.playSynthSfx('odorAura'), 380)
  clearTimeout(timer)
  timer = setTimeout(() => active.value = null, reduced.value ? 2800 : 3200)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(soundTimer)
})

const puffs = Array.from({ length: 9 }, (_, i) => ({
  style: {
    '--x': `${(i - 4) * 9}%`,
    '--d': `${i * 0.09}s`,
    '--s': `${0.8 + (i % 3) * 0.35}`,
  },
}))
</script>

<template>
  <Teleport to="body">
    <div v-if="active" :key="active.key" class="odor" role="status" aria-live="polite">
      <div v-if="!reduced" class="odor-cloud" aria-hidden="true">
        <i v-for="(p, i) in puffs" :key="i" class="puff" :style="p.style" />
        <LootboxSparkles :rarity="3" :count="22" :reach="170" />
      </div>
      <div class="odor-card">
        <div class="odor-title">
          {{ t('components.inventory.OdorElixirEffect.title', { name: t(active.name) }) }}
        </div>
        <div class="odor-line">
          {{ t('components.inventory.OdorElixirEffect.line', { before: active.before, after: active.after }) }}
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.odor {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  pointer-events: none;
  --lc: #facc15;
}
.odor-cloud {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
}
.puff {
  position: absolute;
  left: var(--x);
  top: 0;
  width: 110px;
  height: 110px;
  margin: -55px 0 0 -55px;
  border-radius: 50%;
  background: radial-gradient(circle, rgb(253 224 71 / 0.75), rgb(250 204 21 / 0) 70%);
  opacity: 0;
  animation: puff 2.2s ease-out var(--d) both;
}
@keyframes puff {
  0% {
    opacity: 0;
    transform: translateY(60px) scale(0.3);
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-170px) scale(calc(var(--s) * 1.6));
  }
}
.odor-card {
  position: relative;
  margin-top: 150px;
  padding: 10px 18px;
  text-align: center;
  background: var(--color-bg, #fff);
  color: var(--color-text, #111);
  border: 2px solid #facc15;
  border-left-width: 8px;
  animation: card 3.2s ease both;
}
:global(.dark) .odor-card {
  --color-bg: #1f2937;
  --color-text: #f9fafb;
}
.odor-title {
  font-weight: 800;
  font-size: 14px;
}
.odor-line {
  font-size: 12px;
  opacity: 0.8;
}
@keyframes card {
  0% {
    opacity: 0;
    transform: translateY(14px);
  }
  12%,
  80% {
    opacity: 1;
    transform: none;
  }
  100% {
    opacity: 0;
  }
}
:global(.reduce-motion) .odor-card {
  animation: card-fade 2.8s ease both;
}
@keyframes card-fade {
  0%,
  100% {
    opacity: 0;
  }
  10%,
  85% {
    opacity: 1;
  }
}
</style>
