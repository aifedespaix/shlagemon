<script setup lang="ts">
import type { Card } from '~/utils/casino/blackjack'
import { cardLabel } from '~/utils/casino/blackjack'

/**
 * Carte à jouer dessinée à plat. Le store ne garde que la valeur (1-10) : la
 * couleur et la figure sont déduites de `seed`, donc stables pour une même place.
 */
const props = defineProps<{ value: Card, seed: number, down?: boolean }>()

const SUITS = ['♠', '♥', '♦', '♣'] as const
const suit = computed(() => SUITS[(props.seed * 7 + props.value * 3) % 4])
const red = computed(() => suit.value === '♥' || suit.value === '♦')
const rank = computed(() => cardLabel(props.value, props.seed + props.value))
const isFace = computed(() => ['J', 'Q', 'K'].includes(rank.value))
</script>

<template>
  <div class="pcard" :class="{ 'pcard-back': down }" role="img" :aria-label="down ? 'carte cachée' : `${rank} ${suit}`">
    <template v-if="!down">
      <span class="corner" :class="red ? 'red' : 'blk'">
        <b>{{ rank }}</b><i>{{ suit }}</i>
      </span>
      <span class="mid" :class="[red ? 'red' : 'blk', isFace ? 'face' : '']">{{ isFace ? rank : suit }}</span>
      <span class="corner corner-end" :class="red ? 'red' : 'blk'">
        <b>{{ rank }}</b><i>{{ suit }}</i>
      </span>
    </template>
  </div>
</template>

<style scoped>
.pcard {
  position: relative;
  width: var(--card-w, 3.6rem);
  height: calc(var(--card-w, 3.6rem) * 1.4);
  flex-shrink: 0;
  border-radius: 0.5rem;
  background: #fff;
  box-shadow: 0 1px 0 rgb(0 0 0 / 0.25);
  container-type: inline-size;
}
.pcard-back {
  background: #b3172d;
  border: 0.22rem solid #fff;
  background-image:
    linear-gradient(45deg, #ffffff22 25%, transparent 25%, transparent 75%, #ffffff22 75%),
    linear-gradient(45deg, #ffffff22 25%, transparent 25%, transparent 75%, #ffffff22 75%);
  background-size: 0.7rem 0.7rem;
  background-position:
    0 0,
    0.35rem 0.35rem;
}
.corner {
  position: absolute;
  left: 0.28rem;
  top: 0.18rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1;
}
.corner b {
  font-size: 1rem;
  font-weight: 800;
}
.corner i {
  font-size: 0.8rem;
  font-style: normal;
}
.corner-end {
  left: auto;
  top: auto;
  right: 0.28rem;
  bottom: 0.18rem;
  transform: rotate(180deg);
}
.mid {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: calc(var(--card-w, 3.6rem) * 0.62);
  line-height: 1;
}
.mid.face {
  font-size: calc(var(--card-w, 3.6rem) * 0.55);
  font-weight: 800;
  opacity: 0.18;
}
.red {
  color: #d1203a;
}
.blk {
  color: #1b1f27;
}
</style>
