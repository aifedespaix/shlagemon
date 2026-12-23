<script setup lang="ts">
import { actionBlockedReason, nearestTravelAction } from '~/utils/notificationActions'

/** Il manque des potions : on propose d'aller en acheter à la boutique la plus proche. */
const emit = defineEmits<{ (e: 'leave'): void }>()

const { t } = useI18n()
const action = computed(() => nearestTravelAction('shop'))
const blocked = computed(() => actionBlockedReason(action.value))

function go() {
  const target = action.value
  if (target?.kind !== 'travel' || !useKingShortcutStore().goTo(target.zoneId))
    return
  useMobileTabStore().set('game')
  emit('leave')
}
</script>

<template>
  <div v-if="action" class="flex flex-col items-center gap-1">
    <UiButton block variant="outline" :disabled="!!blocked" @click="go">
      <span class="i-carbon-store mr-1" aria-hidden="true" />
      {{ t('components.workbench.BuyButton.label') }}
    </UiButton>
    <p v-if="blocked" class="text-center text-xs text-gray-500 dark:text-gray-400">
      {{ blocked }}
    </p>
  </div>
</template>
