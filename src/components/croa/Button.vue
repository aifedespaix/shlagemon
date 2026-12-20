<script setup lang="ts">
import { spaceCroa } from '~/data/items/wearables/spaceCroa'

/**
 * Bouton du Croa de l'espace, placé à côté du Multi-EXP (liste Shlagédex).
 * Icône seule ; la pastille dit l'état : verte = actif, grise = éteint.
 */
defineProps<{ size?: 'xs' | 'sm' | 'md' }>()
const { t } = useI18n()
const resistance = useResistanceStore()
const croa = useSpaceCroaStore()
const modal = useCroaModal()
const label = computed(() => {
  const state = `${t('components.croa.Button.label')} (${t(croa.enabled ? 'components.croa.Button.on' : 'components.croa.Button.off')})`
  return croa.needsBalls
    ? `${state} — ${t('components.croa.Button.noBalls')}`
    : state
})
</script>

<template>
  <UiButton
    v-if="resistance.croaUnlocked"
    v-tooltip="label"
    :aria-label="label"
    :class="{ 'saturate-0': !croa.enabled, 'croa-alert': croa.needsBalls }"
    :size="size ?? 'sm'"
    variant="outline"
    type="primary"
    class="relative"
    @click="modal.show()"
  >
    <span :class="[spaceCroa.icon, spaceCroa.iconClass]" />
    <span
      class="pointer-events-none absolute right-0.5 top-0.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-slate-900"
      :class="croa.needsBalls ? 'bg-orange-500' : croa.enabled ? 'bg-emerald-500' : 'bg-gray-400'"
      aria-hidden="true"
    />
  </UiButton>
</template>

<style>
/* Alerte : plus de balles utilisables, le bouton passe en orange */
.croa-alert {
  border-color: rgb(249 115 22) !important;
  color: rgb(194 65 12) !important;
  background: rgb(249 115 22 / 0.14) !important;
}
.dark .croa-alert {
  color: rgb(253 186 116) !important;
}
</style>
