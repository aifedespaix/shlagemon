<script setup lang="ts">
/** La note de la danse et ce qu'elle rapporte. */
import type { ClubReward } from '~/stores/nightclub'
import type { ClubSummary, ClubTrack } from '~/utils/rhythm'
import { formatCompact, formatExact } from '~/utils/formatCompact'

const props = defineProps<{
  track: ClubTrack
  summary: ClubSummary
  reward: ClubReward
}>()
const emit = defineEmits<{ again: [], back: [] }>()
const { t, locale } = useI18n()
const audio = useAudioStore()

onMounted(() => {
  if (['S', 'A', 'B'].includes(props.summary.rank)) {
    audio.playSynthSfx(props.summary.rank === 'S'
      ? 'lootLegendary'
      : 'lootRare')
  }
})

const judgements = ['perfect', 'good', 'ok', 'miss'] as const
</script>

<template>
  <div class="results">
    <div class="board tiny-scrollbar">
      <p class="track">
        {{ track.title }}
      </p>
      <p class="rank" :class="`rank-${summary.rank}`" data-test="club-rank">
        {{ summary.rank }}
      </p>
      <p class="verdict">
        {{ t(`components.nightclub.Results.verdict.${summary.rank}`) }}
      </p>
      <p class="score">
        <b>{{ formatExact(summary.score, locale) }}</b>
        <span>{{ Math.round(summary.accuracy * 100) }} % · {{ t('components.nightclub.Results.combo', { n: summary.maxCombo }) }}</span>
      </p>
      <p v-if="summary.fullCombo || reward.newRecord" class="tags">
        <span v-if="summary.fullCombo">★ {{ t('components.nightclub.Results.fullCombo') }}</span>
        <span v-if="reward.newRecord">{{ t('components.nightclub.Results.record') }}</span>
      </p>
      <dl class="counts">
        <div v-for="key in judgements" :key="key">
          <dt>{{ t(`components.nightclub.Game.judgement.${key}`) }}</dt>
          <dd>{{ summary.counts[key] }}</dd>
        </div>
      </dl>
      <ul class="rewards">
        <li v-if="reward.tip">
          <span class="i-carbon:currency-dollar" aria-hidden="true" />
          {{ t('components.nightclub.Results.tip', { n: formatCompact(reward.tip, locale) }) }}
        </li>
        <li v-if="reward.box">
          <span class="i-carbon:gift" aria-hidden="true" />
          {{ t(`components.nightclub.Results.box.${reward.box}`) }}
        </li>
        <li v-if="reward.vinyl">
          <span class="i-carbon:music" aria-hidden="true" />
          {{ t('components.nightclub.Results.vinyl') }}
        </li>
        <li v-if="!reward.tip && !reward.box && !reward.vinyl">
          {{ t('components.nightclub.Results.nothing') }}
        </li>
      </ul>
    </div>
    <div class="actions">
      <UiButton variant="tonal" tone="neutral" size="lg" class="min-h-12 flex-1" native-type="button" @click="emit('back')">
        {{ t('components.nightclub.Results.back') }}
      </UiButton>
      <UiButton variant="plain" size="lg" class="min-h-12 flex-1" native-type="button" @click="emit('again')">
        {{ t('components.nightclub.Results.again') }}
      </UiButton>
    </div>
  </div>
</template>

<style scoped>
.results {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-height: 0;
  width: 100%;
  max-width: 28rem;
  margin-inline: auto;
}
.board {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: safe center;
  min-height: 0;
  overflow-y: auto;
  gap: 0.25rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  container-type: size;
  background: linear-gradient(#150a26, #0b0616);
  color: #fff;
  text-align: center;
}
.board p {
  margin: 0;
}
.track {
  opacity: 0.7;
  font-size: 0.85rem;
}
.rank {
  font-size: clamp(2.5rem, 14cqh, 5rem);
  font-weight: 900;
  font-style: italic;
  line-height: 1;
  text-shadow: 0 0 24px currentColor;
  animation: stamp 0.5s cubic-bezier(0.2, 1.6, 0.4, 1);
}
@keyframes stamp {
  from {
    transform: scale(2.5) rotate(-20deg);
    opacity: 0;
  }
}
.rank-S {
  color: #ffd23c;
}
.rank-A {
  color: #a6ff3e;
}
.rank-B {
  color: #2ee6ff;
}
.rank-C {
  color: #c9b8ff;
}
.rank-D {
  color: #ff6b6b;
}
.verdict {
  font-weight: 800;
}
.score {
  display: flex;
  flex-direction: column;
}
.score b {
  font-size: 1.6rem;
  font-variant-numeric: tabular-nums;
}
.score span {
  font-size: 0.8rem;
  opacity: 0.75;
}
.tags {
  display: flex;
  gap: 0.4rem;
}
.tags span {
  padding: 0.1rem 0.6rem;
  border-radius: 1rem;
  background: #ffd23c;
  color: #241500;
  font-size: 0.75rem;
  font-weight: 800;
}
.counts {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  width: 100%;
  margin: 0.25rem 0;
}
.counts dt {
  font-size: 0.7rem;
  opacity: 0.7;
}
.counts dd {
  margin: 0;
  font-weight: 800;
}
.rewards {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}
.rewards li {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.4rem;
  border-radius: 0.6rem;
  background: #ffffff17;
  font-weight: 700;
  font-size: 0.85rem;
}
/* Petit écran : tout doit tenir sans défiler. */
@container (max-height: 420px) {
  .track,
  .verdict {
    display: none;
  }
  .rewards {
    gap: 0.2rem;
  }
  .rewards li {
    padding: 0.2rem;
  }
}
.actions {
  display: flex;
  gap: 0.4rem;
}
</style>
