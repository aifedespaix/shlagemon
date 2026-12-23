<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { BELT_RESPEC_COST, BELT_SPEC_EFFECTS, BELT_SPEC_IDS, BELT_SPEC_LEVELS, BELT_TENACITY_MAX_FAILS, BELT_TENACITY_STEP, MASTER_PITY_THROWS } from '~/data/beltSpecs'
import { captureBelt } from '~/data/items/wearables/captureBelt'
import { BELT_MAX_LEVEL, BELT_POINTS_PER_LEVEL } from '~/data/resistance'
import { toast } from '~/modules/toast'
import { masterTotalChance } from '~/utils/capture'

/**
 * Statistiques de la ceinture de l'espace (globale, sans porteur). De haut en
 * bas : niveau et puissance, chance de capture de la Master avec et sans
 * ceinture sur un 200/200, plafond de niveau lié à la Résistance, amélioration.
 */
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const audio = useAudioStore()
const { t, locale } = useI18n()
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
/** Carte « prochaine étape » : acheter, attendre un palier, ou rien (maximum). */
const step = computed(() => {
  if (level.value >= BELT_MAX_LEVEL) {
    return {
      kind: 'max' as const,
      title: t(`${k}.stepMax`),
      text: '',
    }
  }
  if (cost.value !== null) {
    return {
      kind: 'open' as const,
      title: t(`${k}.stepTitle`),
      text: t(`${k}.stepOpen`, {
        n: level.value + 1,
        price: fmt(cost.value),
      }),
    }
  }
  const need = resistance.nextCapAt ?? 0
  return {
    kind: 'blocked' as const,
    title: t(`${k}.stepBlocked`, { n: level.value }),
    text: t(`${k}.stepBlockedText`, {
      next: level.value + 1,
      need,
      missing: Math.max(0, need - resistance.maxedCount),
    }),
    progress: need
      ? Math.min(100, resistance.maxedCount / need * 100)
      : 100,
    hint: t(`${k}.maxedHint`, { have: resistance.maxedCount }),
  }
})

const rank = computed(() => resistance.specRank)
const num = (v: number) => v.toLocaleString(locale.value, { maximumFractionDigits: 2 })
/** Effet d'une branche à un rang donné, déjà formaté (×1,25, 15…). */
const effectAt = (id: (typeof BELT_SPEC_IDS)[number], r: 1 | 2) => num(BELT_SPEC_EFFECTS[id][r - 1])
const specs = computed(() => BELT_SPEC_IDS.map((id) => {
  const shown = (rank.value >= 1
    ? rank.value
    : 1) as 1 | 2
  return {
    id,
    active: resistance.beltSpec === id,
    text: t(`${k}.${id}Text`, {
      v: effectAt(id, shown),
    }),
    // Ce que donnera le rang suivant, tant qu'il n'est pas atteint.
    next: rank.value === 1
      ? t(`${k}.specNextEffect`, {
          rank: 2,
          v: effectAt(id, 2),
        })
      : '',
  }
}))
/** Les deux rangs, avec leur état : atteint, actuel (dernier atteint) ou à atteindre. */
const rankSteps = computed(() => BELT_SPEC_LEVELS.map((n, i) => {
  const r = i + 1
  return {
    r,
    n,
    state: rank.value >= r
      ? (rank.value === r
          ? 'current'
          : 'done')
      : 'locked',
  }
}))
const specHint = computed(() => resistance.beltSpec === null
  ? t(`${k}.specFree`)
  : t(`${k}.specChange`, {
      price: fmt(BELT_RESPEC_COST),
    }))
function choose(id: (typeof BELT_SPEC_IDS)[number]) {
  if (resistance.chooseSpec(id)) {
    audio.playSynthSfx('lbUpgrade')
    toast.success(t(`${k}.specChosen`, {
      name: t(`${k}.${id}`),
    }), { category: 'money', level: 0 })
  }
}

function upgrade() {
  if (resistance.upgradeBelt())
    audio.playSynthSfx('lbUpgrade')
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

      <!-- Prochaine étape -->
      <section class="step" :class="`is-${step.kind}`" data-testid="belt-step">
        <b class="block text-sm">{{ step.title }}</b>
        <p v-if="step.text" class="text-xs">
          {{ step.text }}
        </p>
        <template v-if="step.kind === 'blocked'">
          <div class="step-bar">
            <i :style="{ width: `${step.progress}%` }" />
          </div>
          <p class="text-xs opacity-70">
            {{ step.hint }}
          </p>
        </template>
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
          {{ t(`${k}.perLevel`, { n: BELT_POINTS_PER_LEVEL }) }}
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

      <!-- Spécialisation -->
      <section class="flex flex-col gap-2">
        <h3 class="eyebrow">
          {{ t(`${k}.specs`) }}
        </h3>
        <div class="rankbar">
          <b class="text-sm">{{ rank < 1 ? t(`${k}.specRankZero`) : t(`${k}.specRankNow`, { rank }) }}</b>
          <ol class="flex gap-1.5">
            <li v-for="st in rankSteps" :key="st.r" class="rank" :class="`is-${st.state}`">
              <b class="block">{{ t(`${k}.specRankStep`, { rank: st.r, n: st.n }) }}</b>
              <span class="block opacity-80">
                {{ st.state === 'current' ? t(`${k}.specStepCurrent`) : st.state === 'done' ? t(`${k}.specStepDone`) : t(`${k}.specStepLocked`, { n: st.n, level }) }}
              </span>
            </li>
          </ol>
        </div>
        <ul class="flex flex-col gap-1.5">
          <li v-for="s in specs" :key="s.id" class="spec" :class="{ 'is-active': s.active, 'is-off': rank < 1 }">
            <div class="min-w-0 flex-1">
              <b class="block text-sm">{{ t(`${k}.${s.id}`) }}</b>
              <span class="block text-xs opacity-75">{{ s.text }}</span>
              <span v-if="s.next" class="block text-xs opacity-60">{{ s.next }}</span>
            </div>
            <span v-if="s.active" class="text-xs text-fuchsia-600 font-bold dark:text-fuchsia-400">{{ t(`${k}.specActive`) }}</span>
            <UiButton
              v-else
              size="sm"
              :disabled="rank < 1 || game.shlagpur < resistance.specChangeCost"
              @click="choose(s.id)"
            >
              {{ resistance.specChangeCost > 0 ? t(`${k}.specPrice`, { price: fmt(resistance.specChangeCost) }) : t(`${k}.specChoose`) }}
            </UiButton>
          </li>
        </ul>
        <p class="text-xs opacity-70">
          {{ specHint }}
        </p>
      </section>

      <!-- Ténacité -->
      <section class="flex flex-col gap-1">
        <h3 class="eyebrow">
          {{ t(`${k}.tenacity`) }}
        </h3>
        <p class="text-xs opacity-80">
          {{ t(`${k}.tenacityText`, { step: BELT_TENACITY_STEP, max: BELT_TENACITY_STEP * BELT_TENACITY_MAX_FAILS, pity: MASTER_PITY_THROWS }) }}
        </p>
      </section>

      <!-- Résistance et stock -->
      <section class="grid grid-cols-2 gap-2">
        <div class="stat">
          <span class="eyebrow">{{ t(`${k}.rank`) }}</span>
          <b class="text-sm">{{ rankName }}</b>
          <span class="text-xs opacity-70">
            {{ nextMilestone
              ? t(`${k}.nextMilestone`, { n: nextMilestone.count, missing: nextMilestone.count - resistance.maxedCount })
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
.step {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(192 38 211 / 0.6);
  background: rgb(192 38 211 / 0.08);
}
.step-bar {
  height: 0.5rem;
  border-radius: 0.25rem;
  background: rgb(148 163 184 / 0.3);
  overflow: hidden;
}
.step-bar i {
  display: block;
  height: 100%;
  background: rgb(192 38 211);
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
.rankbar {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}
.rank {
  flex: 1;
  padding: 0.375rem 0.5rem;
  border-radius: 0.5rem;
  font-size: 11px;
  border: 1px dashed rgb(148 163 184 / 0.5);
  opacity: 0.6;
}
.rank.is-done {
  border-style: solid;
  opacity: 0.85;
}
.rank.is-current {
  border: 2px solid rgb(192 38 211);
  background: rgb(192 38 211 / 0.1);
  opacity: 1;
}
.spec {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(148 163 184 / 0.35);
}
.spec.is-active {
  border-color: rgb(192 38 211);
  background: rgb(192 38 211 / 0.08);
}
.spec.is-off {
  opacity: 0.55;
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
