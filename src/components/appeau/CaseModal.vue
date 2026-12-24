<script setup lang="ts">
import { appeaux, maxCharges, SPACE_APPEAU, WINS_PER_CHARGE } from '~/data/appeaux'

/**
 * L'étui à appeaux, en route : activer ou ranger ses sifflets et voir ce qu'il
 * leur reste. La Palombière sert aux épreuves et au récapitulatif.
 */
const modal = useAppeauModalStore()
const appeau = useAppeauStore()
const panel = useMainPanelStore()
const zone = useZoneStore()
const { t } = useI18n()

const k = 'components.appeau.CaseModal'

const level = computed(() => Math.min(appeau.grandLevel, appeau.levelCap))

const whistles = computed(() => Array.from({ length: SPACE_APPEAU + 1 }, (_, index) => index)
  .filter(i => i < appeau.tier || (i === SPACE_APPEAU && appeau.hasGrand))
  .map((index) => {
    const a = appeaux[index]
    const charges = appeau.charges[index]
    const active = appeau.active === index
    return {
      index,
      active,
      charges,
      max: maxCharges(index),
      color: a?.color ?? '#f59e0b',
      usable: appeau.canUse(index),
      name: a
        ? t(`data.appeaux.${a.id}.name`)
        : t(`${k}.grand`),
      levels: a
        ? t(`${k}.levels`, { min: a.min, max: a.max })
        : t(`${k}.exact`, { n: level.value }),
    }
  }))

/** Ce qu'il manque avant la prochaine charge (rien ne recharge tant qu'un appeau sonne). */
const recharge = computed(() => {
  if (whistles.value.every(w => w.charges >= w.max))
    return t(`${k}.full`)
  if (appeau.range)
    return t(`${k}.paused`)
  const n = WINS_PER_CHARGE - appeau.winsSinceCharge
  return t(`${k}.next`, { n }, n)
})

function goHide() {
  modal.close()
  if (zone.currentId === 'village-boule')
    panel.showPalombiere()
  else
    useQuests().go({ kind: 'poi', poi: 'palombiere' })
}
</script>

<template>
  <UiModal v-model="modal.isVisible" :title="t(`${k}.title`)" size="sm">
    <div class="flex flex-col gap-2">
      <p v-if="!whistles.length" class="m-0 text-sm">
        {{ t(`${k}.none`) }}
      </p>
      <template v-else>
        <p class="m-0 text-xs op-70" data-test="appeau-recharge">
          {{ recharge }}
        </p>
        <ul class="m-0 flex flex-col list-none gap-1.5 p-0">
          <li
            v-for="w in whistles"
            :key="w.index"
            class="flex flex-col gap-2 border-2 rounded-xl p-2"
            :class="w.active ? 'bg-gray-500/10' : 'border-gray-500/25'"
            :style="w.active ? { borderColor: w.color } : undefined"
          >
            <div class="flex items-center gap-2">
              <AppeauIcon :index="w.index" class="h-10 w-10 flex-none" :class="w.charges ? '' : 'op-45'" />
              <div class="min-w-0 flex flex-1 flex-col gap-1 leading-tight">
                <b class="text-sm">{{ w.name }}</b>
                <span class="text-xs op-70">{{ w.levels }} · {{ t(`${k}.charges`, { n: w.charges, max: w.max }) }}</span>
                <span v-if="!w.usable && w.charges" class="text-xs op-70">{{ t(`${k}.closed`) }}</span>
                <span class="h-1.5 overflow-hidden rounded-full bg-gray-500/25" aria-hidden="true">
                  <span class="block h-full" :style="{ width: `${w.charges / w.max * 100}%`, background: w.color }" />
                </span>
              </div>
              <UiButton
                :variant="w.active ? 'outline' : 'tonal'"
                :tone="w.active ? 'neutral' : 'brand'"
                size="sm"
                class="min-h-10 w-24 flex-none"
                native-type="button"
                :disabled="!w.active && !w.usable"
                :aria-pressed="w.active"
                :data-test="`appeau-case-toggle-${w.index}`"
                @click="appeau.use(w.active ? null : w.index)"
              >
                {{ t(w.active ? `${k}.putAway` : w.charges ? `${k}.activate` : `${k}.empty`) }}
              </UiButton>
            </div>
            <div v-if="w.index === SPACE_APPEAU" class="grid grid-cols-4 gap-1.5">
              <UiButton v-for="d in [-10, -1, 1, 10]" :key="d" variant="tonal" tone="neutral" size="sm" native-type="button" @click="appeau.setGrandLevel(level + d)">
                {{ d > 0 ? `+${d}` : d }}
              </UiButton>
            </div>
          </li>
        </ul>
      </template>
    </div>
    <template #footer>
      <UiButton variant="ghost" tone="neutral" native-type="button" block @click="goHide">
        {{ t(`${k}.go`) }}
      </UiButton>
    </template>
  </UiModal>
</template>
