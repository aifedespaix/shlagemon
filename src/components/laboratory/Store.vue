<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { fachRepel } from '~/data/items/fachRepel'
import { masterShlageball } from '~/data/items/shlageball'
import { captureBelt } from '~/data/items/wearables/captureBelt'
import { BELT_MAX_LEVEL, BELT_POINTS_PER_LEVEL } from '~/data/resistance'
import { toast } from '~/modules/toast'

/**
 * Magasin « Boutique » du laboratoire : Master Shlagéball (la seule balle
 * qui capture au-dessus du niveau 150) et ceinture de capture améliorable.
 * Tout se paie en Schlags purs.
 */
const open = defineModel<boolean>({ required: true })
const audio = useAudioStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const game = useGameStore()
const inventory = useInventoryStore()
const resistance = useResistanceStore()
const { beltLevel, beltCap, beltUpgradeCost, masterPrice, masterDiscountPct, beltPoints } = storeToRefs(resistance)
const k = 'components.laboratory.Store'

const QUANTITIES = [1, 5, 10, 25] as const
const qty = ref<(typeof QUANTITIES)[number]>(1)

const ambush = useAmbushStore()
const repelQty = ref<(typeof QUANTITIES)[number]>(1)
const repelOwned = computed(() => inventory.items[fachRepel.id] ?? 0)
const repelTotal = computed(() => (fachRepel.price ?? 0) * repelQty.value)

function buyRepel() {
  if (game.shlagpur < repelTotal.value)
    return
  game.addShlagpur(-repelTotal.value)
  inventory.add(fachRepel.id, repelQty.value)
  audio.playSynthSfx('lbBuy')
  // Premier achat : l'entrée « auto » apparaît dans les potions actives.
  ambush.unlock()
  toast.success(t(`${k}.repelBought`, { n: repelQty.value }), { category: 'money', level: 0 })
}

const ballShop = useBallShopStore()
const anomaly = useAnomalyStore()
/** Pas de quoi s'offrir ne serait-ce qu'une Master : on renvoie farmer dans l'espace. */
const needsFarm = computed(() => game.shlagpur < masterPrice.value)
const { masteryFactor } = storeToRefs(resistance)

function goFarm() {
  if (ballShop.goFarm())
    open.value = false
}

const owned = computed(() => inventory.items[masterShlageball.id] ?? 0)
const total = computed(() => masterPrice.value * qty.value)
const { beltOwned, beltUnlocked } = storeToRefs(resistance)
const beltModal = useBeltModal()

function buyMaster() {
  if (game.shlagpur < total.value)
    return
  game.addShlagpur(-total.value)
  inventory.add(masterShlageball.id, qty.value)
  audio.playSynthSfx('lbBuy')
  toast.success(t(`${k}.bought`, {
    n: fmt(qty.value),
  }), { category: 'money', level: 0 })
}

function buyBelt() {
  if (resistance.buyBelt()) {
    audio.playSynthSfx('lbBuy')
    toast.success(t(`${k}.beltBought`), { category: 'money', level: 0 })
  }
}

function upgrade() {
  if (resistance.upgradeBelt()) {
    audio.playSynthSfx('lbUpgrade')
    toast.success(t(`${k}.upgraded`, { n: beltLevel.value }), { category: 'money', level: 0 })
  }
}
</script>

<template>
  <UiModal v-model="open" :title="t(`${k}.title`)" size="md">
    <div class="flex flex-col gap-3 text-sm">
      <p class="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 dark:bg-white/10">
        <span class="opacity-70">{{ t(`${k}.balance`) }}</span>
        <UiCurrencyAmount :amount="game.shlagpur" currency="shlagpur" />
      </p>

      <div
        v-if="needsFarm && anomaly.active"
        class="flex flex-col gap-2 border border-amber-400 rounded-xl bg-amber-50 p-3 dark:bg-amber-500/10"
      >
        <p class="font-semibold">
          {{ t(`${k}.farmTitle`, { missing: fmt(masterPrice - game.shlagpur) }) }}
        </p>
        <p class="text-xs opacity-80">
          {{ t(`${k}.farmHint`, { x: masteryFactor.toFixed(1) }) }}
        </p>
        <UiButton size="sm" type="valid" @click="goFarm">
          {{ t(`${k}.farmGo`) }}
        </UiButton>
      </div>

      <section class="flex flex-col gap-2 border rounded-xl bg-white p-3 dark:bg-slate-900">
        <div class="flex items-center gap-3">
          <ItemVisual :item="masterShlageball" class="h-10 w-10" />
          <div class="min-w-0 flex-1">
            <b>{{ t(masterShlageball.name) }}</b>
            <p class="text-xs opacity-70">
              {{ t(`${k}.masterHint`) }}
            </p>
          </div>
          <span class="text-xs opacity-70">{{ t(`${k}.owned`, { n: owned }) }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="n in QUANTITIES"
            :key="n"
            type="button"
            class="min-h-9 min-w-12 border rounded-lg px-3 text-sm font-semibold transition"
            :class="qty === n ? 'border-brand bg-brand text-brand-on' : 'border-slate-300 dark:border-white/20 hover:border-brand'"
            :aria-pressed="qty === n"
            @click="qty = n"
          >
            ×{{ n }}
          </button>
          <UiButton class="ml-auto" type="valid" :disabled="game.shlagpur < total" @click="buyMaster">
            {{ t(`${k}.buy`, { price: fmt(total) }) }}
          </UiButton>
        </div>
        <p v-if="masterDiscountPct > 0" class="text-xs text-emerald-600 dark:text-emerald-400">
          {{ t(`${k}.discount`, { pct: masterDiscountPct }) }}
        </p>
      </section>

      <section class="flex flex-col gap-2 border rounded-xl bg-white p-3 dark:bg-slate-900">
        <div class="flex items-center gap-3">
          <span :class="captureBelt.icon" class="text-3xl text-fuchsia-600 dark:text-fuchsia-400" />
          <div class="min-w-0 flex-1">
            <b>{{ t(captureBelt.name) }}</b>
            <p class="text-xs opacity-70">
              {{ t(`${k}.beltHint`) }}
            </p>
          </div>
        </div>

        <p v-if="!beltUnlocked" class="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold dark:bg-white/10">
          <span class="i-carbon-locked shrink-0 text-base" aria-hidden="true" />
          {{ t(`${k}.beltLocked`) }}
        </p>
        <UiButton v-else-if="!beltOwned" type="valid" :disabled="game.shlagpur < (captureBelt.price ?? 0)" @click="buyBelt">
          {{ t(`${k}.buy`, { price: fmt(captureBelt.price) }) }}
        </UiButton>
        <template v-else>
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold">{{ t(`${k}.level`, { n: beltLevel, max: BELT_MAX_LEVEL }) }}</span>
            <span class="text-xs opacity-70">{{ t(`${k}.bonus`, { n: beltPoints.toFixed(2) }) }}</span>
          </div>
          <div class="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
            <div class="h-full bg-fuchsia-500" :style="{ width: `${beltLevel / BELT_MAX_LEVEL * 100}%` }" />
          </div>
          <UiButton v-if="beltUpgradeCost !== null" type="valid" :disabled="game.shlagpur < beltUpgradeCost" @click="upgrade">
            {{ t(`${k}.upgrade`, { price: fmt(beltUpgradeCost), n: beltLevel + 1 }) }}
          </UiButton>
          <p v-else class="text-xs opacity-70">
            {{ beltLevel >= BELT_MAX_LEVEL ? t(`${k}.maxed`) : t(`${k}.capped`, { cap: beltCap }) }}
          </p>
          <p class="text-xs opacity-70">
            {{ t(`${k}.global`) }}
            · {{ t(`${k}.perLevel`, { n: BELT_POINTS_PER_LEVEL }) }}
          </p>
          <UiButton size="sm" variant="outline" @click="beltModal.show()">
            {{ t(`${k}.details`) }}
          </UiButton>
        </template>
      </section>

      <section class="flex flex-col gap-2 border rounded-xl bg-white p-3 dark:bg-slate-900">
        <div class="flex items-center gap-3">
          <ItemVisual :item="fachRepel" class="h-10 w-10" />
          <div class="min-w-0 flex-1">
            <b>{{ t(fachRepel.name) }}</b>
            <p class="text-xs opacity-70">
              {{ t(`${k}.repelHint`) }}
            </p>
          </div>
          <span class="text-xs opacity-70">{{ t(`${k}.owned`, { n: repelOwned }) }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="n in QUANTITIES"
            :key="n"
            type="button"
            class="min-h-9 min-w-12 border rounded-lg px-3 text-sm font-semibold transition"
            :class="repelQty === n ? 'border-brand bg-brand text-brand-on' : 'border-slate-300 dark:border-white/20 hover:border-brand'"
            :aria-pressed="repelQty === n"
            @click="repelQty = n"
          >
            ×{{ n }}
          </button>
          <UiButton class="ml-auto" type="valid" :disabled="game.shlagpur < repelTotal" @click="buyRepel">
            {{ t(`${k}.buy`, { price: fmt(repelTotal) }) }}
          </UiButton>
        </div>
      </section>

      <p class="text-xs opacity-70">
        {{ t(`${k}.rule`) }}
      </p>
    </div>
  </UiModal>
</template>
