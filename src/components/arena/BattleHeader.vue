<script setup lang="ts">
/**
 * Rail du haut du combat d'arène : numéro du duel, les six adversaires avec
 * leur état (gagné, perdu, en cours, à venir), vitesse du combat et abandon.
 */
const emit = defineEmits<{ (e: 'giveUp'): void }>()

const arena = useArenaStore()
const { t } = useI18n()
const confirming = ref(false)
// « Back » during a duel asks to give up, like the button does.
useBackLayer(() => {
  confirming.value = true
})

// Le bouton « Village » pendant un duel : abandon (défaite) après confirmation.
useVillageExitGuard(() => ({
  title: t('components.arena.BattleHeader.confirmTitle'),
  text: t('components.arena.BattleHeader.confirmText'),
  confirmLabel: t('components.arena.BattleHeader.giveUp'),
  stayLabel: t('components.arena.BattleHeader.keepGoing'),
  beforeLeave: () => emit('giveUp'),
}))

function state(i: number): 'win' | 'lose' | 'current' | 'next' {
  const result = arena.duelResults[i]
  if (result)
    return result
  return i === arena.currentIndex
    ? 'current'
    : 'next'
}
function toggleSpeed() {
  arena.speed = arena.speed === 1
    ? 2
    : 1
}
function confirmGiveUp() {
  confirming.value = false
  emit('giveUp')
}
</script>

<template>
  <div class="scene rail">
    <span class="pill">{{ t('components.arena.BattleHeader.duel', { n: arena.currentIndex + 1, total: arena.enemyTeam.length }) }}</span>
    <ol class="steps" :aria-label="t('components.arena.BattleHeader.progress')">
      <li
        v-for="(mon, i) in arena.enemyTeam"
        :key="mon.id"
        class="step"
        :class="`is-${state(i)}`"
        :aria-current="state(i) === 'current' ? 'step' : undefined"
      >
        <ShlagemonImage
          :id="mon.base.id"
          :alt="t(mon.base.name)"
          :shiny="mon.isShiny" :ultra="mon.isUltra"
          class="h-full w-full object-contain"
        />
        <span v-if="state(i) === 'win'" class="mark i-carbon-checkmark" aria-hidden="true" />
        <span v-else-if="state(i) === 'lose'" class="mark i-carbon-close" aria-hidden="true" />
      </li>
    </ol>
    <button
      type="button"
      class="pill btn"
      :aria-label="t('components.arena.BattleHeader.speed', { n: arena.speed })"
      @click="toggleSpeed"
    >
      ×{{ arena.speed }}
    </button>
    <button
      type="button"
      class="pill btn"
      :aria-label="t('components.arena.BattleHeader.giveUp')"
      @click="confirming = true"
    >
      <span class="i-carbon-close" aria-hidden="true" />
    </button>

    <UiModal v-model="confirming" size="sm" :title="t('components.arena.BattleHeader.confirmTitle')">
      <div class="flex flex-col gap-3">
        <p class="text-sm">
          {{ t('components.arena.BattleHeader.confirmText') }}
        </p>
        <div class="flex justify-end gap-2">
          <UiButton variant="outline" tone="neutral" @click="confirming = false">
            {{ t('components.arena.BattleHeader.keepGoing') }}
          </UiButton>
          <UiButton variant="plain" tone="danger" @click="confirmGiveUp">
            {{ t('components.arena.BattleHeader.giveUp') }}
          </UiButton>
        </div>
      </div>
    </UiModal>
  </div>
</template>

<style scoped>
.rail {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px;
  background: none;
}
.pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 99px;
  background: var(--sc-glass);
  color: var(--sc-fg);
  box-shadow: var(--sc-shadow);
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}
.btn {
  min-width: 36px;
  cursor: pointer;
}
.btn:focus-visible {
  outline: 3px solid var(--sc-focus);
  outline-offset: 2px;
}
.steps {
  display: flex;
  flex: 0 1 auto;
  margin-right: auto;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 2px 6px;
  border-radius: 99px;
  background: var(--sc-glass);
  box-shadow: var(--sc-shadow);
  list-style: none;
}
.step {
  position: relative;
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 50%;
  border: 2px solid transparent;
}
.step.is-next {
  opacity: 0.55;
}
.step.is-current {
  border-color: var(--sc-foe-solid);
}
.step.is-win,
.step.is-lose {
  opacity: 0.75;
}
.step.is-win :deep(img),
.step.is-lose :deep(img) {
  filter: grayscale(1);
}
.mark {
  position: absolute;
  right: -4px;
  bottom: -4px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  color: #fff;
  font-size: 12px;
  padding: 1px;
}
.is-win .mark {
  background: var(--sc-float-heal);
}
.is-lose .mark {
  background: var(--sc-float-damage);
}
</style>
