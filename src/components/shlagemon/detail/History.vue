<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { describeCaptureOrigin } from '~/utils/captureOrigin'

/** Première capture et nombre d'exemplaires obtenus. */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const zones = useZoneStore()
const origin = computed(() => describeCaptureOrigin(props.mon, zones.zones))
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
          {{ t('components.shlagemon.Detail.obtainedTimes', { count: fmt(mon.captureCount) }) }}
        </dd>
      </div>
      <div class="col-span-2" data-test="capture-origin">
        <dt class="text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.shlagemon.Detail.originLabel') }}
        </dt>
        <dd class="flex items-start gap-1.5 font-semibold">
          <span :class="origin.kind === 'zone' ? 'i-carbon-location-filled' : origin.kind === 'unknown' ? 'i-carbon-help' : 'i-carbon-gift'" class="mt-0.5 shrink-0 text-gray-500 dark:text-gray-400" />
          <span v-if="origin.kind === 'zone'">
            {{ origin.formKey
              ? t('components.shlagemon.Detail.originEvolved', { form: t(origin.formKey), zone: t(origin.zoneName) })
              : t('components.shlagemon.Detail.originZone', { zone: t(origin.zoneName) }) }}
          </span>
          <span v-else-if="origin.kind === 'source'">
            {{ origin.formKey
              ? t('components.shlagemon.Detail.originEvolvedSource', { form: t(origin.formKey), source: t(`components.shlagemon.Detail.source.${origin.source}`) })
              : t(`components.shlagemon.Detail.source.${origin.source}`) }}
          </span>
          <span v-else>{{ t('components.shlagemon.Detail.originUnknown') }}</span>
        </dd>
      </div>
    </dl>
  </ShlagemonDetailBlock>
</template>
