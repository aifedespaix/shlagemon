<script setup lang="ts">
import type { TarotCard } from '~/utils/casino/tarot'
import { decode } from '~/utils/casino/tarot'

/**
 * Carte de tarot dessinée à plat : couleurs avec leur rang, atouts avec un grand
 * chiffre, excuse avec une étoile. Aucun relief, seulement des aplats.
 */
const props = defineProps<{
  card: TarotCard
  /** Verso (carte cachée). */
  down?: boolean
}>()

const { t } = useI18n()
const SYMBOLS = { h: '♥', d: '♦', s: '♠', c: '♣' } as const
const d = computed(() => decode(props.card))
const symbol = computed(() => d.value.suit ? SYMBOLS[d.value.suit] : '')
const red = computed(() => d.value.suit === 'h' || d.value.suit === 'd')
const rankText = computed(() => d.value.rank >= 11
  ? t(`components.casino.Tarot.rank.${d.value.rank}`)
  : String(d.value.rank))
const label = computed(() => {
  if (props.down)
    return t('components.casino.Tarot.hiddenCard')
  if (d.value.kind === 'excuse')
    return t('components.casino.Tarot.excuse')
  if (d.value.kind === 'trump')
    return t('components.casino.Tarot.trumpName', { n: d.value.rank })
  return t('components.casino.Tarot.cardName', {
    rank: d.value.rank >= 11
      ? t(`components.casino.Tarot.rankLong.${d.value.rank}`)
      : d.value.rank,
    suit: t(`components.casino.Tarot.suit.${d.value.suit}`),
  })
})
/** Les gros atouts (15 et plus) sont plus chauds, le 21 est doré. */
const tier = computed(() => d.value.rank === 21
  ? 'gold'
  : d.value.rank >= 15
    ? 'hot'
    : d.value.rank >= 8
      ? 'mid'
      : 'low')
</script>

<template>
  <span class="tcard" :class="[down ? 'tcard-back' : d.kind, d.kind === 'trump' ? `tier-${tier}` : '']" role="img" :aria-label="label">
    <template v-if="!down">
      <template v-if="d.kind === 'suit'">
        <span class="corner" :class="red ? 'red' : 'blk'"><b>{{ rankText }}</b><i>{{ symbol }}</i></span>
        <span class="mid" :class="red ? 'red' : 'blk'">{{ symbol }}</span>
      </template>
      <template v-else-if="d.kind === 'trump'">
        <span class="corner"><b>{{ d.rank }}</b></span>
        <span class="mid num">{{ d.rank }}</span>
      </template>
      <span v-else class="mid star">★</span>
    </template>
  </span>
</template>

<style scoped>
.tcard {
  position: relative;
  display: block;
  width: var(--tw, 2.6rem);
  height: calc(var(--tw, 2.6rem) * 1.5);
  border-radius: calc(var(--tw, 2.6rem) * 0.14);
  background: #fff;
  box-shadow: 0 1px 0 rgb(0 0 0 / 0.28);
  container-type: inline-size;
  overflow: hidden;
}
.tcard-back {
  background: #0b5c3b;
  border: 0.18rem solid #fff;
  background-image: repeating-linear-gradient(45deg, #ffffff1f 0 0.25rem, transparent 0.25rem 0.5rem);
}
.trump {
  background: #fff7e0;
  box-shadow:
    inset 0 0 0 0.12rem #c99a1a,
    0 1px 0 rgb(0 0 0 / 0.28);
}
.trump.tier-mid {
  background: #e8f1ff;
  box-shadow:
    inset 0 0 0 0.12rem #3b6fd0,
    0 1px 0 rgb(0 0 0 / 0.28);
}
.trump.tier-low {
  background: #eef3ee;
  box-shadow:
    inset 0 0 0 0.12rem #5a7d62,
    0 1px 0 rgb(0 0 0 / 0.28);
}
.trump.tier-hot {
  background: #ffece6;
  box-shadow:
    inset 0 0 0 0.12rem #d1442a,
    0 1px 0 rgb(0 0 0 / 0.28);
}
.trump.tier-gold {
  background: #f3c734;
  box-shadow:
    inset 0 0 0 0.12rem #8a6500,
    0 1px 0 rgb(0 0 0 / 0.28);
}
.excuse {
  background: #1d2230;
  color: #f3c734;
}
.corner {
  position: absolute;
  left: 8%;
  top: 4%;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1;
  color: #1b1f27;
}
.corner b {
  font-size: 26cqw;
  font-weight: 800;
}
.corner i {
  font-size: 22cqw;
  font-style: normal;
}
.mid {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 12%;
  font-size: 58cqw;
  line-height: 1;
}
.mid.num {
  font-size: 52cqw;
  font-weight: 800;
  color: #1b1f27;
}
.mid.star {
  align-items: center;
  padding: 0;
  font-size: 70cqw;
}
.red {
  color: #d1203a;
}
.blk {
  color: #1b1f27;
}
.corner.red b,
.corner.red i {
  color: #d1203a;
}
</style>
