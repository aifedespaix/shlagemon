<script setup lang="ts">
import type { PokerCard } from '~/utils/casino/poker'
import { rankOf, suitOf } from '~/utils/casino/poker'

/** Carte de poker à plat (52 cartes). `down` montre le dos. */
const props = defineProps<{ card: PokerCard, down?: boolean, glow?: boolean }>()
const { t } = useI18n()
const SYMBOLS = ['♠', '♥', '♦', '♣'] as const
const SUIT_KEYS = ['s', 'h', 'd', 'c'] as const
const rank = computed(() => rankOf(props.card))
const rankText = computed(() => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Record<number, string>)[rank.value] ?? String(rank.value))
const symbol = computed(() => SYMBOLS[suitOf(props.card)])
const red = computed(() => suitOf(props.card) === 1 || suitOf(props.card) === 2)
const label = computed(() => props.down
  ? t('components.casino.Poker.hiddenCard')
  : t('components.casino.Poker.cardName', {
      rank: rankText.value,
      suit: t(`components.casino.Tarot.suit.${SUIT_KEYS[suitOf(props.card)]}`),
    }))
</script>

<template>
  <span class="fcard" :class="{ back: down, glow }" role="img" :aria-label="label">
    <template v-if="!down">
      <b :class="red ? 'red' : 'blk'">{{ rankText }}</b>
      <i :class="red ? 'red' : 'blk'">{{ symbol }}</i>
    </template>
  </span>
</template>

<style scoped>
.fcard {
  position: relative;
  display: inline-flex;
  width: var(--fw, 2.6rem);
  height: calc(var(--fw, 2.6rem) * 1.4);
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: calc(var(--fw, 2.6rem) * 0.14);
  background: #fff;
  box-shadow: 0 1px 0 rgb(0 0 0 / 0.28);
  line-height: 1;
  container-type: inline-size;
  flex-shrink: 0;
}
.fcard.glow {
  box-shadow:
    0 0 0 3px #ffe27a,
    0 0 12px 2px #ffd34dbb;
}
.fcard.back {
  background: #b3172d;
  border: 0.18rem solid #fff;
  background-image: repeating-linear-gradient(45deg, #ffffff22 0 0.25rem, transparent 0.25rem 0.5rem);
}
b {
  font-size: 42cqw;
  font-weight: 800;
}
i {
  font-size: 46cqw;
  font-style: normal;
}
.red {
  color: #d1203a;
}
.blk {
  color: #1b1f27;
}
</style>
