<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import { UPGRADE_COST, upgrades } from '~/data/workbench'
import { formatCompact } from '~/utils/formatCompact'
import { itemEffect } from '~/utils/itemEffect'
import { byId } from './shared'

/** Les anneaux sont uniques : on les monte d'un cran avec des potions. */
const emit = defineEmits<{
  (e: 'done', outcome: CraftOutcome | null): void
  (e: 'mixing', value: boolean): void
  (e: 'say', text: string): void
}>()

const { t, locale } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()
const { working, duration, start } = useCraftWork(900)
watch(working, value => emit('mixing', value))

const STATS = ['attack', 'defense', 'vitality', 'xp'] as const
const fmt = (n: number) => formatCompact(n, locale.value)

const rings = computed(() => STATS.map((stat) => {
  const chain = [`${stat}-ring`, `advanced-${stat}-ring`, `${stat}-amulet`]
  const level = chain.map(id => workbench.owns(id)).lastIndexOf(true)
  const top = level === chain.length - 1
  const from = chain[Math.max(0, level)]
  const upgrade = upgrades.find(u => u.from === from) ?? upgrades.find(u => u.to === chain[2])!
  const stock = inventory.items[upgrade.potion] ?? 0
  return {
    stat,
    upgrade,
    stock,
    top,
    missing: level < 0,
    /** Un anneau porté se retire avant de passer à la machine. */
    worn: level >= 0 && !inventory.items[from],
    item: byId[top ? chain[2] : from],
    next: byId[top ? chain[2] : upgrade.to],
  }
}))

const ready = (r: typeof rings.value[number]) => !r.top && !r.missing && !r.worn && r.stock >= UPGRADE_COST
const best = rings.value.findIndex(ready)
const picked = ref(Math.max(0, best >= 0
  ? best
  : rings.value.findIndex(r => !r.missing)))
const ring = computed(() => rings.value[picked.value])
const gain = ref('')
const stamp = ref('')

function pick(index: number) {
  if (working.value)
    return
  picked.value = index
  gain.value = ''
  stamp.value = ''
  emit('done', null)
}

const reason = computed(() => {
  const r = ring.value
  if (r.top)
    return 'top'
  if (r.missing)
    return 'none'
  if (r.worn)
    return 'worn'
  return r.stock < UPGRADE_COST
    ? 'short'
    : null
})
const { canBuy, buy } = useBuyPotion(() => ring.value.upgrade.potion)
const toShop = computed(() => reason.value === 'short' && canBuy.value)
function go() {
  if (toShop.value)
    return buy()
  if (reason.value)
    return emit('say', t(`components.workbench.Rings.why.${reason.value}`, { n: UPGRADE_COST }))
  const { upgrade } = ring.value
  start(() => {
    const outcome = workbench.upgrade(upgrade)
    if (outcome.kind === 'crafted') {
      gain.value = '✓'
      stamp.value = t('components.workbench.Armory.stamp')
    }
    emit('done', outcome)
  })
}

const tubes = computed(() => {
  const r = ring.value
  const potion = byId[r.upgrade.potion]
  const vial = r.stock > 0
    ? { icon: potion.icon!, iconClass: potion.iconClass }
    : null
  return [
    r.missing
      ? null
      : { icon: r.item.icon!, iconClass: r.item.iconClass },
    vial,
    r.stock >= UPGRADE_COST
      ? vial
      : null,
  ]
})
const src = computed(() => ({
  name: t('components.workbench.Rings.recipe', {
    n: UPGRADE_COST,
    potion: t(byId[ring.value.upgrade.potion].name),
  }),
  count: t('components.workbench.Melt.inStock', {
    n: fmt(ring.value.stock),
  }),
  next: reason.value
    ? ''
    : fmt(ring.value.stock - UPGRADE_COST),
}))
const out = computed(() => ({
  icon: ring.value.next.icon!,
  iconClass: ring.value.next.iconClass,
  name: t(ring.value.next.name),
}))
const screen = computed(() => t(`components.workbench.Machine.screen.${working.value
  ? 'busy'
  : gain.value
    ? 'done'
    : reason.value ? 'lacking' : 'ready'}`))
const short = computed(() => t(`components.workbench.Rings.label.${reason.value}`, { n: UPGRADE_COST - ring.value.stock }))
const label = computed(() => {
  if (toShop.value)
    return t('components.workbench.Dock.buy')
  return reason.value
    ? short.value
    : t('components.workbench.Rings.go')
})
const sub = computed(() => {
  if (toShop.value)
    return short.value
  return reason.value
    ? undefined
    : t('components.workbench.Rings.free')
})
</script>

<template>
  <WorkbenchStation>
    <template #machine>
      <WorkbenchMachine
        :screen="screen"
        :light="working ? 'busy' : reason ? 'off' : 'ready'"
        :tubes="tubes"
        :src="src"
        :out="out"
        :effect="itemEffect(ring.next, t)"
        :note="t('components.workbench.Rings.note')"
        :gain="gain"
        :stamp="stamp"
        :mixing="working"
      />
    </template>
    <template #shelf>
      <div class="rings">
        <button
          v-for="(r, i) in rings"
          :key="r.stat"
          type="button"
          class="ring"
          :aria-pressed="i === picked"
          :data-ring="r.stat"
          @click="pick(i)"
        >
          <span :class="[r.item.icon, r.item.iconClass, { 'op-30': r.missing }]" class="text-3xl" aria-hidden="true" />
          <span>{{ t(`stores.autoPotion.stat.${r.stat}`) }}</span>
          <small v-if="r.top">{{ t('components.workbench.Rings.max') }}</small>
          <small v-else-if="r.missing">{{ t('components.workbench.Rings.noRing') }}</small>
          <small v-else class="tabular-nums">{{ fmt(r.stock) }} / {{ UPGRADE_COST }}</small>
        </button>
      </div>
    </template>
    <template #dock>
      <WorkbenchDock
        :label="label"
        :sub="sub"
        :off="!!reason && !toShop"
        :working="working"
        :duration="duration"
        @go="go"
      />
    </template>
  </WorkbenchStation>
</template>

<style scoped>
.rings {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.25rem;
}
.ring {
  display: flex;
  min-width: 0;
  min-height: 4.75rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2px solid transparent;
  border-radius: 0.75rem;
  background: var(--panel);
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
}
.ring small {
  color: var(--soft);
  font-weight: 700;
}
.ring[aria-pressed='true'] {
  border-color: rgb(var(--brand-solid));
}
@container lab (max-height: 500px) {
  .ring {
    min-height: 3.5rem;
  }
  .ring > span:first-child {
    font-size: 1.4rem;
  }
}
</style>
