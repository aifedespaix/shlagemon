<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import { FUSION_SIZE, fusionOf } from '~/data/workbench'
import { formatCompact } from '~/utils/formatCompact'
import { itemEffect } from '~/utils/itemEffect'
import { byId, potionId, STATS } from './shared'

/** Fondre : trois potions identiques en une du palier au-dessus, contre des frais. */
const emit = defineEmits<{
  (e: 'done', outcome: CraftOutcome | null): void
  (e: 'mixing', value: boolean): void
  (e: 'say', text: string): void
  (e: 'armory', stat: number): void
}>()

const { t, locale } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()
const game = useGameStore()
const { working, duration, start } = useCraftWork(900)
watch(working, value => emit('mixing', value))

const fmt = (n: number) => formatCompact(n, locale.value)
const stockOf = (id: string) => inventory.items[id] ?? 0

/** On arrive sur la première fonte possible, sinon sur la première potion en stock. */
function firstChoice() {
  const all = [0, 1].flatMap(tier => STATS.map((stat, index) => ({
    tier,
    index,
    id: potionId(tier, stat),
  })))
  return all.find(p => workbench.fusable(p.id) > 0) ?? all.find(p => stockOf(p.id) > 0) ?? all[0]
}
const first = firstChoice()
const tier = ref(first.tier)
const stat = ref(first.index)
const wanted = ref(1)
const isMax = ref(false)
const confirming = ref(false)
const gain = ref('')
/** Les fontes qu'on peut encore défaire. */
const undo = ref<{ id: string, times: number }[]>([])

const from = computed(() => potionId(tier.value, STATS[stat.value]))
const fusion = computed(() => fusionOf(from.value)!)
const stock = computed(() => stockOf(from.value))
const max = computed(() => workbench.fusable(from.value))
const times = computed(() => isMax.value
  ? Math.max(1, max.value)
  : Math.max(1, Math.min(wanted.value, max.value)))
const lacking = computed(() => stock.value < FUSION_SIZE)
const poor = computed(() => !lacking.value && !max.value)
const ok = computed(() => max.value > 0)
const { canBuy, buy } = useBuyPotion(() => from.value)
/** Plus assez de fioles, mais une boutique en vend. */
const toShop = computed(() => lacking.value && canBuy.value)
const cost = computed(() => fusion.value.fee * times.value)
/** « Max » bridé par la bourse plutôt que par le stock. */
const moneyCapped = computed(() => isMax.value && max.value < Math.floor(stock.value / FUSION_SIZE))

/** Les autres couleurs du même palier qu'on peut fondre d'un coup. */
const batch = computed(() => {
  let money = game.shlagidolar
  return STATS.flatMap((s) => {
    const id = potionId(tier.value, s)
    const fee = fusionOf(id)!.fee
    const n = Math.min(Math.floor(stockOf(id) / FUSION_SIZE), fee
      ? Math.floor(money / fee)
      : Infinity)
    if (n < 1)
      return []
    money -= n * fee
    return [
      { id, times: n, fee: n * fee },
    ]
  })
})
const batchCost = computed(() => batch.value.reduce((sum, b) => sum + b.fee, 0))

function clear() {
  gain.value = ''
  wanted.value = 1
  confirming.value = false
}
function pick(_id: string, row: number, index: number) {
  if (working.value)
    return
  if (row === 2)
    return emit('armory', index)
  tier.value = row
  stat.value = index
  undo.value = []
  clear()
  emit('done', null)
}

function melt(list: { id: string, times: number }[]) {
  clear()
  undo.value = []
  start(() => {
    let last: CraftOutcome | null = null
    const done = list.filter((entry) => {
      const outcome = workbench.fuse(entry.id, entry.times)
      if (outcome.kind !== 'fused')
        return false
      last = outcome
      return true
    })
    undo.value = done
    gain.value = done.length
      ? `+${done.reduce((sum, e) => sum + e.times, 0)}`
      : ''
    emit('done', last)
  })
}
function go() {
  if (toShop.value)
    return buy()
  if (lacking.value)
    return emit('say', t('components.workbench.Melt.needStock'))
  if (poor.value)
    return emit('say', t('components.workbench.Melt.needMoney'))
  melt([
    { id: from.value, times: times.value },
  ])
}
function all() {
  if (!confirming.value) {
    confirming.value = true
    return emit('say', t('components.workbench.Melt.sure'))
  }
  melt(batch.value)
}
function cancel() {
  const undone = undo.value.map(e => workbench.unfuse(e.id, e.times))
  undo.value = []
  clear()
  emit('done', null)
  emit('say', t(`components.workbench.Melt.${undone.every(Boolean)
    ? 'undone'
    : 'tooLate'}`))
}
function step(delta: number) {
  wanted.value = times.value + delta
  isMax.value = false
}

const vial = computed(() => ({ icon: byId[from.value].icon!, iconClass: byId[from.value].iconClass }))
const tubes = computed(() => [0, 1, 2].map(i => i < stock.value
  ? vial.value
  : null))
const src = computed(() => ({
  name: t(byId[from.value].name),
  count: t('components.workbench.Melt.inStock', {
    n: fmt(stock.value),
  }),
  next: ok.value
    ? fmt(stock.value - FUSION_SIZE * times.value)
    : '',
}))
const out = computed(() => {
  const item = byId[fusion.value.to]
  const have = stockOf(item.id)
  return {
    icon: item.icon!,
    iconClass: item.iconClass,
    name: t(item.name),
    count: t('components.workbench.Melt.inStock', {
      n: fmt(have),
    }),
    next: ok.value
      ? fmt(have + times.value)
      : '',
  }
})
const screen = computed(() => t(`components.workbench.Machine.screen.${working.value
  ? 'busy'
  : lacking.value
    ? 'lacking'
    : gain.value ? 'done' : 'ready'}`))
const tags = computed<Record<string, string>>(() => ok.value
  ? { [from.value]: `−${FUSION_SIZE * times.value}`, [fusion.value.to]: `+${times.value}` }
  : {})
const label = computed(() => {
  if (toShop.value)
    return t('components.workbench.Dock.buy')
  if (lacking.value)
    return t('components.workbench.Melt.need', { n: FUSION_SIZE, have: stock.value })
  if (poor.value) {
    return t('components.workbench.Melt.missingMoney', {
      n: fmt(fusion.value.fee - game.shlagidolar),
    })
  }
  return times.value > 1
    ? t('components.workbench.Melt.meltTimes', { n: times.value })
    : t('components.workbench.Melt.melt')
})
</script>

<template>
  <WorkbenchStation>
    <template #machine>
      <WorkbenchMachine
        :screen="screen"
        :light="working ? 'busy' : ok ? 'ready' : 'off'"
        :tubes="tubes"
        :src="src"
        :out="out"
        :effect="itemEffect(byId[fusion.to], t)"
        :note="t('components.workbench.Melt.fee', { n: fmt(fusion.fee) })"
        :gain="gain"
        :mixing="working"
      />
    </template>
    <template #shelf>
      <WorkbenchShelf :from="from" :to="fusion.to" :tags="tags" :disabled="working" @pick="pick" />
    </template>
    <template #dock>
      <WorkbenchDock
        :label="label"
        :sub="ok ? t('components.workbench.Melt.for', { n: fmt(cost) }) : toShop ? t('components.workbench.Melt.need', { n: FUSION_SIZE, have: stock }) : undefined"
        :off="!ok && !toShop"
        :working="working"
        :duration="duration"
        :qty="ok ? { value: times, max, isMax } : undefined"
        @go="go"
        @step="step"
        @max="isMax = !isMax; wanted = 1"
      />
      <div v-if="!working" class="under">
        <span v-if="ok">
          {{ t('components.workbench.Melt.after', { n: fmt(game.shlagidolar - cost) }) }}
          <template v-if="moneyCapped">{{ t('components.workbench.Melt.capped') }}</template>
        </span>
        <span v-else />
        <button v-if="undo.length" type="button" data-test="undo" @click="cancel">
          {{ t('components.workbench.Melt.undo') }}
        </button>
        <button v-else-if="batch.length > 1" type="button" data-test="all" @click="all">
          {{ confirming ? t('components.workbench.Melt.confirm', { n: fmt(batchCost) }) : t('components.workbench.Melt.all', { n: batch.length }) }}
        </button>
      </div>
    </template>
  </WorkbenchStation>
</template>

<style scoped>
.under {
  display: flex;
  min-height: 2.5rem;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  color: var(--soft);
  font-size: 0.75rem;
}
.under button {
  height: 2.5rem;
  flex: none;
  color: rgb(var(--brand-ink));
  font-weight: 800;
  text-decoration: underline;
  cursor: pointer;
}
@container lab (max-height: 500px) {
  .under {
    min-height: 1.75rem;
  }
  .under button {
    height: 1.75rem;
  }
}
</style>
