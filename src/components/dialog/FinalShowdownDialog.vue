<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { CONTAMINATED_MERDANT_TRACK, contaminatedMerdant } from '~/data/characters/prof-merdant'
import { toast } from '~/modules/toast'
import { openAction } from '~/utils/notificationActions'

/** Merdant, pris tout entier par la maladie : l'annonce du combat final. */
const emit = defineEmits<{
  (e: 'done', id: string): void
}>()

const anomaly = useAnomalyStore()
const quests = useQuestsStore()
const { t } = useI18n()

const STEPS = 5

/** L'annonce ouvre la quête « La dernière colonne » et la met en avant. */
function accept() {
  anomaly.revealFinal()
  quests.selected = 'main'
  quests.tab = 'quests'
  toast(t('components.dialog.FinalShowdownDialog.newQuest'), {
    category: 'achievement',
    level: 1,
    action: openAction('achievements'),
  })
  emit('done', 'finalShowdown')
}

const dialogTree = computed<DialogNode[]>(() => Array.from({ length: STEPS }, (_, i) => {
  const key = `components.dialog.FinalShowdownDialog.step${i + 1}`
  const last = i === STEPS - 1
  return {
    id: `step${i + 1}`,
    text: t(`${key}.text`),
    responses: [
      {
        label: t(`${key}.reply`),
        ...(last
          ? {
              type: 'valid' as const,
              action: accept,
            }
          : {
              type: 'primary' as const,
              nextId: `step${i + 2}`,
            }),
      },
    ],
  }
}))
</script>

<template>
  <DialogBox
    :character="contaminatedMerdant"
    :track="CONTAMINATED_MERDANT_TRACK"
    :dialog-tree="dialogTree"
  />
</template>
