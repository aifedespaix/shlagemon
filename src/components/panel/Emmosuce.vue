<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { ShelfSlot, UselessReason } from '~/utils/emmosuce'
import { labbeBiere } from '~/data/characters/labbe-biere'
import { allItems } from '~/data/items'
import {
  EMM_DISCOUNTS,
  EMM_SLOTS,
  EMM_THRESHOLDS,
  isTradable,
  secondsToRestock,
  secondsToWantedChange,
} from '~/utils/emmosuce'

/**
 * Émmosüce, la ressourcerie de l'abbé Bière. On donne l'inutile, la cagnotte
 * monte, l'étal de l'heure s'ouvre et les remises grandissent.
 */
const panel = useMainPanelStore()
const emmosuce = useEmmosuceStore()
const inventory = useInventoryStore()
const { reasonOf } = useUselessItems()
const { t } = useI18n()

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})
onBeforeUnmount(() => {
  if (timer)
    clearInterval(timer)
})

const quip = ref('')
const QUIPS = {
  welcome: 3,
  donate: 3,
  buy: 3,
  nothing: 1,
} as const
type QuipKind = keyof typeof QUIPS
function say(kind: QuipKind, params: Record<string, string | number> = {}) {
  const n = 1 + Math.floor(Math.random() * QUIPS[kind])
  quip.value = t(`components.panel.Emmosuce.quips.${kind}.${n}`, params)
}
say('welcome')

const level = computed(() => emmosuce.level)
const shelf = computed<ShelfSlot[]>(() => {
  void now.value
  return emmosuce.shelf(now.value)
})
const nextAt = computed(() => EMM_THRESHOLDS[level.value + 1])
const progress = computed(() => {
  if (nextAt.value === undefined)
    return 100
  const lo = EMM_THRESHOLDS[level.value]
  return Math.min(100, Math.round(100 * (emmosuce.points - lo) / (nextAt.value - lo)))
})
const countdown = computed(() => {
  const s = secondsToRestock(now.value)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
})

const itemOf = (id: string) => allItems.find(i => i.id === id)

/** Ce que « Tout donner l'inutile » prend : seulement l'inutile certain, jamais les surplus. */
const quickList = computed(() => {
  const list: { id: string, qty: number, name: string, reason: UselessReason, points: number }[] = []
  for (const { item, qty } of inventory.list) {
    if (!isTradable(item) || qty <= 0)
      continue
    const reason = reasonOf(item)
    if (!reason)
      continue
    list.push({
      id: item.id,
      qty,
      name: item.name,
      reason,
      points: emmosuce.quote([
        { id: item.id, qty },
      ], now.value).points,
    })
  }
  const q = emmosuce.quote(list, now.value)
  return {
    list,
    points: q.points,
    lost: q.lost,
    count: list.reduce((s, e) => s + e.qty, 0),
  }
})

const recap = ref(false)
function reasonText(r: UselessReason) {
  return r.kind === 'evolution'
    ? t('components.panel.Emmosuce.reason.evolution')
    : t('components.panel.Emmosuce.reason.tier', {
        better: t(itemOf(r.betterId)?.name ?? r.betterId),
      })
}
const wanted = computed(() => emmosuce.wanted(now.value))
const wantedLeft = computed(() => {
  const s = secondsToWantedChange(now.value)
  return `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`
})
const haveOf = (id: string) => inventory.items[id as keyof typeof inventory.items] ?? 0
function giveWanted(w: { itemId: string, qty: number }) {
  const gained = emmosuce.donate([
    { id: w.itemId, qty: w.qty },
  ], now.value)
  say('donate', { pts: gained })
}

function giveUseless() {
  if (!quickList.value.count) {
    say('nothing')
    return
  }
  const gained = emmosuce.donate(quickList.value.list.map(e => ({ id: e.id, qty: e.qty })))
  recap.value = false
  say('donate', { pts: gained })
}
const modal = ref(false)
function onDonated(pts: number) {
  if (pts > 0)
    say('donate', { pts })
}

function canAfford(slot: ShelfSlot, qty: number) {
  const item = itemOf(slot.itemId)
  const cost = slot.price * qty
  const game = useGameStore()
  if (item?.currency === 'shlagidiamond')
    return game.shlagidiamond >= cost
  if (item?.currency === 'shlagpur')
    return game.shlagpur >= cost
  return game.shlagidolar >= cost
}
function buy(slot: ShelfSlot, qty: number) {
  if (emmosuce.buy(slot, qty, now.value))
    say('buy')
}

function createIntro(next: () => void): DialogNode[] {
  const first = !emmosuce.introSeen
  return [
    {
      id: 'intro',
      text: t(first ? 'components.panel.Emmosuce.intro.first' : 'components.panel.Emmosuce.intro.again'),
      responses: [
        {
          label: t('components.panel.Emmosuce.intro.cta'),
          type: 'primary',
          action: () => {
            emmosuce.markIntroSeen()
            next()
          },
        },
      ],
    },
  ]
}
function createOutro(_: string | undefined, exit: () => void): DialogNode[] {
  return [
    {
      id: 'outro',
      text: t('components.panel.Emmosuce.outro'),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'valid',
          action: exit,
        },
      ],
    },
  ]
}

const RARITY_CLS = [
  'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100',
  'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100',
  'bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-100',
  'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
]
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Emmosuce.title')"
    :exit-text="t('components.panel.Emmosuce.exit')"
    :character="labbeBiere"
    :create-intro="createIntro"
    :create-outro="createOutro"
    @exit="panel.showVillage()"
  >
    <template #default>
      <div class="min-h-0 w-full flex flex-1 flex-col gap-3 overflow-y-auto p-1 [&>*]:shrink-0" md="p-2">
        <!-- Enseigne et abbé -->
        <div class="overflow-hidden border-2 border-amber-600 rounded-2xl bg-amber-50 dark:bg-amber-950/30">
          <svg viewBox="0 0 600 70" class="block h-14 w-full" role="img" :aria-label="t('components.panel.Emmosuce.signAria')" preserveAspectRatio="xMidYMid meet">
            <rect width="600" height="70" fill="#3a2a1a" />
            <rect y="58" width="600" height="12" fill="#6b7280" />
            <g fill="#9ca3af">
              <rect v-for="i in 12" :key="i" :x="i * 50 - 40" y="58" width="2" height="12" />
            </g>
            <rect x="110" y="8" width="380" height="42" rx="4" fill="#f4e4b8" stroke="#7f1d1d" stroke-width="3" />
            <text x="300" y="38" text-anchor="middle" fill="#7f1d1d" style="font-size: 26px; font-weight: 800; letter-spacing: 3px">ÉMMOSÜCE</text>
          </svg>
          <div class="flex items-start gap-2 p-2">
            <div class="h-16 w-16 shrink-0 overflow-hidden border-2 border-amber-600 rounded-full bg-white">
              <CharacterImage :id="labbeBiere.id" :alt="labbeBiere.name" class="object-cover object-top" />
            </div>
            <p class="flex-1 rounded-2xl rounded-tl-none bg-white px-3 py-2 text-sm dark:bg-gray-800" role="status" aria-live="polite">
              <span class="sr-only">{{ labbeBiere.name }} :</span>
              {{ quip }}
            </p>
          </div>
        </div>

        <div class="grid gap-3" md="grid-cols-2">
          <!-- Bac à dons -->
          <section class="flex flex-col gap-2 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
            <h3 class="font-bold">
              {{ t('components.panel.Emmosuce.donate.title') }}
            </h3>
            <p class="text-xs text-gray-600 dark:text-gray-300">
              {{ quickList.count
                ? t('components.panel.Emmosuce.donate.ready', { n: quickList.count, pts: quickList.points })
                : t('components.panel.Emmosuce.donate.none') }}
            </p>
            <p class="text-[11px] text-gray-500 dark:text-gray-400">
              {{ t('components.panel.Emmosuce.donate.hint') }}
            </p>
            <UiButton type="primary" :disabled="!quickList.count" @click="recap = true">
              {{ t('components.panel.Emmosuce.donate.useless') }}
            </UiButton>
            <UiButton variant="outline" @click="modal = true">
              {{ t('components.panel.Emmosuce.donate.choose') }}
            </UiButton>
          </section>

          <!-- Objets recherchés -->
          <section class="flex flex-col gap-2 border border-amber-300 rounded-2xl bg-amber-50 p-3 dark:border-amber-700 dark:bg-gray-800" md="col-span-2">
            <h3 class="flex items-center justify-between font-bold">
              {{ t('components.panel.Emmosuce.wanted.title') }}
              <span class="text-xs text-gray-600 font-normal dark:text-gray-300">{{ t('components.panel.Emmosuce.wanted.left', { time: wantedLeft }) }}</span>
            </h3>
            <p class="text-xs text-gray-600 dark:text-gray-300">
              {{ t('components.panel.Emmosuce.wanted.intro') }}
            </p>
            <ul class="flex flex-col gap-1">
              <li v-for="w in wanted" :key="w.index" class="min-h-14 flex items-center gap-2 border border-amber-200 rounded-xl bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-900">
                <EmmosuceItemIcon v-if="itemOf(w.itemId)" :item="itemOf(w.itemId)!" />
                <span class="min-w-0 flex flex-1 flex-col">
                  <span class="truncate text-sm font-semibold">{{ w.qty }} × {{ t(itemOf(w.itemId)?.name ?? w.itemId) }}</span>
                  <span class="text-xs text-gray-500">{{ t('components.panel.Emmosuce.wanted.have', { n: haveOf(w.itemId), bonus: w.bonus }) }}</span>
                </span>
                <span v-if="w.claimed" class="text-xs text-green-700 font-bold dark:text-green-400">{{ t('components.panel.Emmosuce.wanted.done') }}</span>
                <UiButton v-else size="sm" type="primary" :disabled="haveOf(w.itemId) < w.qty" @click="giveWanted(w)">
                  {{ t('components.panel.Emmosuce.wanted.give') }}
                </UiButton>
              </li>
            </ul>
          </section>

          <!-- Cagnotte -->
          <section class="flex flex-col gap-2 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
            <h3 class="font-bold">
              {{ t('components.panel.Emmosuce.pot.title') }}
              <span class="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{{ t(`components.panel.Emmosuce.level.${level}`) }}</span>
            </h3>
            <div
              class="h-3 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
              role="progressbar"
              :aria-valuenow="progress"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="t('components.panel.Emmosuce.pot.title')"
            >
              <div class="h-full bg-red-700 transition-all" :style="{ width: `${progress}%` }" />
            </div>
            <p class="text-xs text-gray-600 dark:text-gray-300">
              {{ nextAt === undefined
                ? t('components.panel.Emmosuce.pot.max', { pts: emmosuce.points })
                : t('components.panel.Emmosuce.pot.next', { pts: emmosuce.points, next: nextAt, name: t(`components.panel.Emmosuce.level.${level + 1}`) }) }}
            </p>
            <p class="text-xs">
              {{ t('components.panel.Emmosuce.pot.perks', { slots: EMM_SLOTS[level], lo: EMM_DISCOUNTS[level][0], hi: EMM_DISCOUNTS[level][1] }) }}
            </p>
          </section>
        </div>

        <!-- Rayons -->
        <section>
          <div class="mb-2 flex items-center justify-between">
            <h3 class="font-bold">
              {{ t('components.panel.Emmosuce.shelf.title') }}
            </h3>
            <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.panel.Emmosuce.shelf.restock', { t: countdown }) }}</span>
          </div>
          <ul class="grid gap-2" sm="grid-cols-2" lg="grid-cols-4">
            <li
              v-for="slot in shelf"
              :key="slot.index"
              class="flex flex-col gap-1 border rounded-xl p-2"
              :class="slot.lockedUntil !== null
                ? 'border-dashed border-gray-300 bg-gray-50 dark:border-gray-600 dark:bg-gray-800/50'
                : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'"
            >
              <template v-if="slot.lockedUntil !== null">
                <div class="min-h-24 flex flex-col items-center justify-center gap-1 text-center text-gray-500">
                  <span class="i-mdi:lock h-6 w-6" aria-hidden="true" />
                  <span class="text-xs">{{ t('components.panel.Emmosuce.shelf.locked', { name: t(`components.panel.Emmosuce.level.${slot.lockedUntil}`) }) }}</span>
                </div>
              </template>
              <template v-else-if="itemOf(slot.itemId)">
                <div class="flex items-center gap-2">
                  <EmmosuceItemIcon :item="itemOf(slot.itemId)!" />
                  <span class="min-w-0 flex-1 truncate text-sm font-semibold">{{ t(itemOf(slot.itemId)!.name) }}</span>
                </div>
                <div class="flex items-center justify-between text-xs">
                  <span class="rounded-full px-2 py-0.5" :class="RARITY_CLS[slot.rarity]">{{ t(`components.panel.Emmosuce.rarity.${slot.rarity}`) }}</span>
                  <span>{{ t('components.panel.Emmosuce.shelf.left', { n: emmosuce.remaining(slot, now) }) }}</span>
                </div>
                <div class="flex items-center gap-2 text-sm">
                  <UiCurrencyAmount :amount="slot.price" :currency="itemOf(slot.itemId)!.currency ?? 'shlagidolar'" compact />
                  <s class="text-xs text-gray-500"><UiCurrencyAmount :amount="itemOf(slot.itemId)!.price ?? 0" :currency="itemOf(slot.itemId)!.currency ?? 'shlagidolar'" compact no-tooltip /></s>
                  <span class="ml-auto rounded bg-red-700 px-1.5 text-xs text-white font-bold">−{{ slot.discount }} %</span>
                </div>
                <div class="flex gap-1">
                  <UiButton size="sm" type="primary" class="flex-1" :disabled="emmosuce.remaining(slot, now) < 1 || !canAfford(slot, 1)" @click="buy(slot, 1)">
                    {{ emmosuce.remaining(slot, now) < 1 ? t('components.panel.Emmosuce.shelf.soldOut') : t('components.panel.Emmosuce.shelf.buy') }}
                  </UiButton>
                  <UiButton
                    v-if="emmosuce.remaining(slot, now) > 1"
                    size="sm"
                    variant="tonal"
                    :disabled="!canAfford(slot, emmosuce.remaining(slot, now))"
                    @click="buy(slot, emmosuce.remaining(slot, now))"
                  >
                    {{ t('components.panel.Emmosuce.shelf.all', { n: emmosuce.remaining(slot, now) }) }}
                  </UiButton>
                </div>
              </template>
            </li>
          </ul>
        </section>

        <details class="text-xs text-gray-600 dark:text-gray-300">
          <summary class="min-h-11 flex cursor-pointer items-center">
            {{ t('components.panel.Emmosuce.details.title') }}
          </summary>
          <p>{{ t('components.panel.Emmosuce.details.body') }}</p>
        </details>
        <p class="text-center text-[11px] text-gray-500 dark:text-gray-400">
          {{ t('components.panel.Emmosuce.footer') }}
        </p>
      </div>
      <EmmosuceDonationModal v-model="modal" @donated="onDonated" />
      <UiModal v-model="recap" :title="t('components.panel.Emmosuce.recap.title')" size="md">
        <p class="mb-2 text-xs text-gray-600 dark:text-gray-300">
          {{ t('components.panel.Emmosuce.recap.intro') }}
        </p>
        <ul class="flex flex-col gap-1">
          <li v-for="e in quickList.list" :key="e.id" class="flex items-center gap-2 border border-gray-200 rounded-xl px-2 py-1 dark:border-gray-700">
            <EmmosuceItemIcon v-if="itemOf(e.id)" :item="itemOf(e.id)!" />
            <span class="min-w-0 flex flex-1 flex-col">
              <span class="truncate text-sm font-semibold">{{ e.qty }} × {{ t(e.name) }}</span>
              <span class="text-xs text-gray-500">{{ reasonText(e.reason) }}</span>
            </span>
            <span class="text-sm font-bold tabular-nums">+{{ e.points }}</span>
          </li>
        </ul>
        <p v-if="quickList.lost" class="mt-2 text-xs text-amber-700 dark:text-amber-300">
          {{ t('components.panel.Emmosuce.recap.capped', { n: quickList.lost }) }}
        </p>
        <template #footer>
          <div class="w-full flex items-center justify-between gap-2">
            <span class="text-sm">{{ t('components.panel.Emmosuce.recap.total', { n: quickList.count, pts: quickList.points }) }}</span>
            <UiButton type="primary" @click="giveUseless">
              {{ t('components.panel.Emmosuce.recap.confirm') }}
            </UiButton>
          </div>
        </template>
      </UiModal>
    </template>
  </PanelPoiDialogFlow>
</template>
