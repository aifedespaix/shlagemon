<script setup lang="ts">
import type { ShlagemonType, TypeName } from '~/type'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { typeIcons } from '~/utils/typeIcons'

/**
 * Infos d'un type (faiblesses, résistances, efficacité), ouvertes en touchant
 * une pastille de type. Feuille ancrée en bas sur mobile (fermeture à portée
 * du pouce, glisser vers le bas), petite modale centrée sur PC. Échap et clic
 * en dehors ferment via le <dialog> natif.
 */
const store = useTypeInfoModalStore()
const typeChart = useTypeChartModalStore()
const { t } = useI18n()
const uid = useId()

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

// Glisser vers le bas sur l'en-tête pour fermer.
const dragY = ref(0)
const dragging = ref(false)
let startY = 0

function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse')
    return
  dragging.value = true
  startY = event.clientY
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (dragging.value)
    dragY.value = Math.max(0, event.clientY - startY)
}
function onPointerEnd() {
  if (!dragging.value)
    return
  dragging.value = false
  const close = dragY.value > 90
  dragY.value = 0
  if (close)
    store.close()
}
watch(() => store.isVisible, () => {
  dragY.value = 0
  dragging.value = false
})
</script>

<template>
  <UiModal
    v-model="store.isVisible"
    :aria-labelledby="`${uid}-title`"
    class="type-dialog"
    content-padding="none"
    no-close-button
  >
    <div
      v-if="type"
      class="flex flex-col"
      :class="dragging ? '' : 'transition-transform duration-200'"
      :style="{ transform: dragY ? `translateY(${dragY}px)` : undefined }"
    >
      <div
        class="touch-none select-none"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerEnd"
        @pointercancel="onPointerEnd"
      >
        <div class="flex justify-center pt-2 sm:hidden" :title="t('components.shlagemon.TypeInfoModal.handle')" aria-hidden="true">
          <span class="h-1 w-10 rounded-full bg-gray-300 dark:bg-white/20" />
        </div>
        <div class="flex items-center justify-between gap-3 px-4 pb-1 pt-2 sm:pt-4">
          <h2 :id="`${uid}-title`" class="flex items-center gap-3 text-lg font-bold">
            <span
              v-for="ty in types"
              :key="ty.id"
              class="h-9 w-9 flex items-center justify-center rounded-full text-xl text-white -mr-1"
              :style="{ background: ty.color }"
              aria-hidden="true"
            >
              <span :class="typeIcons[ty.id]" />
            </span>
            <span class="min-w-0 flex flex-col leading-tight">
              <span v-if="store.monName" class="truncate">{{ t(store.monName) }}</span>
              <span :class="store.monName ? 'text-sm font-normal text-gray-600 dark:text-gray-300' : ''">{{ types.map(ty => t(ty.name)).join(' · ') }}</span>
            </span>
          </h2>
          <button
            type="button"
            class="h-11 w-11 flex items-center justify-center rounded-xl text-xl outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-white/10 dark:focus-visible:ring-brand-300"
            :aria-label="t('components.shlagemon.TypeInfoModal.close')"
            @pointerdown.stop
            @click="store.close()"
          >
            <span class="i-carbon-close" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div class="tiny-scrollbar min-h-0 flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-2">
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

      <div class="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <button
          type="button"
          class="h-12 w-full rounded-xl bg-brand text-brand-on font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-500 hover:brightness-110 dark:focus-visible:ring-brand-300 dark:focus-visible:ring-offset-gray-900"
          @click="store.close()"
        >
          {{ t('components.shlagemon.TypeInfoModal.done') }}
        </button>
      </div>
    </div>
  </UiModal>
</template>

<style>
/* Mobile : feuille ancrée en bas. ≥ 640 px : petite modale centrée. */
.type-dialog {
  max-width: none !important;
  width: 100% !important;
  min-height: 0 !important;
  max-height: 92dvh !important;
  margin: auto 0 0 0 !important;
  animation: type-sheet-in 0.25s ease forwards !important;
}
.type-dialog.closing {
  animation: type-sheet-out 0.2s ease forwards !important;
}
.type-dialog .modal-content {
  height: auto !important;
  max-height: 92dvh;
  border-radius: 1.5rem 1.5rem 0 0 !important;
  box-shadow: none !important;
}
@media (min-width: 640px) {
  .type-dialog {
    max-width: 24rem !important;
    margin: auto !important;
    animation: type-fade-in 0.2s ease forwards !important;
  }
  .type-dialog.closing {
    animation: type-fade-out 0.2s ease forwards !important;
  }
  .type-dialog .modal-content {
    border-radius: 1.25rem !important;
  }
}
@keyframes type-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes type-fade-out {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
@keyframes type-sheet-in {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}
@keyframes type-sheet-out {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(100%);
  }
}
</style>
