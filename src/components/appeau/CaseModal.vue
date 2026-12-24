<script setup lang="ts">
import { appeaux, maxCharges, SPACE_APPEAU } from '~/data/appeaux'

/**
 * L'étui à appeaux, à consulter en route : ce qui sonne et le chemin de la
 * Palombière, seul endroit où l'on active ou range un appeau.
 */
const modal = useAppeauModalStore()
const appeau = useAppeauStore()
const panel = useMainPanelStore()
const zone = useZoneStore()
const { t } = useI18n()

const k = 'components.appeau.CaseModal'

const current = computed(() => {
  const index = appeau.active
  if (index === null)
    return null
  const a = appeaux[index]
  return {
    index,
    name: index === SPACE_APPEAU
      ? t(`${k}.grand`)
      : t(`data.appeaux.${a.id}.name`),
    levels: index === SPACE_APPEAU
      ? t(`${k}.exact`, {
          n: Math.min(appeau.grandLevel, appeau.levelCap),
        })
      : t(`${k}.levels`, { min: a.min, max: a.max }),
    charges: t(`${k}.charges`, {
      n: appeau.charges[index],
      max: maxCharges(index),
    }),
  }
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
      <div v-if="current" class="flex items-center gap-3">
        <AppeauIcon :index="current.index" class="h-14 w-14" />
        <div class="min-w-0 flex flex-col leading-tight">
          <b>{{ current.name }}</b>
          <span class="text-xs op-70">{{ current.levels }} · {{ current.charges }}</span>
        </div>
      </div>
      <p v-else class="m-0 text-sm font-bold">
        {{ t(`${k}.silent`) }}
      </p>
      <p class="m-0 text-xs op-70">
        {{ t(`${k}.help`) }}
      </p>
    </div>
    <template #footer>
      <UiButton variant="plain" native-type="button" block @click="goHide">
        {{ t(`${k}.go`) }}
      </UiButton>
    </template>
  </UiModal>
</template>
