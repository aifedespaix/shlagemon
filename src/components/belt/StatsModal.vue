<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { captureBelt } from '~/data/items/wearables/captureBelt'
import { BELT_BASE_CAP, BELT_MAX_LEVEL, BELT_POINTS_PER_LEVEL } from '~/data/resistance'
import { masterTotalChance } from '~/utils/capture'

/**
 * Statistiques de la ceinture de l'espace (globale, sans porteur). De haut en
 * bas : niveau et puissance, chance de capture de la Master avec et sans
 * ceinture sur un 200/200, plafond de niveau lié à la Résistance, amélioration.
 */
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t } = useI18n()
const { fmt } = useNumberFormat()
const game = useGameStore()
const resistance = useResistanceStore()
const inventory = useInventoryStore()
const k = 'components.belt.StatsModal'

const open = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v),
})

const level = computed(() => resistance.beltLevel)
const points = computed(() => resistance.beltPoints)
const next = computed(() => resistance.nextBeltPoints)
const cost = computed(() => resistance.beltUpgradeCost)
const masterStock = computed(() => inventory.items['master-shlag'] ?? 0)

/** Un 200/200 type, à PV pleins ou presque K.O., pour comparer avec et sans ceinture. */
function chance(hp: number, belt: number, ultra = false) {
  const enemy = {
    lvl: 200,
    rarity: 200,
    hp: 100,
    hpCurrent: hp,
    isUltra: ultra,
  } as DexShlagemon
  return masterTotalChance(enemy, belt)
}
const rows = computed(() => [
  {
    key: 'full',
    without: chance(100, 0),
    withBelt: chance(100, points.value),
  },
  {
    key: 'low',
    without: chance(1, 0),
    withBelt: chance(1, points.value),
  },
  {
    key: 'ultra',
    without: chance(1, 0, true),
    withBelt: chance(1, points.value, true),
  },
])
const pct = (n: number) => `${n.toFixed(1)} %`

/** Niveaux : ceux acquis, ceux que la Résistance débloque, ceux hors de portée. */
const pips = computed(() => Array.from({ length: BELT_MAX_LEVEL }, (_, i) => {
  const n = i + 1
  return {
    n,
    state: n <= level.value
      ? 'done'
      : n <= resistance.beltCap
        ? 'open'
        : 'locked',
  }
}))

const rankName = computed(() => t(`components.laboratory.Resistance.rank.r${resistance.rank}`))
const nextMilestone = computed(() => resistance.next)
const capReason = computed(() => level.value >= BELT_MAX_LEVEL
  ? t(`${k}.maxed`)
  : t(`${k}.capped`, { cap: resistance.beltCap, base: BELT_BASE_CAP }))

function upgrade() {
  resistance.upgradeBelt()
}
</script>

<template>
  <UiModal v-model="open" :title="t(captureBelt.name)" size="md">
    <div class="belt flex flex-col gap-4">
      <!-- Puissance -->
      <section class="hero">
        <span class="hero-orb" aria-hidden="true"><span :class="captureBelt.icon" /></span>
        <div class="min-w-0 flex-1">
          <b class="block text-base leading-tight">{{ t(`${k}.level`, { n: level, max: BELT_MAX_LEVEL }) }}</b>
          <span class="mt-0.5 block text-xs opacity-80">{{ t(`${k}.global`) }}</span>
        </div>
        <div class="text-right">
          <b class="block text-2xl leading-none tabular-nums">+{{ points.toFixed(2) }}</b>
          <span class="text-[11px] uppercase opacity-70">{{ t(`${k}.points`) }}</span>
        </div>
      </section>

      <!-- Paliers de niveau -->
      <section class="flex flex-col gap-2">
        <h3 class="eyebrow">
          {{ t(`${k}.levels`) }}
        </h3>
        <ol class="flex gap-1" :aria-label="t(`${k}.levels`)">
          <li v-for="p in pips" :key="p.n" class="pip" :class="`is-${p.state}`">
            {{ p.n }}
          </li>
        </ol>
        <p class="text-xs opacity-70">
          {{ capReason }} {{ t(`${k}.perLevel`, { n: BELT_POINTS_PER_LEVEL }) }}
        </p>
      </section>

      <!-- Effet sur la Master -->
      <section class="flex flex-col gap-2">
        <h3 class="eyebrow">
          {{ t(`${k}.effect`) }}
        </h3>
        <div class="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1.5 text-sm">
          <span class="text-xs opacity-60" />
          <span class="text-right text-xs opacity-60">{{ t(`${k}.without`) }}</span>
          <span class="text-right text-xs opacity-60">{{ t(`${k}.with`) }}</span>
          <template v-for="r in rows" :key="r.key">
            <span>{{ t(`${k}.rows.${r.key}`) }}</span>
            <span class="text-right tabular-nums opacity-70">{{ pct(r.without) }}</span>
            <b class="text-right text-fuchsia-600 tabular-nums dark:text-fuchsia-400">{{ pct(r.withBelt) }}</b>
          </template>
        </div>
        <p class="text-xs opacity-70">
          {{ t(`${k}.rule`) }}
        </p>
      </section>

      <!-- Résistance et stock -->
      <section class="grid grid-cols-2 gap-2">
        <div class="stat">
          <span class="eyebrow">{{ t(`${k}.rank`) }}</span>
          <b class="text-sm">{{ rankName }}</b>
          <span class="text-xs opacity-70">
            {{ nextMilestone
              ? t(`${k}.nextMilestone`, { n: nextMilestone.count, have: resistance.maxedCount })
              : t(`${k}.allMilestones`) }}
          </span>
        </div>
        <div class="stat">
          <span class="eyebrow">{{ t(`${k}.stock`) }}</span>
          <b class="text-sm tabular-nums">{{ fmt(masterStock) }}</b>
          <span class="text-xs opacity-70">{{ t(`${k}.stockText`) }}</span>
        </div>
      </section>

      <!-- Amélioration -->
      <section class="flex flex-col gap-1.5">
        <UiButton v-if="cost !== null" type="valid" :disabled="game.shlagpur < cost" @click="upgrade">
          {{ t(`${k}.upgrade`, { n: level + 1, price: fmt(cost) }) }}
        </UiButton>
        <p v-if="cost !== null && next !== null" class="text-center text-xs opacity-70">
          {{ t(`${k}.upgradeGain`, { from: points.toFixed(2), to: next.toFixed(2) }) }}
        </p>
      </section>
    </div>
  </UiModal>
</template>

<style scoped>
.eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.6;
}
.hero {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding: 0.875rem;
  border-radius: 0.875rem;
  color: #fdf4ff;
  background: linear-gradient(135deg, #2a1033, #4a1a5c);
  border: 1px solid rgb(192 38 211 / 0.5);
}
.hero-orb {
  display: grid;
  place-items: center;
  flex: none;
  width: 3rem;
  height: 3rem;
  border-radius: 999px;
  font-size: 1.75rem;
  color: #f0abfc;
  background: rgb(192 38 211 / 0.2);
}
.pip {
  flex: 1;
  display: grid;
  place-items: center;
  height: 1.75rem;
  border-radius: 0.375rem;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.pip.is-done {
  background: rgb(192 38 211);
  color: #fff;
}
.pip.is-open {
  border: 1px dashed rgb(192 38 211 / 0.7);
  color: rgb(162 28 175);
}
.dark .pip.is-open {
  color: rgb(240 171 252);
}
.pip.is-locked {
  background: rgb(148 163 184 / 0.18);
  opacity: 0.5;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  padding: 0.625rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(148 163 184 / 0.35);
}
</style>
