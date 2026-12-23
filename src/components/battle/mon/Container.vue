<script setup lang="ts">
import type { FloatingEntry } from '~/composables/useFloatingNumbers'
import type { DexShlagemon } from '~/type/shlagemon'

interface Props {
  mon: DexShlagemon
  hp: number
  flipped?: boolean
  fainted?: boolean
  flash?: boolean
  belongsToPlayer?: boolean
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
  disease: false,
  diseaseRemaining: 0,
  hitKey: 0,
  lungeKey: 0,
  skipFloating: undefined,
})

const emit = defineEmits<{ (e: 'faintEnd'): void }>()
const { t } = useI18n()
const { fmt } = useNumberFormat()

const documentVisibility = useDocumentVisibility()
const visible = computed(() => documentVisibility.value === 'visible')

const anomaly = useAnomalyStore()
/** Ennemi touché par le fascisme : halo violet et décrochage de l'image (anomalie seulement). */
const corrupted = computed(() => !props.belongsToPlayer && anomaly.active && (props.mon.rarity > 100 || props.mon.lvl > 100))

const hp = toRef(props, 'hp')
const { entries, remove } = useFloatingNumbers(hp, visible, {
  skip: delta => props.skipFloating?.(delta) ?? false,
})

const { onAnimationEnd, onFaintEnd } = useFaintAutoEmit(toRef(props, 'fainted'))
onFaintEnd(() => emit('faintEnd'))

const openInfo = useInfoAction(toRef(props, 'mon'), toRef(props, 'belongsToPlayer'), () => ({ hp: props.hp, maxHp: props.mon.hp }))

const srMessages = computed(() => entries.value.map((f: FloatingEntry) =>
  f.kind === 'damage'
    ? t('components.battle.damageTaken', {
        amount: fmt(f.amount),
      })
    : t('components.battle.healedFor', {
        amount: fmt(f.amount),
      }),
))
</script>

<template>
  <div
    class="relative h-full w-full flex items-end justify-center"
    :class="{ 'saturate-10 contrast-200': props.disease }"
    @contextmenu.prevent="openInfo"
  >
    <BattleMonStatusBadges
      :mon="props.belongsToPlayer ? props.mon : null"
      :disease="props.disease"
      :disease-remaining="props.diseaseRemaining"
    />
    <BattleMonImageWithFaint
      :id="props.mon.base.id"
      :alt="t(props.mon.base.name)"
      :shiny="props.mon.isShiny"
      :corrupted="corrupted"
      :ultra="props.mon.isUltra"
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
