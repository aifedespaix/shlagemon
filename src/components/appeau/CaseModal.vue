<script setup lang="ts">
import { appeaux, APPEAUX_BEFORE_ANOMALY, maxCharges, SPACE_APPEAU, WINS_PER_CHARGE } from '~/data/appeaux'

/**
 * L'étui à appeaux, en route : activer ou ranger ses sifflets et voir ce qu'il
 * leur reste. La Palombière sert aux épreuves et au récapitulatif.
 */
const modal = useAppeauModalStore()
const appeau = useAppeauStore()
const panel = useMainPanelStore()
const zone = useZoneStore()
const { t } = useI18n()

const k = 'components.appeau.CaseModal'

const level = computed(() => Math.min(appeau.grandLevel, appeau.levelCap))

const whistles = computed(() => Array.from({ length: SPACE_APPEAU + 1 }, (_, index) => index)
  .filter(i => i < appeau.tier || (i === SPACE_APPEAU && appeau.hasGrand))
  .map((index) => {
    const a = appeaux[index]
    const charges = appeau.charges[index]
    const active = appeau.active === index
    const place = appeau.lineup.indexOf(index) + 1
    return {
      index,
      active,
      place,
      charges,
      max: maxCharges(index),
      color: a?.color ?? '#f59e0b',
      usable: appeau.canUse(index),
      name: a
        ? t(`data.appeaux.${a.id}.name`)
        : t(`${k}.grand`),
      levels: a
        ? t(`${k}.levels`, { min: a.min, max: a.max })
        : t(`${k}.exact`, { n: level.value }),
      short: a
        ? t(`${k}.short`, { min: a.min, max: a.max })
        : '',
    }
  }))

/** Dès le sixième sifflet (niveaux 101 et plus), la liste passe en deux colonnes. */
const twoColumns = computed(() => whistles.value.length > APPEAUX_BEFORE_ANOMALY)
const bands = computed(() => whistles.value.filter(w => w.index !== SPACE_APPEAU))
const space = computed(() => whistles.value.find(w => w.index === SPACE_APPEAU))

/** La file dans l'ordre joué, et les combats qu'elle couvre encore. */
const lineup = computed(() => appeau.lineup.flatMap(i => whistles.value.filter(w => w.index === i)))
const fights = computed(() => lineup.value.reduce((sum, w) => sum + w.charges, 0))

function stateLabel(w: (typeof whistles.value)[number]): string {
  if (w.place) {
    return t(w.active
      ? `${k}.putAway`
      : `${k}.remove`)
  }
  if (!w.charges)
    return t(`${k}.empty`)
  return t(appeau.active === null
    ? `${k}.activate`
    : `${k}.enqueue`)
}

/** Ce qu'il manque avant la prochaine charge (rien ne recharge tant qu'un appeau sonne). */
const recharge = computed(() => {
  if (whistles.value.every(w => w.charges >= w.max))
    return t(`${k}.full`)
  if (appeau.range)
    return t(`${k}.paused`)
  const n = WINS_PER_CHARGE - appeau.winsSinceCharge
  return t(`${k}.next`, { n }, n)
})

function goHide() {
  modal.close()
  if (zone.currentId === 'village-boule')
    panel.showPalombiere()
  else
    useQuests().go({ kind: 'poi', poi: 'palombiere' })
}
</script>

<template>
  <UiModal v-model="modal.isVisible" :title="t(`${k}.title`)" :size="twoColumns ? 'md' : 'sm'">
    <div class="flex flex-col gap-2">
      <p v-if="!whistles.length" class="m-0 text-sm">
        {{ t(`${k}.none`) }}
      </p>
      <template v-else>
        <div v-if="lineup.length" class="flex items-center gap-2 text-xs" data-test="appeau-queue">
          <ol class="m-0 min-w-0 flex flex-1 list-none items-center gap-1 overflow-x-auto p-0" :aria-label="t(`${k}.queue`)">
            <li v-for="(w, i) in lineup" :key="w.index" class="flex flex-none items-center gap-1">
              <span v-if="i" class="op-50" aria-hidden="true">›</span>
              <span class="whitespace-nowrap border-2 rounded px-1.5 font-bold" :class="i ? '' : 'bg-gray-500/15'" :style="{ borderColor: w.color }">{{ w.short }}</span>
            </li>
          </ol>
          <span class="flex-none op-70">{{ t(`${k}.fights`, { n: fights }, fights) }}</span>
        </div>
        <p v-else class="m-0 text-xs op-70" data-test="appeau-recharge">
          {{ recharge }}
        </p>
        <!--
          Toucher une tuile met le sifflet à la suite de la file, ou l'en sort.
          Dès le 101 : deux colonnes, niveaux 1 à 100 à gauche, 101 à 200 à droite.
        -->
        <ul class="grid m-0 list-none gap-1.5 p-0" :class="twoColumns ? 'grid-flow-col grid-cols-2 grid-rows-5' : 'grid-cols-1'" data-test="appeau-case-grid">
          <li v-for="w in bands" :key="w.index" class="flex">
            <button
              type="button"
              class="tile relative w-full flex flex-col cursor-pointer justify-center gap-1 border-2 rounded-xl bg-gray-500/10 px-2 py-1.5 text-left leading-tight active:scale-97 disabled:cursor-default disabled:bg-transparent"
              :class="w.place ? '' : 'border-gray-500/30'"
              :style="w.place ? { borderColor: w.color, background: w.active ? `${w.color}26` : undefined } : undefined"
              :disabled="!w.place && !w.usable"
              :aria-pressed="w.place > 0"
              :aria-label="`${w.name}, ${w.levels}, ${t(`${k}.charges`, { n: w.charges, max: w.max })}. ${w.place ? `n° ${w.place}. ` : ''}${stateLabel(w)}`"
              :data-test="`appeau-case-toggle-${w.index}`"
              @click="appeau.toggle(w.index)"
            >
              <span v-if="w.place && lineup.length > 1" class="absolute h-5 min-w-5 flex items-center justify-center rounded-full text-xs text-white font-bold -right-1 -top-1" :style="{ background: w.color }" :data-test="`appeau-place-${w.index}`">{{ w.place }}</span>
              <span class="flex items-center gap-1.5">
                <AppeauIcon :index="w.index" class="tile-icon h-8 w-8 flex-none" :class="w.usable ? '' : 'op-45'" />
                <span class="min-w-0 flex flex-1 flex-col">
                  <b class="whitespace-nowrap text-sm">{{ w.short }}</b>
                  <span class="tile-name text-xs op-70">{{ w.name }}</span>
                </span>
              </span>
              <span class="flex items-center gap-1.5 text-xs">
                <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-500/25" aria-hidden="true">
                  <span class="block h-full" :style="{ width: `${w.charges / w.max * 100}%`, background: w.color }" />
                </span>
                <b v-if="w.active" class="whitespace-nowrap tabular-nums">{{ lineup.length > 1 ? `${t(`${k}.now`)} ${w.charges}/${w.max}` : `${t(`${k}.putAway`)} ✕` }}</b>
                <span v-else-if="!w.charges" class="op-70">{{ t(`${k}.empty`) }}</span>
                <span v-else-if="!w.usable" class="op-70">{{ t(`${k}.shut`) }}</span>
                <span v-else class="tabular-nums op-70">{{ w.charges }}/{{ w.max }}</span>
              </span>
            </button>
          </li>
        </ul>

        <!-- L'ultime : en bas, les deux colonnes y descendent. -->
        <div v-if="space" class="flex flex-col">
          <div class="mx-1/4 h-3 border-b-2 border-l-2 border-r-2 border-amber-500 rounded-b-lg -mt-2" aria-hidden="true" />
          <div class="mx-auto h-2 w-0.5 bg-amber-500" aria-hidden="true" />
          <div class="space-card flex flex-col gap-2 border-2 border-amber-500 rounded-xl p-2" :class="space.active ? 'bg-amber-500/25' : 'bg-amber-500/10'">
            <div class="flex items-center gap-2">
              <AppeauIcon :index="space.index" class="space-icon h-12 w-12 flex-none" :class="space.usable ? '' : 'op-45'" />
              <div class="min-w-0 flex flex-1 flex-col gap-1 leading-tight">
                <b class="text-sm">{{ space.name }}<template v-if="space.place && lineup.length > 1"> · n° {{ space.place }}</template></b>
                <span class="text-xs op-70">{{ space.levels }} · {{ space.charges }}/{{ space.max }}</span>
                <span class="h-1.5 overflow-hidden rounded-full bg-gray-500/25" aria-hidden="true">
                  <span class="block h-full bg-amber-500" :style="{ width: `${space.charges / space.max * 100}%` }" />
                </span>
              </div>
              <UiButton
                :variant="space.place ? 'outline' : 'plain'"
                :tone="space.place ? 'neutral' : 'brand'"
                size="sm"
                class="min-h-10 w-24 flex-none"
                native-type="button"
                :disabled="!space.place && !space.usable"
                :aria-pressed="space.place > 0"
                :data-test="`appeau-case-toggle-${space.index}`"
                @click="appeau.toggle(space.index)"
              >
                {{ stateLabel(space) }}
              </UiButton>
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              <UiButton v-for="d in [-10, -1, 1, 10]" :key="d" variant="tonal" tone="neutral" size="sm" class="min-h-10" native-type="button" @click="appeau.setGrandLevel(level + d)">
                {{ d > 0 ? `+${d}` : d }}
              </UiButton>
            </div>
          </div>
        </div>
      </template>
    </div>
    <template #footer>
      <div class="w-full flex gap-2">
        <UiButton v-if="lineup.length" variant="outline" tone="neutral" class="flex-1" native-type="button" data-test="appeau-clear" @click="appeau.use(null)">
          {{ t(`${k}.clear`) }}
        </UiButton>
        <UiButton v-else-if="appeau.chainable.length > 1" variant="tonal" class="flex-1" native-type="button" data-test="appeau-chain" @click="appeau.chainAll()">
          {{ t(`${k}.chain`) }}
        </UiButton>
        <UiButton variant="ghost" tone="neutral" class="flex-1" native-type="button" @click="goHide">
          {{ t(lineup.length || appeau.chainable.length > 1 ? `${k}.hide` : `${k}.go`) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>

<style scoped>
/* Petits écrans : la tuile perd son nom pour que tout tienne sans défiler. */
@media (max-height: 700px) {
  .tile {
    gap: 0.125rem;
    padding-block: 0.25rem;
  }
  .tile-icon {
    height: 1.5rem;
    width: 1.5rem;
  }
  .tile-name {
    display: none;
  }
  .space-card {
    gap: 0.25rem;
    padding-block: 0.25rem;
  }
  .space-icon {
    height: 2rem;
    width: 2rem;
  }
}
</style>
