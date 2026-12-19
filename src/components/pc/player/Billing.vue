<script setup lang="ts">
/**
 * No display: charges the Splotireichy subscription once a calendar day, at
 * launch and while the game stays open, and tells the player what was taken.
 */
import { toast } from '~/modules/toast'

const { t } = useI18n()
const { fmt } = useNumberFormat()
const sub = useSplotireichyStore()
let timer: ReturnType<typeof setInterval> | undefined

function settle() {
  const r = sub.settle()
  if (r.days > 0 && r.amount > 0) {
    toast.info(t('components.pc.player.Billing.toast', {
      amount: fmt(r.amount),
    }, r.days), { category: 'money', level: 1 })
  }
}

onMounted(() => {
  settle()
  timer = setInterval(settle, 60_000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <span class="hidden" />
</template>
