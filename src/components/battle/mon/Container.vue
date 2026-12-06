<script setup lang="ts">
import type { FloatingEntry } from '~/composables/useFloatingNumbers'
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
  /** Player owns this Shlagemon with rarity 100 or more. */
  ownsRarity100?: boolean
  /** Player owns a shiny variant of this Shlagemon. */
  ownsShiny?: boolean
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
  color: undefined,
  flipped: false,
  fainted: false,
  flash: false,
  levelPosition: 'bottom',
  showBall: false,
  owned: false,
  ownsRarity100: false,
  ownsShiny: false,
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

const { pulsing } = useLevelUpAnimation(computed(() => props.mon.lvl))
const { onAnimationEnd, onFaintEnd } = useFaintAutoEmit(toRef(props, 'fainted'))
onFaintEnd(() => emit('faintEnd'))

const heldItem = useHeldItem(toRef(props, 'mon'))
const openInfo = useInfoAction(toRef(props, 'mon'), toRef(props, 'belongsToPlayer'))

const srMessages = computed(() => entries.value.map((f: FloatingEntry) =>
  f.kind === 'damage'
    ? t('components.battle.damageTaken', { amount: f.amount })
    : t('components.battle.healedFor', { amount: f.amount }),
))

const dex = useShlagedexStore()
const maxHp = computed(() => dex.maxHp(props.mon))
</script>

<template>
  <div
    class="relative h-full flex flex-1 flex-col items-center justify-center overflow-hidden"
    :class="{ 'saturate-10 contrast-200': props.disease }"
    @contextmenu.prevent="openInfo"
  >
    <BattleMonStatusBadges
      :effects="props.effects"
      :disease="props.disease"
      :disease-remaining="props.diseaseRemaining"
    />

    <!-- Bloc centré sur mobile (nom et PV collés au sprite), pleine hauteur sur desktop -->
    <div class="relative w-full flex flex-col items-center md:h-full">
      <BattleMonHeldItemIcon
        v-if="heldItem"
        :item="heldItem"
        class="absolute bottom-9 left-0 z-150 h-6 w-6"
      />

      <BattleMonInfoButton
        class="absolute bottom-12 right-0 z-150"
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

      <BattleMonLevelIndicator
        class="absolute left-0"
        :class="props.levelPosition === 'top' ? 'top-0' : 'bottom-0'"
        :level="props.mon.lvl"
        :pulsing="pulsing"
      />

      <BattleMonNameRow
        :name="t(props.mon.base.name)"
        :owned="props.owned"
        :show-ball="props.showBall"
        :shiny="props.mon.isShiny"
        :owns-rarity-100="props.ownsRarity100"
        :owns-shiny="props.ownsShiny"
        :tooltip-owned="props.ownsRarity100
          ? t('components.battle.Shlagemon.ownedRarity100Tooltip')
          : t('components.battle.Shlagemon.ownedTooltip')"
        :shiny-label="t('components.battle.Shlagemon.ownedShinyLabel')"
      >
        <template #anchor>
          <BattleMonFloatingNumbers :entries="entries" @end="remove" />
        </template>
        <template #sr>
          <template v-for="(msg, idx) in srMessages" :key="idx">
            {{ msg }}
          </template>
        </template>
      </BattleMonNameRow>

      <BattleMonHPPanel
        :value="hp"
        :max="maxHp"
        :color="props.color"
        :flash="props.flash"
      />
    </div>
  </div>
</template>
