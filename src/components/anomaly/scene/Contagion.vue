<script setup lang="ts">
import { allShlagemons } from '~/data/shlagemons'

/** Le Shlagémon principal tombe malade, puis tous les autres, et les plafonds sautent. */
const WALL = 18

const { t } = useI18n()
const { score, landscape, crew, heroName, burst, impact, pulse, next, at } = useAnomalyScene()

const hero = computed(() => crew.value[0])
const wall = Array.from({ length: WALL }, (_, k) => allShlagemons[Math.floor(k * allShlagemons.length / WALL)])
const step = ref<'hero' | 'heroSick' | 'wall' | 'changed'>('hero')
const sick = ref<number[]>([])
const cap = computed(() => Math.round(100 + 100 * sick.value.length / WALL))

onMounted(() => {
  impact()
  burst('#b83dff')
  score.music(5, 3, 2)
  at(2.5, () => {
    step.value = 'heroSick'
    impact()
  })
  at(6, () => (step.value = 'wall'))
  wall.map((_, i) => i).sort(() => Math.random() - 0.5).forEach((n, j) => at(6.7 + j * (6.5 / WALL), () => {
    sick.value.push(n)
    pulse()
    score.tone(60 + j, 0.1, { type: 'square', vol: 0.06 })
  }))
  at(14, () => {
    step.value = 'changed'
    impact()
  })
  at(17, next)
})
</script>

<template>
  <div class="anomaly-scene contagion">
    <template v-if="step === 'hero' || step === 'heroSick'">
      <p class="anomaly-kicker">
        {{ t('components.anomaly.Reveal.contagion.even', { name: heroName }) }}
      </p>
      <div class="hero anomaly-pop" :class="{ 'anomaly-sick shaken': step === 'heroSick' }">
        <ShlagemonImage :id="hero.id" :alt="heroName" :shiny="hero.shiny" :ultra="hero.ultra" />
      </div>
    </template>
    <template v-else>
      <p class="anomaly-kicker">
        {{ step === 'wall' ? t('components.anomaly.Reveal.contagion.others') : t('components.anomaly.Reveal.contagion.changed') }}
      </p>
      <div class="wall" :class="{ wide: landscape }" aria-hidden="true">
        <div v-for="(mon, i) in wall" :key="mon.id" class="anomaly-pop" :class="{ 'anomaly-sick': sick.includes(i) }">
          <ShlagemonImage :id="mon.id" />
        </div>
      </div>
      <p class="anomaly-heavy caps" :class="{ 'anomaly-slam': step === 'changed' }">
        {{ t('components.anomaly.Reveal.contagion.caps', { level: cap, rarity: cap }) }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.contagion {
  /* Le bouton « Passer » ne doit rien cacher en bas de l'écran. */
  padding-bottom: calc(9cqmin + 60px);
}
.hero {
  width: 60cqmin;
  height: 60cqmin;
}
.hero.shaken {
  animation: anomaly-shake 0.45s 3;
}
.wall {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1cqmin;
  width: min(92cqw, 36cqh);
}
.wall.wide {
  grid-template-columns: repeat(6, 1fr);
  width: min(96cqw, 135cqmin);
}
.wall > div {
  aspect-ratio: 1;
  min-width: 0;
  transition: scale 0.2s;
}
.wall > .anomaly-sick {
  scale: 1.18;
  rotate: -6deg;
}
.caps {
  font-size: 7cqmin;
  color: var(--violet);
}
</style>
