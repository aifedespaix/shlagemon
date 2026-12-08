<script setup lang="ts">
import type { ShlagemonType, TypeName } from '~/type'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { typeIcons } from '~/utils/typeIcons'

/**
 * Infos d'un type (faiblesses, résistances, efficacité), ouvertes en touchant
 * une pastille de type. Gabarit UiModal (feuille en bas sur mobile, centrée sur PC).
 */
const store = useTypeInfoModalStore()
const typeChart = useTypeChartModalStore()
const { t } = useI18n()

const types = computed<ShlagemonType[]>(() => store.typeIds.map(id => shlagemonTypes[id]).filter(Boolean))
const type = computed<ShlagemonType | null>(() => types.value[0] ?? null)
const isMon = computed(() => !!store.monName)

/** Faiblesses, résistances et forces cumulées de tous les types affichés. */
const sections = computed(() => {
  if (!types.value.length)
    return []
  const ids = types.value.map(x => x.id)
  const uniq = (list: TypeName[]) => [
    ...new Set<TypeName>(list),
  ]
  const resistance = uniq(types.value.flatMap(x => x.resistance))
  const strong = uniq((Object.values(shlagemonTypes) as ShlagemonType[])
    .filter(other => other.weakness.some(w => ids.includes(w)))
    .map(other => other.id))
  // Une faiblesse d'un type annulée par la résistance de l'autre n'en est plus une.
  const weakness = uniq(types.value.flatMap(x => x.weakness)).filter(w => types.value.length === 1 || !resistance.includes(w))
  return [
    { key: 'weakTo', icon: 'i-carbon-arrow-down', ids: weakness },
    { key: 'resists', icon: 'i-carbon-security', ids: resistance },
    {
      key: isMon.value ? 'hitsHard' : 'strongAgainst',
      icon: 'i-carbon-arrow-up',
      ids: strong,
    },
  ]
})

function openChart() {
  const id = store.typeId
  store.close()
  if (id)
    typeChart.open(id)
}
</script>

<template>
  <UiModal v-model="store.isVisible" size="sm" content-padding="none">
    <template #title>
      <template v-if="type">
        <span
          v-for="ty in types"
          :key="ty.id"
          class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full text-xl text-white -mr-1"
          :style="{ background: ty.color }"
          aria-hidden="true"
        >
          <span :class="typeIcons[ty.id]" />
        </span>
        <span class="min-w-0 flex flex-col leading-tight">
          <span v-if="store.monName" class="truncate">{{ t(store.monName) }}</span>
          <span :class="store.monName ? 'text-sm font-normal text-gray-600 dark:text-gray-300' : ''">{{ types.map(ty => t(ty.name)).join(' · ') }}</span>
        </span>
      </template>
    </template>
    <div v-if="type" class="flex flex-col gap-3 px-4 py-2">
      <section v-for="section in sections" :key="section.key">
        <h3 class="mb-1.5 flex items-center gap-1.5 text-sm text-gray-600 font-semibold dark:text-gray-300">
          <span :class="section.icon" aria-hidden="true" />
          {{ t(`components.shlagemon.TypeInfoModal.${section.key}`) }}
        </h3>
        <ul v-if="section.ids.length" class="flex flex-wrap gap-1.5">
          <li
            v-for="id in section.ids"
            :key="id"
            class="flex items-center gap-1.5 rounded-full bg-gray-100 py-1 pl-1.5 pr-3 text-sm dark:bg-white/10"
          >
            <span class="h-5 w-5 flex items-center justify-center rounded-full text-xs text-white" :style="{ background: shlagemonTypes[id].color }" aria-hidden="true">
              <span :class="typeIcons[id]" />
            </span>
            {{ t(shlagemonTypes[id].name) }}
          </li>
        </ul>
        <p v-else class="text-sm text-gray-500 italic dark:text-gray-400">
          {{ t('components.shlagemon.TypeInfoModal.none') }}
        </p>
      </section>
      <button
        type="button"
        class="self-start rounded-lg py-1 text-sm text-brand-ink underline outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        @click="openChart"
      >
        {{ t('components.shlagemon.TypeInfoModal.chart') }}
      </button>
    </div>
    <template #footer>
      <UiButton variant="plain" tone="brand" size="lg" block native-type="button" @click="store.close()">
        {{ t('components.shlagemon.TypeInfoModal.done') }}
      </UiButton>
    </template>
  </UiModal>
</template>
