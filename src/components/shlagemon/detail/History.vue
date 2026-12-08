<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Première capture et nombre d'exemplaires obtenus. */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const captureDate = computed(() => new Date(props.mon.captureDate).toLocaleDateString())
</script>

<template>
  <ShlagemonDetailBlock :title="t('components.shlagemon.Detail.history')">
    <dl class="grid grid-cols-2 gap-2 text-sm">
      <div>
        <dt class="text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.shlagemon.Detail.firstCatchLabel') }}
        </dt>
        <dd class="font-semibold">
          {{ captureDate }}
        </dd>
      </div>
      <div>
        <dt class="text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.shlagemon.Detail.obtainedLabel') }}
        </dt>
        <dd class="font-semibold tabular-nums">
          {{ t('components.shlagemon.Detail.obtainedTimes', { count: mon.captureCount }) }}
        </dd>
      </div>
    </dl>
  </ShlagemonDetailBlock>
</template>
