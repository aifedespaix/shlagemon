<script setup lang="ts">
import type { Item } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import { useDexDetailModalStore } from '~/stores/dexDetailModal'

/**
 * Condition d'évolution et progression. Avec `editable`, ajoute le raccourci
 * vers l'évolution déjà possédée et la case « autoriser l'évolution ».
 */
const props = defineProps<{ mon: DexShlagemon, editable?: boolean }>()
const { t } = useI18n()
const store = useShlagedexStore()
const detailModal = useDexDetailModalStore()
const inventory = useInventoryStore()
const evolutionItem = useEvolutionItemStore()
const featureLock = useFeatureLockStore()
const busyEvolving = ref(false)

const ownedEvolution = computed(() => {
  const evo = props.mon.base.evolution
  return evo
    ? store.shlagemons.find(m => m.base.id === evo.base.id) || null
    : null
})

const info = computed(() => {
  const evo = props.mon.base.evolution
  if (!evo)
    return null
  const { condition } = evo
  if (condition.type === 'lvl')
    return t('components.shlagemon.Detail.evolveByLevel', { level: condition.value })
  if (condition.type === 'item' && !props.editable) {
    return t('components.shlagemon.Detail.evolveByItem', {
      item: t(condition.value.name),
    })
  }
  return null
})

/** Raison commune à tous les objets (évolution désactivée, inventaire verrouillé). */
const globalReason = computed(() => {
  if (props.mon.allowEvolution === false)
    return t('components.shlagemon.detail.Evolution.disabled')
  if (featureLock.isInventoryLocked)
    return t('components.shlagemon.detail.Evolution.locked')
  return ''
})

/** Évolutions par objet : un raccourci par objet, avec le stock et la raison d'un blocage. */
const itemOptions = computed(() => {
  const list = props.mon.base.evolutions ?? (props.mon.base.evolution
    ? [props.mon.base.evolution]
    : [])
  return list
    .filter(e => e.condition.type === 'item' && e.base.id !== props.mon.base.id)
    .map((e) => {
      const item = (e.condition as { value: Item }).value
      const stock = inventory.items[item.id] ?? 0
      const reason = !globalReason.value && !stock
        ? t('components.shlagemon.detail.Evolution.missing', {
            item: t(item.name),
          })
        : ''
      return {
        item,
        to: e.base,
        stock,
        reason,
        blocked: !!globalReason.value || !stock,
      }
    })
})

async function useItem(item: Item) {
  if (busyEvolving.value)
    return
  busyEvolving.value = true
  try {
    await evolutionItem.evolveWith(props.mon, item)
  }
  finally {
    busyEvolving.value = false
  }
}

const progress = computed(() => {
  const evo = props.mon.base.evolution
  if (!evo || evo.condition.type !== 'lvl')
    return null
  const target = evo.condition.value
  return {
    target,
    ratio: Math.min(1, props.mon.lvl / target),
    ready: props.mon.lvl >= target,
  }
})

const allowEvolution = computed({
  get: () => props.mon.allowEvolution ?? true,
  set: (val: boolean) => {
    // eslint-disable-next-line vue/no-mutating-props
    props.mon.allowEvolution = val
  },
})
</script>

<template>
  <ShlagemonDetailBlock v-if="info || (editable && itemOptions.length)" :title="t('components.shlagemon.Detail.evolution')">
    <div v-if="editable && itemOptions.length" class="flex flex-col gap-2">
      <div v-for="opt in itemOptions" :key="opt.item.id" class="flex flex-col gap-1">
        <UiButton
          :disabled="opt.blocked || busyEvolving"
          class="flex items-center justify-between gap-2 text-left"
          @click="useItem(opt.item)"
        >
          <span class="flex items-center gap-2">
            <span class="i-carbon-flash" aria-hidden="true" />
            {{ t('components.shlagemon.detail.Evolution.useItem', { item: t(opt.item.name) }) }}
          </span>
          <span class="text-xs font-mono">×<UiNum :value="opt.stock" /></span>
        </UiButton>
        <p v-if="opt.reason" class="px-1 text-xs text-gray-500 dark:text-gray-400">
          {{ opt.reason }}
        </p>
      </div>
      <p v-if="globalReason" class="px-1 text-xs text-gray-500 dark:text-gray-400">
        {{ globalReason }}
      </p>
    </div>
    <button
      v-if="editable && ownedEvolution && info"
      type="button"
      class="evo-row w-full text-left"
      @click="detailModal.open(ownedEvolution!)"
    >
      <span class="flex-1">{{ info }}</span>
      <BallIcon class="h-4 w-4 shrink-0" />
    </button>
    <p v-else-if="info" class="evo-row">
      {{ info }}
    </p>
    <ShlagemonEvolutionMergeNotice
      v-if="mon.base.evolution && mon.allowEvolution !== false"
      :mon="mon"
      :to="mon.base.evolution.base"
      compact
    />
    <template v-if="progress">
      <ShlagemonDetailBar
        small
        :ratio="progress.ratio"
        :color="progress.ready ? 'bg-emerald-500' : 'bg-brand'"
        :now="mon.lvl"
        :max="progress.target"
        :label="t('components.shlagemon.Detail.evolution')"
      />
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ progress.ready
          ? t('components.shlagemon.Detail.evolveReady')
          : t('components.shlagemon.Detail.evolveProgress', { level: mon.lvl, target: progress.target }) }}
      </p>
    </template>
    <UiCheckBox v-if="editable" v-model="allowEvolution" class="flex items-center gap-2 text-sm">
      {{ t('components.shlagemon.Detail.allowEvolution') }}
    </UiCheckBox>
  </ShlagemonDetailBlock>
</template>

<style scoped>
.evo-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  border-radius: 0.5rem;
  padding: 0.25rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  background: rgb(0 0 0 / 0.05);
}
.dark .evo-row {
  background: rgb(255 255 255 / 0.07);
}
button.evo-row:hover {
  background: rgb(0 0 0 / 0.09);
}
.dark button.evo-row:hover {
  background: rgb(255 255 255 / 0.12);
}
</style>
