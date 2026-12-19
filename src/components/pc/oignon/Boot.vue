<script setup lang="ts">
/**
 * Connexion d'Oignon : un circuit de trois relais se construit avant que le
 * site s'ouvre. La première fois c'est long, ensuite c'est court.
 */
const props = defineProps<{ quick: boolean }>()
const emit = defineEmits<{ ready: [] }>()

const { t } = useI18n()
const reducedMotion = useReducedMotion()
const step = ref(0)
const nodes = ['you', 'nl', 'bg', 'vdg', 'site'] as const
const STEPS = nodes.length - 1

onMounted(() => {
  const each = reducedMotion.value || props.quick
    ? 260
    : 950
  const timer = setInterval(() => {
    step.value++
    if (step.value >= STEPS) {
      clearInterval(timer)
      setTimeout(emit, each * 0.7, 'ready')
    }
  }, each)
  onBeforeUnmount(() => clearInterval(timer))
})
</script>

<template>
  <div class="h-full flex items-center justify-center bg-[#1b1022] p-5 text-[#e8dcf0]">
    <div class="max-w-md w-full">
      <div class="text-base font-bold">
        {{ t('components.pc.Oignon.boot.title') }}
      </div>
      <div class="text-xs text-[#a98fbd]">
        {{ t('components.pc.Oignon.boot.subtitle') }}
      </div>
      <ol class="my-5 flex items-center text-xs">
        <template v-for="(node, i) in nodes" :key="node">
          <li class="min-w-0 border border-[#7d4698] rounded-lg px-2 py-1.5 text-center transition-colors duration-300" :class="i <= step ? 'bg-[#7d4698] text-white' : 'text-[#a98fbd]'">
            {{ t(`components.pc.Oignon.boot.node.${node}`) }}
          </li>
          <li v-if="i < nodes.length - 1" class="relative mx-0.5 h-0.5 min-w-3 flex-1 bg-[#4a2c5e]" aria-hidden="true">
            <span class="absolute inset-y-0 left-0 bg-[#b07dd0] transition-[width] duration-500" :style="{ width: i < step ? '100%' : '0' }" />
          </li>
        </template>
      </ol>
      <div class="h-1.5 overflow-hidden rounded bg-[#3a2349]">
        <div class="h-full bg-[#b07dd0] transition-[width] duration-300" :style="{ width: `${Math.min(100, step * 25 + 10)}%` }" />
      </div>
      <p class="mt-3 min-h-[1.2em] text-xs text-[#a98fbd] font-mono" role="status">
        {{ t(`components.pc.Oignon.boot.line${Math.min(step, 4)}`) }}
      </p>
    </div>
  </div>
</template>
