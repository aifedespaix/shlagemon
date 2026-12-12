<script setup lang="ts">
/**
 * Bouton ×1 / ×2 des combats de dresseur et de roi. Le choix est mémorisé :
 * quelqu'un qui préfère ×2 n'a pas à le remettre à chaque roi.
 */
const trainerBattle = useTrainerBattleStore()
const { t } = useI18n()
const fast = computed(() => trainerBattle.speed === 2)
</script>

<template>
  <button
    v-tooltip="t('components.battle.SpeedToggle.hint')"
    type="button"
    class="speed-toggle"
    :class="{ 'is-fast': fast }"
    :aria-pressed="fast"
    :aria-label="t('components.battle.SpeedToggle.label', { n: trainerBattle.speed })"
    @click="trainerBattle.toggleSpeed()"
  >
    <span class="i-mdi-fast-forward text-sm" aria-hidden="true" />
    ×{{ trainerBattle.speed }}
  </button>
</template>

<style scoped>
.speed-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  min-width: 52px;
  padding: 0 10px;
  border-radius: 99px;
  background: var(--sc-glass);
  color: var(--sc-fg);
  box-shadow: var(--sc-shadow);
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    transform 0.1s ease;
}
.speed-toggle:active {
  transform: scale(0.94);
}
.speed-toggle.is-fast {
  background: var(--sc-foe-solid);
  color: #fff;
}
.speed-toggle:focus-visible {
  outline: 3px solid var(--sc-focus);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .speed-toggle {
    transition: none;
  }
  .speed-toggle:active {
    transform: none;
  }
}
</style>
