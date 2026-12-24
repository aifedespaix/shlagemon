<script setup lang="ts">
import type { MonItem } from '~/composables/useMonItems'
import { MON_ITEM_GROUPS } from '~/composables/useMonItems'
import { useUseItemModalStore } from '~/stores/useItemModal'

/**
 * Objets du sac à utiliser sur un Shlagémon. Les potions partent au clic et la
 * modale reste ouverte pour enchaîner ; les effets durables se confirment.
 */
const store = useUseItemModalStore()
const filter = useInventoryFilterStore()
const inventory = useInventoryStore()
const evolutionItem = useEvolutionItemStore()
const chromatic = useChromaticPotionStore()
const elixir = useOdorElixirStore()
const slip = useSlipItemStore()
const usage = useItemUsageStore()
const { t } = useI18n()

const { all, list, hiddenCount } = useMonItems(() => store.currentMon, () => filter.bestOnly)
const bestToggle = useBestOnlyToggle(() => all.value.length - hiddenCount.value)
const groups = computed(() => MON_ITEM_GROUPS
  .map(id => ({
    id,
    entries: list.value.filter(e => e.group === id),
  }))
  .filter(g => g.entries.length))

/** Objet en attente de confirmation. */
const pending = ref<MonItem | null>(null)
const confirming = computed({
  get: () => !!pending.value,
  set: (value: boolean) => {
    if (!value)
      pending.value = null
  },
})
const monName = computed(() => store.currentMon
  ? t(store.currentMon.base.name)
  : '')

function actionKey(entry: MonItem) {
  if (entry.kind === 'evolution')
    return 'evolve'
  return entry.item.id.includes('potion')
    ? 'drink'
    : 'use'
}

async function use(entry: MonItem) {
  const mon = store.currentMon
  if (!mon || entry.blocked)
    return
  if (entry.kind === 'heal' || entry.kind === 'boost') {
    if (inventory.useItem(entry.item.id, mon))
      usage.markUsed(entry.item.id)
    return
  }
  if (entry.kind === 'evolution') {
    store.close()
    await evolutionItem.evolveWith(mon, entry.item)
    return
  }
  pending.value = entry
}

function confirm() {
  const mon = store.currentMon
  const entry = pending.value
  pending.value = null
  if (!mon || !entry)
    return
  if (entry.kind === 'chromatic')
    chromatic.useOn(mon, entry.item)
  else if (entry.kind === 'elixir')
    elixir.useOn(mon, entry.item)
  else
    slip.use(entry.item, mon)
  store.close()
}
</script>

<template>
  <UiModal v-model="store.isVisible" :title="t('components.shlagemon.UseItemModal.title', { name: monName })">
    <div class="min-h-0 flex flex-col gap-3">
      <UiToggleBar v-if="hiddenCount" :options="[bestToggle]" @toggle="filter.bestOnly = !filter.bestOnly" />
      <div class="tiny-scrollbar min-h-0 flex flex-col gap-3 overflow-y-auto overscroll-contain">
        <p v-if="!groups.length" class="text-center text-sm">
          {{ t('components.shlagemon.detail.UseItem.empty') }}
        </p>
        <section v-for="group in groups" :key="group.id" class="flex flex-col gap-1.5">
          <h3 class="text-xs text-gray-500 font-bold tracking-wide uppercase dark:text-gray-400">
            {{ t(`components.shlagemon.UseItemModal.group.${group.id}`) }}
          </h3>
          <div v-for="entry in group.entries" :key="entry.item.id" class="flex items-center gap-2 border border-gray-300 rounded-lg px-2 py-1.5 dark:border-gray-700">
            <ItemVisual :item="entry.item" :alt="t(entry.item.name)" class="h-8 w-8 shrink-0" />
            <div class="min-w-0 flex flex-1 flex-col leading-tight">
              <span class="text-sm font-semibold">{{ t(entry.item.name) }} <span class="text-xs text-gray-500 dark:text-gray-400">×<UiNum :value="entry.qty" /></span></span>
              <span class="line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{{ t(entry.item.description, entry.item.descriptionParams ?? {}) }}</span>
              <span v-if="entry.blocked" class="text-xs text-amber-700 dark:text-amber-400">{{ t(`components.shlagemon.UseItemModal.reason.${entry.blocked}`) }}</span>
              <span v-else-if="entry.note" class="text-xs text-brand-ink">{{ t(`components.shlagemon.UseItemModal.note.${entry.note.key}`, entry.note.params ?? {}) }}</span>
            </div>
            <UiButton size="sm" class="shrink-0" :disabled="!!entry.blocked" @click="use(entry)">
              {{ t(`components.shlagemon.UseItemModal.action.${actionKey(entry)}`) }}
            </UiButton>
          </div>
        </section>
      </div>
    </div>
  </UiModal>

  <UiModal v-model="confirming" size="sm" :title="pending ? t(pending.item.name) : ''">
    <div v-if="pending" class="flex flex-col gap-3 text-sm">
      <p class="text-center">
        {{ t(pending.item.details ?? pending.item.description, pending.item.detailsParams ?? {}) }}
      </p>
      <p class="text-center font-semibold">
        {{ t('components.shlagemon.UseItemModal.confirmText', { name: monName }) }}
      </p>
      <div class="flex gap-2">
        <UiButton variant="outline" tone="neutral" class="flex-1 justify-center" @click="pending = null">
          {{ t('components.shlagemon.UseItemModal.cancel') }}
        </UiButton>
        <UiButton class="flex-1 justify-center" @click="confirm">
          {{ t('components.shlagemon.UseItemModal.confirm') }}
        </UiButton>
      </div>
    </div>
  </UiModal>
</template>
