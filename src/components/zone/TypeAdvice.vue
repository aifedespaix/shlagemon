<script setup lang="ts">
import type { ZoneId } from '~/type/zone'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { zonesData } from '~/data/zones'
import { zoneTypeAdvice } from '~/utils/zoneTypeAdvice'

/**
 * Compact tip of the zone card: the attack types that hit the wild species of the zone hardest,
 * to farm it easily. Computed from the species types and the type chart of the fights.
 */
const props = defineProps<{ zoneId: ZoneId }>()
const { t } = useI18n()

const mons = computed(() => zonesData.find(z => z.id === props.zoneId)?.shlagemons ?? [])
const advice = computed(() => zoneTypeAdvice(mons.value))
</script>

<template>
  <section v-if="advice.length" class="advice" :aria-label="t('components.zone.TypeAdvice.title')">
    <span class="advice__title">{{ t('components.zone.TypeAdvice.title') }}</span>
    <ul class="advice__list">
      <li
        v-for="a in advice"
        :key="a.type"
        v-tooltip="`${t(shlagemonTypes[a.type].name)} : ${t('components.zone.TypeAdvice.weak', { n: a.superCount, max: mons.length })}`"
        class="advice__item"
      >
        <ShlagemonTypeIcon :value="shlagemonTypes[a.type]" />
        <span class="text-xs font-bold tabular-nums">{{ a.superCount }}/{{ mons.length }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.advice {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.25rem 0.5rem;
  border-radius: 0.625rem;
  background: rgb(128 128 150 / 0.12);
}
.advice__title {
  flex: none;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.6;
}
.advice__list {
  display: flex;
  flex-wrap: nowrap;
  gap: 0.25rem 0.875rem;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
.advice__item {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}
</style>
