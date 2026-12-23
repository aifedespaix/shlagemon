<script setup lang="ts">
import type { SpecialDef } from '~/data/emmosuceSpecials'

/** Un arrivage ouvert : article rare, limité par jour. Le descriptif est au survol. */
const props = defineProps<{
  def: SpecialDef
  price: number
  left: number
  afford: boolean
  /** Points de fidélité que rapporte l'achat. */
  points: number
  fresh?: boolean
}>()
const emit = defineEmits<{ (e: 'buy'): void }>()
const { t } = useI18n()

const out = computed(() => props.left < 1)
</script>

<template>
  <li class="special flex flex-col justify-between gap-1 border border-[#ff6a1a]/50 rounded-2xl bg-white p-2 dark:bg-gray-800" :class="{ 'is-fresh': fresh }">
    <div class="flex items-center justify-between gap-1">
      <span class="icon-box"><span :class="[def.icon, def.iconClass]" aria-hidden="true" /></span>
      <span v-if="fresh" class="news">{{ t('components.panel.Emmosuce.news.item') }}</span>
    </div>
    <div v-tooltip="t(`components.panel.Emmosuce.specials.items.${def.id}.text`)" class="line-clamp-2 text-xs font-bold leading-tight" md="text-sm">
      {{ t(`components.panel.Emmosuce.specials.items.${def.id}.name`) }}
    </div>
    <span v-if="!out && points > 0" class="text-[10px] text-emerald-700 font-bold dark:text-emerald-300">{{ t('components.panel.Emmosuce.news.points', { n: points }) }}</span>
    <div class="flex flex-wrap items-baseline gap-x-1.5 text-sm font-bold" :class="!out && !afford ? 'text-red-700 dark:text-red-400' : ''">
      <UiCurrencyAmount :amount="price" currency="shlagidolar" compact />
      <span class="text-[11px] text-gray-500 font-normal dark:text-gray-400">{{ out ? t('components.panel.Emmosuce.specials.soldOut') : t('components.panel.Emmosuce.specials.left', { n: left }, left) }}</span>
    </div>
    <UiButton size="sm" variant="plain" :disabled="out || !afford" @click="emit('buy')">
      {{ out ? t('components.panel.Emmosuce.shelf.soldOut') : afford ? t('components.panel.Emmosuce.shelf.buy') : t('components.panel.Emmosuce.shelf.tooExpensive') }}
    </UiButton>
  </li>
</template>

<style scoped>
.special {
  min-width: 0;
  list-style: none;
}
.special.is-fresh {
  border-color: #ffd23f;
  box-shadow: inset 0 0 0 1px #ffd23f;
}
.news {
  border-radius: 9999px;
  background: #ffd23f;
  color: #3a2a00;
  padding: 0.1rem 0.4rem;
  font-size: 0.65rem;
  font-weight: 800;
}
.icon-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.6rem;
  background: rgb(148 163 184 / 0.16);
}
.icon-box > span {
  width: 1.8rem;
  height: 1.8rem;
}
</style>
