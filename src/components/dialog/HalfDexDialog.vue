<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { profMerdant } from '~/data/characters/prof-merdant'

const emit = defineEmits<{ (e: 'done', id: string): void }>()
const multiExp = useMultiExpStore()
const { t } = useI18n()

const dialogTree = computed<DialogNode[]>(() => [
  {
    id: 'step1',
    text: t('components.dialog.HalfDexDialog.steps.step1.text'),
    responses: [
      {
        label: t('components.dialog.HalfDexDialog.steps.step1.responses.next'),
        nextId: 'step2',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step2',
    text: multiExp.unlocked
      ? t('components.dialog.HalfDexDialog.steps.step2.unlocked', { name: profMerdant.name })
      : t('components.dialog.HalfDexDialog.steps.step2.locked', { name: profMerdant.name }),
    responses: [
      {
        label: t('components.dialog.HalfDexDialog.steps.step2.responses.back'),
        nextId: 'step1',
        type: 'danger',
      },
      {
        label: t('components.dialog.HalfDexDialog.steps.step2.responses.valid'),
        type: 'valid',
        action: () => emit('done', 'halfDex'),
      },
    ],
  },
])
</script>

<template>
  <DialogBox
    :character="profMerdant"
    :dialog-tree="dialogTree"
  />
</template>
