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
const label = computed(() => `${t('components.croa.Button.label')} (${t(croa.enabled ? 'components.croa.Button.on' : 'components.croa.Button.off')})`)
</script>

<template>
  <UiButton
    v-if="resistance.croaUnlocked"
    v-tooltip="label"
    :aria-label="label"
    :class="{ 'saturate-0': !croa.enabled }"
    :size="size ?? 'sm'"
    variant="outline"
    type="primary"
    class="relative"
    @click="modal.show()"
  >
    <span :class="[spaceCroa.icon, spaceCroa.iconClass]" />
    <span
      class="pointer-events-none absolute right-0.5 top-0.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-slate-900"
      :class="croa.enabled ? 'bg-emerald-500' : 'bg-gray-400'"
      aria-hidden="true"
    />
  </UiButton>
</template>
