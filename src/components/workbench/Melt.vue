<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { Item } from '~/type/item'
import { allItems } from '~/data/items'
import { THROW_BATCH } from '~/data/items/throwables'
import { craftablePotions, FUSION_SIZE, fusionOf, throwableFrom, UPGRADE_COST, upgrades } from '~/data/workbench'
import { itemEffect } from '~/utils/itemEffect'

const emit = defineEmits<{
  (e: 'done', outcome: CraftOutcome): void
  (e: 'mixing', value: boolean): void
}>()

const { t } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()
const game = useGameStore()

/** Plus court qu'une énigme : on fond souvent plusieurs fois de suite. */
const work = useCraftWork(900)
function craft(action: () => CraftOutcome) {
  if (work.working.value)
    return
  emit('mixing', true)
  work.start(() => {
    emit('mixing', false)
    emit('done', action())
  })
}

const byId = Object.fromEntries((allItems as readonly Item[]).map(i => [i.id, i]))

/** Les potions en stock qui ont un palier au-dessus, toujours dans le même ordre. */
const potions = computed(() => craftablePotions
  .flatMap((id) => {
    const fusion = fusionOf(id)
    const stock = inventory.items[id] ?? 0
    return fusion && stock
      ? [
          {
            ...fusion,
            stock,
            times: workbench.fusable(id),
          },
        ]
      : []
  }))

/** Les potions hyper en stock : trois font des objets à lancer. */
const forges = computed(() => craftablePotions
  .flatMap((from) => {
    const to = throwableFrom(from)
    const stock = inventory.items[from] ?? 0
    return to && stock
      ? [
          {
            from,
            to,
            stock,
            times: Math.floor(stock / FUSION_SIZE),
          },
        ]
      : []
  }))

/** Ce qu'on a déjà du résultat : sans lui, un gain ne se voit pas. */
const have = (id: string) => inventory.items[id as keyof typeof inventory.items] ?? 0

/** Les anneaux possédés (au sac ou portés) qu'on peut encore monter. */
const rings = computed(() => upgrades
  .filter(u => workbench.owns(u.from) && !workbench.owns(u.to))
  .map(u => ({
    ...u,
    stock: inventory.items[u.potion] ?? 0,
    worn: !inventory.items[u.from],
  })))
</script>

<template>
  <div class="flex flex-col gap-3">
    <section v-if="potions.length" class="flex flex-col gap-1">
      <h3 class="font-bold">
        {{ t('components.workbench.Melt.potions') }}
      </h3>
      <ul class="flex flex-col gap-1">
        <li v-for="row in potions" :key="row.from" class="flex items-center gap-2 border border-gray-300 rounded-lg p-2 dark:border-gray-700">
          <span :class="[byId[row.to].icon, byId[row.to].iconClass]" class="shrink-0 text-3xl" aria-hidden="true" />
          <span class="min-w-0 flex flex-1 flex-col">
            <b class="text-xs leading-tight">{{ t(byId[row.to].name) }}</b>
            <span class="text-xs font-bold tabular-nums" :data-have="row.to">{{ t('components.workbench.Melt.have', { n: have(row.to) }) }}</span>
            <span class="flex flex-wrap items-center gap-x-2 text-xs text-gray-600 dark:text-gray-400">
              <span class="flex items-center gap-1 tabular-nums" :class="row.stock < FUSION_SIZE ? 'text-amber-700 dark:text-amber-400' : ''">
                <span v-tooltip="t(byId[row.from].name)" :class="[byId[row.from].icon, byId[row.from].iconClass]" :aria-label="t(byId[row.from].name)" />
                {{ t('components.workbench.Melt.cost', { need: FUSION_SIZE, n: row.stock }) }}
              </span>
              <UiCurrencyAmount :amount="row.fee" currency="shlagidolar" />
              <span v-if="row.stock >= FUSION_SIZE && game.shlagidolar < row.fee" class="text-amber-700 dark:text-amber-400">{{ t('components.workbench.Melt.tooPoor') }}</span>
            </span>
          </span>
          <UiButton
            v-if="row.times > 1"
            :disabled="work.working.value"
            size="sm"
            variant="outline"
            :aria-label="t('components.workbench.Melt.all', { qty: row.times, item: t(byId[row.to].name) })"
            @click="craft(() => workbench.fuse(row.from, row.times))"
          >
            ×{{ row.times }}
          </UiButton>
          <UiButton size="sm" variant="tonal" :disabled="!row.times || work.working.value" @click="craft(() => workbench.fuse(row.from, 1))">
            {{ t('components.workbench.Melt.melt') }}
          </UiButton>
        </li>
      </ul>
    </section>

    <section v-if="forges.length" class="flex flex-col gap-1">
      <h3 class="font-bold">
        {{ t('components.workbench.Melt.throwables', { n: THROW_BATCH }) }}
      </h3>
      <ul class="flex flex-col gap-1">
        <li v-for="row in forges" :key="row.from" class="flex items-center gap-2 border border-gray-300 rounded-lg p-2 dark:border-gray-700">
          <span :class="byId[row.to].icon" class="shrink-0 text-3xl" aria-hidden="true" />
          <span class="min-w-0 flex flex-1 flex-col">
            <b class="text-xs leading-tight">{{ t(byId[row.to].name) }}</b>
            <span class="text-xs font-bold tabular-nums" :data-have="row.to">{{ t('components.workbench.Melt.have', { n: have(row.to) }) }}</span>
            <span class="text-xs text-gray-600 dark:text-gray-400">{{ t(byId[row.to].description) }}</span>
            <span class="flex items-center gap-1 text-xs tabular-nums" :class="row.times ? '' : 'text-amber-700 dark:text-amber-400'">
              <span v-tooltip="t(byId[row.from].name)" :class="[byId[row.from].icon, byId[row.from].iconClass]" :aria-label="t(byId[row.from].name)" />
              {{ t('components.workbench.Melt.cost', { need: FUSION_SIZE, n: row.stock }) }}
            </span>
          </span>
          <UiButton size="sm" variant="tonal" :disabled="!row.times || work.working.value" :data-forge="row.from" @click="craft(() => workbench.forge(row.from))">
            {{ t('components.workbench.Melt.upgrade') }}
          </UiButton>
        </li>
      </ul>
    </section>

    <section v-if="rings.length" class="flex flex-col gap-1">
      <h3 class="font-bold">
        {{ t('components.workbench.Melt.rings') }}
      </h3>
      <ul class="flex flex-col gap-1">
        <li v-for="row in rings" :key="row.from" class="flex items-center gap-2 border border-gray-300 rounded-lg p-2 dark:border-gray-700">
          <span :class="[byId[row.to].icon, byId[row.to].iconClass]" class="shrink-0 text-3xl" aria-hidden="true" />
          <span class="min-w-0 flex flex-1 flex-col">
            <b class="text-xs leading-tight">{{ t(byId[row.to].name) }}</b>
            <span class="text-xs font-bold">{{ itemEffect(byId[row.to], t) }}</span>
            <span class="flex flex-wrap items-center gap-x-2 text-xs text-gray-600 dark:text-gray-400">
              <span class="flex items-center gap-1 tabular-nums" :class="row.stock < UPGRADE_COST ? 'text-amber-700 dark:text-amber-400' : ''">
                <span v-tooltip="t(byId[row.potion].name)" :class="[byId[row.potion].icon, byId[row.potion].iconClass]" :aria-label="t(byId[row.potion].name)" />
                {{ row.stock }} / {{ UPGRADE_COST }}
              </span>
              <span>+ {{ t(byId[row.from].name) }}</span>
              <span v-if="row.worn" class="text-amber-700 dark:text-amber-400">{{ t('components.workbench.Melt.worn') }}</span>
            </span>
          </span>
          <UiButton size="sm" variant="tonal" :disabled="row.worn || row.stock < UPGRADE_COST || work.working.value" @click="craft(() => workbench.upgrade(row))">
            {{ t('components.workbench.Melt.upgrade') }}
          </UiButton>
        </li>
      </ul>
    </section>

    <div v-if="!potions.length && !forges.length && !rings.length" class="flex flex-col items-center gap-2 py-6">
      <p class="text-center text-gray-500 dark:text-gray-400">
        {{ t('components.workbench.Melt.empty', { n: FUSION_SIZE }) }}
      </p>
      <WorkbenchBuyButton />
    </div>
  </div>
</template>
