<script setup lang="ts">
import type { BaseShlagemon, ShlagemonEvolution } from '~/type'
import { allShlagemons } from '~/data/shlagemons'

/** Fiche d'une espèce : description et lignée (écran droit du Shlagédex, ou modale sur mobile). */
const props = defineProps<{ mon: BaseShlagemon }>()
const emit = defineEmits<{
  (e: 'openMon', mon: BaseShlagemon): void
}>()
const { t } = useI18n()

function evolutionsOf(mon: BaseShlagemon): ShlagemonEvolution[] {
  return mon.evolutions ?? (mon.evolution
    ? [mon.evolution]
    : [])
}

const parents = computed(() => allShlagemons.filter(m =>
  evolutionsOf(m).some(e => e.base.id === props.mon.id),
))
const children = computed(() => evolutionsOf(props.mon))

function condition(evolution: ShlagemonEvolution) {
  const { condition } = evolution
  return condition.type === 'lvl'
    ? t('components.deck.Detail.level', { n: condition.value })
    : t(condition.value.name)
}
</script>

<template>
  <div class="flex flex-col gap-2 text-sm">
    <p>{{ t(props.mon.description) }}</p>
    <div v-if="parents.length" class="flex flex-wrap items-center gap-2">
      <span class="font-bold">{{ t('components.deck.Detail.from') }}</span>
      <button
        v-for="parent in parents"
        :key="parent.id"
        type="button"
        class="dex-link"
        @click="emit('openMon', parent)"
      >
        {{ t(parent.name) }}
      </button>
    </div>
    <div v-if="children.length" class="flex flex-wrap items-center gap-2">
      <span class="font-bold">{{ t('components.deck.Detail.into') }}</span>
      <button
        v-for="child in children"
        :key="child.base.id"
        type="button"
        class="dex-link"
        @click="emit('openMon', child.base)"
      >
        {{ t(child.base.name) }} <span class="opacity-70">· {{ condition(child) }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.dex-link {
  min-height: 40px;
  padding: 0 0.75rem;
  border: 1px solid currentColor;
  border-radius: 0.5rem;
  font-weight: 600;
}
.dex-link:hover {
  background: rgb(148 163 184 / 0.2);
}
</style>
