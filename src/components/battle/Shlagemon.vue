<script setup lang="ts">
import type { ActiveEffect } from '~/type/effect'
import type { DexShlagemon } from '~/type/shlagemon'

interface Props {
  mon: DexShlagemon
  hp: number
  color?: string
  flipped?: boolean
  fainted?: boolean
  flash?: boolean
  levelPosition?: 'top' | 'bottom'
  showBall?: boolean
  owned?: boolean
  ownsRarity100?: boolean
  ownsShiny?: boolean
  belongsToPlayer?: boolean
  effects?: ActiveEffect[]
  disease?: boolean
  diseaseRemaining?: number
  /** Incremented on each manual hit to play the sprite recoil. */
  hitKey?: number
  /** Incremented on each auto-attack to play the sprite lunge. */
  lungeKey?: number
  /** Hide some HP changes from the floating numbers. */
  skipFloating?: (delta: number) => boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ (e: 'faintEnd'): void }>()
</script>

<template>
  <BattleMonContainer class="max-w-sm" v-bind="props" @faint-end="emit('faintEnd')" />
</template>
