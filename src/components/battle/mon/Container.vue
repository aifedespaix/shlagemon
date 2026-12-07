<script setup lang="ts">
import type { FloatingEntry } from '~/composables/useFloatingNumbers'
import type { ActiveEffect } from '~/type/effect'
import type { DexShlagemon } from '~/type/shlagemon'

interface Props {
  mon: DexShlagemon
  hp: number
  flipped?: boolean
  fainted?: boolean
  flash?: boolean
  belongsToPlayer?: boolean
  effects?: ActiveEffect[]
  disease?: boolean
  diseaseRemaining?: number
  /** Incremented on each manual hit to play the sprite recoil. */
  hitKey?: number
  /** Incremented on each auto-attack to play the sprite lunge. */
  lungeKey?: number
  /** Hide some HP changes from the floating numbers (see `useFloatingNumbers`). */
  skipFloating?: (delta: number) => boolean
}

const props = withDefaults(defineProps<Props>(), {
  flipped: false,
  fainted: false,
  flash: false,
  belongsToPlayer: false,
  effects: () => [],
  disease: false,
  diseaseRemaining: 0,
  hitKey: 0,
  lungeKey: 0,
  skipFloating: undefined,
})

const emit = defineEmits<{ (e: 'faintEnd'): void }>()
const { t } = useI18n()

const documentVisibility = useDocumentVisibility()
const visible = computed(() => documentVisibility.value === 'visible')

const hp = toRef(props, 'hp')
const { entries, remove } = useFloatingNumbers(hp, visible, {
  skip: delta => props.skipFloating?.(delta) ?? false,
})

const { onAnimationEnd, onFaintEnd } = useFaintAutoEmit(toRef(props, 'fainted'))
onFaintEnd(() => emit('faintEnd'))

const heldItem = useHeldItem(toRef(props, 'mon'))
const openInfo = useInfoAction(toRef(props, 'mon'), toRef(props, 'belongsToPlayer'))

const srMessages = computed(() => entries.value.map((f: FloatingEntry) =>
  f.kind === 'damage'
    ? t('components.battle.damageTaken', { amount: f.amount })
    : t('components.battle.healedFor', { amount: f.amount }),
))
</script>

<template>
  <div
    class="relative h-full w-full flex items-end justify-center"
    :class="{ 'saturate-10 contrast-200': props.disease }"
    @contextmenu.prevent="openInfo"
  >
    <BattleMonStatusBadges
      :effects="props.effects"
      :disease="props.disease"
      :disease-remaining="props.diseaseRemaining"
    />
    <BattleMonHeldItemIcon
      v-if="heldItem"
      :item="heldItem"
      class="absolute bottom-1 left-0 z-150 h-6 w-6"
    />
    <BattleMonInfoButton
      class="absolute bottom-1 right-0 z-150"
      :label="t('components.battle.Shlagemon.infoTooltip')"
      @open-info="openInfo"
    />
    <BattleMonImageWithFaint
      :id="props.mon.base.id"
      :alt="t(props.mon.base.name)"
      :shiny="props.mon.isShiny"
      :flipped="props.flipped"
      :fainted="props.fainted"
      :flash="props.flash"
      :hit-key="props.hitKey"
      :lunge-key="props.lungeKey"
      @faint-anim-end="onAnimationEnd"
    />
    <!-- Chiffres flottants au-dessus du sprite ; lecteurs d'écran en parallèle. -->
    <div class="pointer-events-none absolute left-1/2 top-[12%] z-160 h-0 w-0 -translate-x-1/2">
      <BattleMonFloatingNumbers :entries="entries" @end="remove" />
    </div>
    <span class="sr-only" aria-live="polite">
      <template v-for="(msg, idx) in srMessages" :key="idx">
        {{ msg }}
      </template>
    </span>
  </div>
</template>
