<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { profMerdant } from '~/data/characters/prof-merdant'

/** Merdant, pris tout entier par la maladie : l'annonce du combat final. */
const emit = defineEmits<{
  (e: 'done', id: string): void
}>()

const anomaly = useAnomalyStore()
const { t } = useI18n()

const STEPS = 4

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
              action: () => {
                anomaly.revealFinal()
                emit('done', 'finalShowdown')
              },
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
    :character="profMerdant"
    :dialog-tree="dialogTree"
  />
</template>
