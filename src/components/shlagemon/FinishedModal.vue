<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { FinishRules } from '~/utils/finishRules'
import { toast } from '~/modules/toast'

/**
 * Gestion des terminés : propositions de rangement selon les règles, règles
 * elles-mêmes, et liste des terminés avec remise en cours (un par un, selon la
 * recherche, ceux aux nouveaux objectifs, ou tous).
 */
const { t } = useI18n()
const finished = useDexFinishedStore()
const query = ref('')
const unchecked = ref(new Set<string>())
const confirmAll = ref(false)
const rulesOpen = useLocalStorage('finishedRulesOpen', true)

const picked = computed(() => finished.suggestions.filter(m => !unchecked.value.has(m.id)))
const list = computed(() => {
  const q = query.value.trim().toLowerCase()
  const all = [...finished.finished].sort((a, b) => b.lvl - a.lvl)
  return q
    ? all.filter(m => t(m.base.name).toLowerCase().includes(q))
    : all
})

const ruleRows = computed<{ key: keyof FinishRules, label: string }[]>(() => {
  const rows: { key: keyof FinishRules, label: string }[] = [
    {
      key: 'lineageComplete',
      label: t('components.shlagemon.FinishedModal.ruleLineage'),
    },
    {
      key: 'maxLevel',
      label: t('components.shlagemon.FinishedModal.ruleLevel', { n: finished.limits.maxLevel }),
    },
    {
      key: 'maxRarity',
      label: t('components.shlagemon.FinishedModal.ruleRarity', { n: finished.limits.maxRarity }),
    },
    {
      key: 'needShiny',
      label: t('components.shlagemon.FinishedModal.ruleShiny'),
    },
  ]
  if (finished.limits.anomaly) {
    rows.splice(3, 0, {
      key: 'anomalyLevel',
      label: t('components.shlagemon.FinishedModal.ruleLevel', { n: finished.limits.anomalyMaxLevel }),
    }, {
      key: 'anomalyRarity',
      label: t('components.shlagemon.FinishedModal.ruleRarity', { n: finished.limits.anomalyMaxRarity }),
    })
    rows.push({
      key: 'needUltra',
      label: t('components.shlagemon.FinishedModal.ruleUltra'),
    })
  }
  return rows
})

const activeCount = computed(() => ruleRows.value.filter(r => finished.rules[r.key]).length)

function toggleCheck(mon: DexShlagemon) {
  const next = new Set(unchecked.value)
  if (!next.delete(mon.id))
    next.add(mon.id)
  unchecked.value = next
}
function accept() {
  const n = picked.value.length
  finished.acceptSuggestions(picked.value)
  unchecked.value = new Set()
  toast.success(t('components.shlagemon.FinishedBanner.done', n), { category: 'shlagemon', level: 0, pop: true })
}
function reopenMons(mons: readonly DexShlagemon[]) {
  const n = mons.length
  finished.reopen(mons)
  confirmAll.value = false
  toast.success(t('components.shlagemon.FinishedBanner.reopened', n), { category: 'shlagemon', level: 0, pop: true })
}
</script>

<template>
  <UiModal v-model="finished.isVisible" size="md" :title="t('components.shlagemon.FinishedModal.title')">
    <div class="flex flex-col gap-4">
      <p class="text-sm opacity-80">
        {{ t('components.shlagemon.FinishedModal.intro') }}
      </p>

      <!-- Propositions -->
      <section class="flex flex-col gap-2">
        <h3 class="section">
          {{ t('components.shlagemon.FinishedModal.suggestions', finished.suggestions.length) }}
        </h3>
        <p v-if="!finished.suggestions.length" class="text-sm opacity-70">
          {{ t('components.shlagemon.FinishedModal.noSuggestion') }}
        </p>
        <template v-else>
          <ul class="tiny-scrollbar max-h-48 flex flex-col gap-1 overflow-auto">
            <li v-for="m in finished.suggestions" :key="m.id">
              <label class="row cursor-pointer">
                <input type="checkbox" class="h-4 w-4 accent-violet-600" :checked="!unchecked.has(m.id)" @change="toggleCheck(m)">
                <span class="h-8 w-8 flex shrink-0 items-center justify-center overflow-hidden"><ShlagemonImage :id="m.base.id" :alt="t(m.base.name)" :shiny="m.isShiny" :ultra="m.isUltra" class="max-h-8 max-w-8 object-contain" /></span>
                <span class="min-w-0 flex-1 truncate font-semibold">{{ t(m.base.name) }}</span>
                <span v-if="m.favorite" class="i-carbon:star-filled shrink-0 text-amber-500" role="img" :aria-label="t('components.shlagemon.FinishedFilter.fav')" />
                <span class="text-xs tabular-nums opacity-70">{{ t('components.shlagemon.FinishedModal.levelRarity', { lvl: m.lvl, rarity: m.rarity }) }}</span>
              </label>
            </li>
          </ul>
          <UiButton type="primary" :disabled="!picked.length" @click="accept">
            {{ t('components.shlagemon.FinishedModal.accept', picked.length) }}
          </UiButton>
        </template>
      </section>

      <!-- Règles -->
      <section class="flex flex-col gap-2">
        <button
          type="button"
          class="section flex items-center gap-2 text-left"
          :aria-expanded="rulesOpen"
          @click="rulesOpen = !rulesOpen"
        >
          <span class="flex-1">{{ t('components.shlagemon.FinishedModal.rules') }}</span>
          <span class="font-semibold tracking-normal normal-case opacity-80">{{ t('components.shlagemon.FinishedModal.rulesActive', { n: activeCount, total: ruleRows.length }) }}</span>
          <div class="i-carbon-chevron-down transition-transform" :class="rulesOpen ? 'rotate-180' : ''" />
        </button>
        <template v-if="rulesOpen">
          <p class="text-xs opacity-70">
            {{ t('components.shlagemon.FinishedModal.rulesHint') }}
          </p>
          <div class="grid grid-cols-2 gap-1.5">
            <label v-for="r in ruleRows" :key="r.key" class="row min-w-0 cursor-pointer">
              <input v-model="finished.rules[r.key]" type="checkbox" class="h-4 w-4 shrink-0 accent-violet-600">
              <span class="min-w-0 text-sm leading-tight">{{ r.label }}</span>
            </label>
          </div>
          <p class="text-xs opacity-70">
            {{ t('components.shlagemon.FinishedModal.favoritesHint', finished.favorites.length) }}
          </p>
        </template>
        <p v-if="finished.stale.length" class="text-xs text-amber-700 dark:text-amber-400">
          {{ t('components.shlagemon.FinishedBanner.stale', finished.stale.length) }}
        </p>
        <UiButton v-if="finished.stale.length" size="sm" variant="outline" @click="reopenMons(finished.stale)">
          {{ t('components.shlagemon.FinishedBanner.reopen') }}
        </UiButton>
      </section>

      <!-- Terminés -->
      <section class="flex flex-col gap-2">
        <h3 class="section">
          {{ t('components.shlagemon.FinishedModal.finished', finished.finished.length) }}
        </h3>
        <p v-if="!finished.finished.length" class="text-sm opacity-70">
          {{ t('components.shlagemon.FinishedModal.noneFinished') }}
        </p>
        <template v-else>
          <UiSearchInput v-model="query" is-compact :placeholder="t('components.shlagemon.FinishedModal.search')" />
          <ul class="tiny-scrollbar max-h-56 flex flex-col gap-1 overflow-auto">
            <li v-for="m in list" :key="m.id" class="row">
              <span class="h-8 w-8 flex shrink-0 items-center justify-center overflow-hidden"><ShlagemonImage :id="m.base.id" :alt="t(m.base.name)" :shiny="m.isShiny" :ultra="m.isUltra" class="max-h-8 max-w-8 object-contain" /></span>
              <span class="min-w-0 flex-1 truncate font-semibold">{{ t(m.base.name) }}</span>
              <span v-if="m.favorite" class="i-carbon:star-filled shrink-0 text-amber-500" role="img" :aria-label="t('components.shlagemon.FinishedFilter.fav')" />
              <span class="text-xs tabular-nums opacity-70">{{ t('components.shlagemon.FinishedModal.levelRarity', { lvl: m.lvl, rarity: m.rarity }) }}</span>
              <UiButton size="sm" variant="outline" @click="reopenMons([m])">
                {{ t('components.shlagemon.FinishedModal.reopen') }}
              </UiButton>
            </li>
            <li v-if="!list.length" class="py-2 text-center text-sm opacity-70">
              {{ t('components.shlagemon.FinishedModal.noMatch') }}
            </li>
          </ul>
          <div v-if="!confirmAll" class="flex flex-wrap gap-2">
            <UiButton v-if="query.trim() && list.length" size="sm" variant="outline" @click="reopenMons(list)">
              {{ t('components.shlagemon.FinishedModal.reopenResults', list.length) }}
            </UiButton>
            <UiButton size="sm" variant="outline" tone="danger" @click="confirmAll = true">
              {{ t('components.shlagemon.FinishedModal.reopenAll', finished.finished.length) }}
            </UiButton>
          </div>
          <div v-else class="flex flex-wrap items-center gap-2 border border-red-500/60 rounded-lg p-2 text-sm">
            <span class="min-w-0 flex-1">{{ t('components.shlagemon.FinishedModal.confirmAll', finished.finished.length) }}</span>
            <UiButton size="sm" tone="danger" @click="reopenMons(finished.finished)">
              {{ t('components.shlagemon.FinishedModal.confirm') }}
            </UiButton>
            <UiButton size="sm" variant="ghost" @click="confirmAll = false">
              {{ t('components.shlagemon.FinishedModal.cancel') }}
            </UiButton>
          </div>
        </template>
      </section>
    </div>
  </UiModal>
</template>

<style scoped>
.section {
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.8;
}
.row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem;
  border: 1px solid rgb(148 163 184 / 0.4);
  border-radius: 0.5rem;
}
</style>
