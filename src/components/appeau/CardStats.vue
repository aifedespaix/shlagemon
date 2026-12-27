<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Attaque et défense sous une carte du duel : les PV et le niveau sont sur la carte. */
const props = defineProps<{ mon: DexShlagemon }>()

const { t } = useI18n()
const stats = computed(() => [
  { id: 'attack', icon: 'i-mdi:sword', value: props.mon.attack },
  { id: 'defense', icon: 'i-mdi:shield', value: props.mon.defense },
])
</script>

<template>
  <dl class="m-0 flex flex-wrap justify-center gap-x-1 pt-0.5 text-[11px] font-bold leading-4 tabular-nums md:gap-x-2 md:text-xs">
    <div v-for="stat in stats" :key="stat.id" v-tooltip="t(`components.appeau.CardStats.${stat.id}`)" class="flex items-center gap-px">
      <dt class="flex">
        <span class="op-60" :class="stat.icon" aria-hidden="true" />
        <span class="sr-only">{{ t(`components.appeau.CardStats.${stat.id}`) }}</span>
      </dt>
      <dd class="m-0 whitespace-nowrap">
        <UiNum :value="stat.value" />
      </dd>
    </div>
  </dl>
</template>
