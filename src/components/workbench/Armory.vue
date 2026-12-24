<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import { THROW_BATCH } from '~/data/items/throwables'
import { FUSION_SIZE, throwableFrom } from '~/data/workbench'
import { formatCompact } from '~/utils/formatCompact'
import { itemEffect } from '~/utils/itemEffect'
import { byId, potionId, STATS } from './shared'

/** L'Armurerie : trois hyper identiques en une poignée d'objets à lancer. */
const props = defineProps<{ start?: number }>()
const emit = defineEmits<{
  (e: 'done', outcome: CraftOutcome | null): void
  (e: 'mixing', value: boolean): void
  (e: 'say', text: string): void
  (e: 'melt'): void
}>()

const { t, locale } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()
const { working, duration, start: run } = useCraftWork(900)
watch(working, value => emit('mixing', value))

const fmt = (n: number) => formatCompact(n, locale.value)
const stockOf = (id: string) => inventory.items[id] ?? 0

const ready = STATS.findIndex(s => stockOf(potionId(2, s)) >= FUSION_SIZE)
const stat = ref(props.start ?? Math.max(0, ready))
const wanted = ref(1)
const isMax = ref(false)
const gain = ref('')
const stamp = ref('')

const from = computed(() => potionId(2, STATS[stat.value]))
const item = computed(() => byId[throwableFrom(from.value)!])
const stock = computed(() => stockOf(from.value))
const max = computed(() => Math.floor(stock.value / FUSION_SIZE))
const times = computed(() => isMax.value
  ? Math.max(1, max.value)
  : Math.max(1, Math.min(wanted.value, max.value)))
const ok = computed(() => max.value > 0)
const { canBuy, buy } = useBuyPotion(() => from.value)

function pick(index: number) {
  if (working.value)
    return
  stat.value = index
  wanted.value = 1
  gain.value = ''
  stamp.value = ''
  emit('done', null)
}
function go() {
  if (!ok.value) {
    // Aucune boutique ne vend cette hyper : il reste à fondre des super.
    return canBuy.value
      ? buy()
      : emit('melt')
  }
  gain.value = ''
  stamp.value = ''
  const id = from.value
  const n = times.value
  run(() => {
    const outcome = workbench.forge(id, n)
    if (outcome.kind === 'forged') {
      gain.value = `+${outcome.qty}`
      stamp.value = t('components.workbench.Armory.stamp')
    }
    wanted.value = 1
    emit('done', outcome)
  })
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
const out = computed(() => ({
  icon: item.value.icon!,
  name: t(item.value.name),
  count: t('components.workbench.Armory.owned', {
    n: fmt(stockOf(item.value.id)),
  }),
  next: ok.value
    ? fmt(stockOf(item.value.id) + THROW_BATCH * times.value)
    : '',
}))
const screen = computed(() => t(`components.workbench.Machine.screen.${working.value
  ? 'busy'
  : !ok.value
      ? 'lacking'
      : gain.value ? 'done' : 'ready'}`))
const label = computed(() => {
  if (ok.value)
    return t('components.workbench.Armory.make')
  return canBuy.value
    ? t('components.workbench.Dock.buy')
    : t('components.workbench.Armory.toMelt')
})
const sub = computed(() => ok.value
  ? t('components.workbench.Armory.batch', {
      n: THROW_BATCH * times.value,
      item: t(item.value.name),
    })
  : t('components.workbench.Armory.more', { n: FUSION_SIZE - stock.value }))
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
        :effect="itemEffect(item, t)"
        :note="t('components.workbench.Armory.note')"
        :gain="gain"
        :stamp="stamp"
        :mixing="working"
      />
    </template>
    <template #shelf>
      <WorkbenchShelf
        :tiers="[2]"
        :from="from"
        :tags="ok ? { [from]: `−${FUSION_SIZE * times}` } : undefined"
        :disabled="working"
        @pick="(_id, _tier, index) => pick(index)"
      />
      <div class="things">
        <button
          v-for="(thing, i) in STATS.map(s => byId[throwableFrom(potionId(2, s))!])"
          :key="thing.id"
          v-tooltip="t(thing.name)"
          type="button"
          class="thing"
          :aria-pressed="i === stat"
          :aria-label="`${t(thing.name)} : ${stockOf(thing.id)}`"
          :data-thing="thing.id"
          @click="pick(i)"
        >
          <span :class="thing.icon" class="text-3xl" aria-hidden="true" />
          <b class="tabular-nums">{{ fmt(stockOf(thing.id)) }}</b>
        </button>
      </div>
    </template>
    <template #dock>
      <WorkbenchDock
        :label="label"
        :sub="sub"
        :working="working"
        :duration="duration"
        :qty="ok ? { value: times, max, isMax } : undefined"
        @go="go"
        @step="step"
        @max="isMax = !isMax; wanted = 1"
      />
    </template>
  </WorkbenchStation>
</template>

<style scoped>
.things {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.25rem;
}
.thing {
  display: flex;
  min-height: 3.25rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2px solid transparent;
  border-radius: 0.65rem;
  background: var(--panel);
  font-size: 0.75rem;
  line-height: 1.1;
  cursor: pointer;
}
.thing[aria-pressed='true'] {
  border-color: rgb(var(--brand-solid));
}
@container lab (max-height: 500px) {
  .thing {
    min-height: 2.5rem;
    flex-direction: row;
    gap: 0.15rem;
  }
  .thing > span {
    font-size: 1.4rem;
  }
}
</style>
