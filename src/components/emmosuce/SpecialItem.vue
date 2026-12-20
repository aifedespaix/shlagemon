<script setup lang="ts">
import type { SpecialDef } from '~/data/emmosuceSpecials'

/** Un arrivage : article rare qui s'ouvre avec un palier de la cagnotte, limité par jour. */
const props = defineProps<{
  def: SpecialDef
  open: boolean
  price: number
  left: number
  afford: boolean
}>()
const emit = defineEmits<{ (e: 'buy'): void }>()
const { t } = useI18n()

const out = computed(() => props.left < 1)
</script>

<template>
  <li
    class="special flex flex-col gap-2 border rounded-2xl p-2.5"
    :class="open ? 'border-[#ff6a1a]/50 bg-white dark:bg-gray-800' : 'locked items-center justify-center border-dashed border-gray-300 text-center text-gray-500 dark:border-gray-600 dark:text-gray-400'"
  >
    <template v-if="!open">
      <span class="i-mdi:lock h-6 w-6" aria-hidden="true" />
      <b class="text-gray-900 dark:text-gray-100">{{ t('components.panel.Emmosuce.specials.locked') }}</b>
      <span class="text-xs">{{ t('components.panel.Emmosuce.shelf.opensAt', { name: t(`components.panel.Emmosuce.level.${def.level}`) }) }}</span>
    </template>
    <template v-else>
      <div class="flex items-start gap-2">
        <span class="icon-box"><span :class="[def.icon, def.iconClass]" aria-hidden="true" /></span>
        <div class="min-w-0">
          <div class="text-sm font-bold leading-tight">
            {{ t(`components.panel.Emmosuce.specials.items.${def.id}.name`) }}
          </div>
          <p class="m-0 mt-0.5 text-xs text-gray-600 dark:text-gray-300">
            {{ t(`components.panel.Emmosuce.specials.items.${def.id}.text`) }}
          </p>
        </div>
      </div>
      <div class="text-sm font-bold" :class="!out && !afford ? 'text-red-700 dark:text-red-400' : ''">
        <UiCurrencyAmount :amount="price" currency="shlagidolar" compact />
      </div>
      <div class="text-xs text-gray-500 dark:text-gray-400">
        {{ out ? t('components.panel.Emmosuce.specials.soldOut') : t('components.panel.Emmosuce.specials.left', { n: left }, left) }}
      </div>
      <UiButton size="sm" variant="plain" class="mt-auto" :disabled="out || !afford" @click="emit('buy')">
        {{ out ? t('components.panel.Emmosuce.shelf.soldOut') : afford ? t('components.panel.Emmosuce.shelf.buy') : t('components.panel.Emmosuce.shelf.tooExpensive') }}
      </UiButton>
    </template>
  </li>
</template>

<style scoped>
.special {
  min-width: 0;
  list-style: none;
}
.special.locked {
  min-height: 8rem;
  background: transparent;
}
.icon-box {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 0.75rem;
  background: rgb(148 163 184 / 0.16);
}
.icon-box > span {
  width: 2.1rem;
  height: 2.1rem;
}
</style>
