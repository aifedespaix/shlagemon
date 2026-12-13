<script setup lang="ts">
/**
 * Bell icon of the notification journal. Toasts fly into it; it shakes each
 * time a notification arrives. The `data-notification-bell` mark lets the toast
 * find where to land.
 */
const store = useNotificationsStore()
const reduced = useReducedMotion()
const bump = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

watch(() => store.bellTick, () => {
  if (reduced.value)
    return
  bump.value = false
  void nextTick(() => {
    bump.value = true
    if (timer)
      clearTimeout(timer)
    timer = setTimeout(() => {
      bump.value = false
    }, 600)
  })
})

onBeforeUnmount(() => {
  if (timer)
    clearTimeout(timer)
})
</script>

<template>
  <span
    data-notification-bell
    class="inline-flex"
    :class="{ 'bell-bump': bump }"
    aria-hidden="true"
  >
    <span class="i-carbon-notification" />
  </span>
</template>

<style scoped>
.bell-bump {
  animation: bell-bump 0.55s ease;
  transform-origin: 50% 0;
}

@keyframes bell-bump {
  20% {
    transform: scale(1.45) rotate(-16deg);
  }
  45% {
    transform: scale(1.15) rotate(12deg);
  }
  70% {
    transform: scale(1.05) rotate(-6deg);
  }
}
</style>
