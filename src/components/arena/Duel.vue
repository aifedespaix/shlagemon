<script setup lang="ts">
import type { Character } from '~/type/character'
import type { DexShlagemon } from '~/type/shlagemon'

const props = defineProps<{ player: DexShlagemon, enemy: DexShlagemon, trainer?: Character, lastEnemy?: boolean }>()
const emit = defineEmits<{ (e: 'end', win: boolean): void }>()
const arena = useArenaStore()
function onEnd(result: 'win' | 'lose' | 'draw') {
  emit('end', result === 'win')
}
</script>

<template>
  <BattleRound
    :player="props.player"
    :enemy="props.enemy"
    :tick-delay="500 / arena.speed"
    :click-attack="false"
    items="forbidden"
    :capture-enabled="false"
    :show-xp-bar="false"
    :show-effects="false"
    :trainer="props.trainer"
    :last-enemy="props.lastEnemy"
    @end="onEnd"
  >
    <template #header>
      <slot name="header" />
    </template>
  </BattleRound>
</template>
