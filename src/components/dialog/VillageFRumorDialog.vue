<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { CONTAMINATED_MERDANT_TRACK, contaminatedMerdant, profMerdant } from '~/data/characters/prof-merdant'

/**
 * Après quelques combats, Merdant rapporte une bouteille : la recherche de
 * l'île commence là, sans avoir été annoncée.
 */
const emit = defineEmits<{
  (e: 'done', id: string): void
}>()

const anomaly = useAnomalyStore()
const panel = useMainPanelStore()
const { t } = useI18n()

/** Guéri après l'épreuve finale, il revouvoie. */
const cured = anomaly.bossDefeated
const STEPS = 3

function finish(tune: boolean) {
  emit('done', 'villageFRumor')
  if (tune)
    panel.showVillageF()
}

const dialogTree = computed<DialogNode[]>(() => Array.from({ length: STEPS }, (_, i) => {
  const key = `components.dialog.VillageFRumorDialog.${cured ? 'cured' : 'sick'}.step${i + 1}`
  const last = i === STEPS - 1
  return {
    id: `step${i + 1}`,
    text: t(`${key}.text`),
    responses: last
      ? [
          {
            label: t(`${key}.later`),
            type: 'primary' as const,
            action: () => finish(false),
          },
          {
            label: t(`${key}.reply`),
            type: 'valid' as const,
            action: () => finish(true),
          },
        ]
      : [
          {
            label: t(`${key}.reply`),
            type: 'primary' as const,
            nextId: `step${i + 2}`,
          },
        ],
  }
}))
</script>

<template>
  <DialogBox
    :character="cured ? profMerdant : contaminatedMerdant"
    :track="cured ? undefined : CONTAMINATED_MERDANT_TRACK"
    :dialog-tree="dialogTree"
  />
</template>
