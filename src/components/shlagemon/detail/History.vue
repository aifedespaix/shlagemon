<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { describeCaptureOrigin } from '~/utils/captureOrigin'
import { closeOpenDialogs } from '~/utils/dialogs'
import { actionBlockedReason, travelToZoneAction } from '~/utils/notificationActions'

/**
 * Première capture et nombre d'exemplaires obtenus. Quand la zone de capture est
 * connue, c'est un bouton : la fiche se ferme et on voyage jusqu'à cette zone.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const zones = useZoneStore()
const origin = computed(() => describeCaptureOrigin(props.mon, zones.zones))
const captureDate = computed(() => new Date(props.mon.captureDate).toLocaleDateString())
const originText = computed(() => {
  const view = origin.value
  if (view.kind === 'zone') {
    return view.formKey
      ? t('components.shlagemon.Detail.originEvolved', {
          form: t(view.formKey),
          zone: t(view.zoneName),
        })
      : t('components.shlagemon.Detail.originZone', {
          zone: t(view.zoneName),
        })
  }
  if (view.kind === 'source') {
    const source = t(`components.shlagemon.Detail.source.${view.source}`)
    return view.formKey
      ? t('components.shlagemon.Detail.originEvolvedSource', {
          form: t(view.formKey),
          source,
        })
      : source
  }
  return t('components.shlagemon.Detail.originUnknown')
})

const layout = useLayoutStore()
const shortcut = useKingShortcutStore()
const zoneId = computed(() => origin.value.kind === 'zone'
  ? props.mon.captureOrigin?.zoneId
  : undefined)
const isHere = computed(() => zoneId.value === zones.currentId)
/** Pourquoi le voyage est impossible pour l'instant (combat, zone fermée…). */
const blocked = computed(() => zoneId.value
  ? actionBlockedReason(travelToZoneAction(zoneId.value))
  : undefined)

function goToOrigin() {
  if (!zoneId.value || blocked.value)
    return
  const target = zoneId.value
  // La fiche (et ce qui est ouvert dessous) laisse la place au jeu avant le trajet.
  closeOpenDialogs()
  layout.backToGame()
  shortcut.goTo(target)
}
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
        <dd v-if="zoneId" class="mt-1">
          <button
            type="button"
            class="min-h-11 w-full flex items-center gap-2 border border-gray-300 rounded-xl px-3 py-2 text-left font-semibold transition-colors disabled:cursor-not-allowed dark:border-white/15 disabled:border-dashed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-brand enabled:active:bg-brand/20 enabled:hover:bg-brand/10"
            :disabled="!!blocked"
            data-test="capture-origin-go"
            @click="goToOrigin"
          >
            <span class="i-carbon-location-filled shrink-0 text-brand-ink" aria-hidden="true" />
            <span class="min-w-0 flex-1">{{ originText }}</span>
            <span class="shrink-0 text-xs text-brand-ink">{{ isHere ? t('components.shlagemon.Detail.originHere') : t('components.shlagemon.Detail.originGo') }}</span>
            <span class="i-carbon-chevron-right shrink-0 text-brand-ink" aria-hidden="true" />
          </button>
          <p v-if="blocked" class="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {{ blocked }}
          </p>
        </dd>
        <dd v-else class="flex items-start gap-1.5 font-semibold">
          <span :class="origin.kind === 'unknown' ? 'i-carbon-help' : 'i-carbon-gift'" class="mt-0.5 shrink-0 text-gray-500 dark:text-gray-400" />
          <span>{{ originText }}</span>
        </dd>
      </div>
    </dl>
  </ShlagemonDetailBlock>
</template>
