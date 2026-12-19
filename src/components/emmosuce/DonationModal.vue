<script setup lang="ts">
import type { DonationGroup, UselessReason } from '~/utils/emmosuce'
import { allItems } from '~/data/items'
import { donationGroup, donationPoints, isTradable } from '~/utils/emmosuce'

const emit = defineEmits<{ (e: 'donated', points: number): void }>()
/** Choisir soi-même ce qu'on donne : groupes inutile / surplus / utile, quantité par objet. */
const open = defineModel<boolean>({ required: true })
const inventory = useInventoryStore()
const { reasonOf } = useUselessItems()
const emmosuce = useEmmosuceStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()

interface Row { id: string, name: string, have: number, group: DonationGroup, suggested: number, points: number, reason: UselessReason | null }

const rows = computed<Row[]>(() => {
  const out: Row[] = []
  for (const { item, qty } of inventory.list) {
    if (!isTradable(item) || qty <= 0)
      continue
    const reason = reasonOf(item)
    const { group, donatable } = donationGroup(item, qty, reason)
    out.push({
      id: item.id,
      name: item.name,
      have: qty,
      group,
      suggested: donatable,
      points: donationPoints(item),
      reason,
    })
  }
  return out
})
const GROUPS: DonationGroup[] = ['useless', 'surplus', 'useful']
const picks = ref<Record<string, number>>({})

watch(open, (v) => {
  if (v)
    picks.value = {}
})

const quote = computed(() => emmosuce.quote(Object.entries(picks.value).map(([id, qty]) => ({ id, qty }))))
const total = computed(() => quote.value.points)
const count = computed(() => Object.values(picks.value).reduce((s, n) => s + n, 0))

function set(r: Row, n: number) {
  picks.value[r.id] = Math.max(0, Math.min(r.have, n))
}
function addUseless() {
  for (const r of rows.value) {
    if (r.group === 'useless')
      picks.value[r.id] = r.suggested
  }
}
function donate() {
  const gained = emmosuce.donate(Object.entries(picks.value).map(([id, qty]) => ({ id, qty })))
  open.value = false
  emit('donated', gained)
}
const itemOf = (id: string) => allItems.find(i => i.id === id)!
const wantedOf = (id: string) => emmosuce.wanted().find(w => w.itemId === id && !w.claimed)
function why(r: Row) {
  const w = wantedOf(r.id)
  if (w)
    return t('components.emmosuce.DonationModal.reason.wanted', { qty: w.qty, bonus: w.bonus })
  if (r.reason?.kind === 'evolution')
    return t('components.emmosuce.DonationModal.reason.evolution')
  if (r.reason?.kind === 'tier') {
    return t('components.emmosuce.DonationModal.reason.tier', {
      better: t(itemOf(r.reason.betterId).name),
    })
  }
  if (r.group === 'surplus')
    return t('components.emmosuce.DonationModal.reason.surplus', { n: r.have - r.suggested })
  return ''
}
</script>

<template>
  <UiModal v-model="open" :title="t('components.emmosuce.DonationModal.title')" size="md">
    <p v-if="!rows.length" class="text-sm">
      {{ t('components.emmosuce.DonationModal.empty') }}
    </p>
    <div v-else class="flex flex-col gap-3">
      <div class="flex flex-wrap gap-2">
        <UiButton size="sm" variant="tonal" @click="addUseless">
          {{ t('components.emmosuce.DonationModal.addUseless') }}
        </UiButton>
        <UiButton size="sm" variant="outline" :disabled="!count" @click="picks = {}">
          {{ t('components.emmosuce.DonationModal.clear') }}
        </UiButton>
      </div>
      <template v-for="g in GROUPS" :key="g">
        <section v-if="rows.some(r => r.group === g)">
          <h3 class="mb-1 text-sm font-bold">
            {{ t(`components.emmosuce.DonationModal.group.${g}`) }}
          </h3>
          <ul class="flex flex-col gap-1">
            <li
              v-for="r in rows.filter(x => x.group === g)"
              :key="r.id"
              class="min-h-14 flex items-center gap-2 border border-gray-200 rounded-xl px-2 py-1 dark:border-gray-700"
            >
              <EmmosuceItemIcon :item="itemOf(r.id)" />
              <span class="min-w-0 flex flex-1 flex-col">
                <span class="truncate text-sm font-semibold">{{ t(r.name) }}</span>
                <span class="text-xs text-gray-500">{{ t('components.emmosuce.DonationModal.have', { n: fmt(r.have), pts: fmt(r.points) }) }}</span>
                <span v-if="why(r)" class="text-xs text-gray-500">{{ why(r) }}</span>
              </span>
              <div class="flex items-center gap-1">
                <UiButton size="sm" variant="outline" :aria-label="t('components.emmosuce.DonationModal.less')" :disabled="!(picks[r.id] ?? 0)" @click="set(r, (picks[r.id] ?? 0) - 1)">
                  −
                </UiButton>
                <span class="min-w-8 text-center text-sm font-bold tabular-nums">{{ picks[r.id] ?? 0 }}</span>
                <UiButton size="sm" variant="outline" :aria-label="t('components.emmosuce.DonationModal.more')" :disabled="(picks[r.id] ?? 0) >= r.have" @click="set(r, (picks[r.id] ?? 0) + 1)">
                  +
                </UiButton>
                <UiButton size="sm" variant="tonal" @click="set(r, r.have)">
                  {{ t('components.emmosuce.DonationModal.all') }}
                </UiButton>
              </div>
            </li>
          </ul>
        </section>
      </template>
    </div>
    <template #footer>
      <div class="w-full flex items-center justify-between gap-2">
        <span class="text-sm">
          {{ t('components.emmosuce.DonationModal.total', { n: fmt(count), pts: fmt(total) }) }}
          <span v-if="quote.lost" class="block text-xs text-amber-700 dark:text-amber-300">{{ t('components.emmosuce.DonationModal.capped', { n: quote.lost }) }}</span>
        </span>
        <UiButton type="primary" :disabled="!count" @click="donate">
          {{ t('components.emmosuce.DonationModal.donate') }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
