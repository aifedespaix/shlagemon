<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { profMerdant } from '~/data/characters/prof-merdant'
import { PSY_PITY_THRESHOLD } from '~/stores/egg'

const emit = defineEmits<{ (e: 'done', id: string): void }>()
const { t } = useI18n()
const layout = useLayoutStore()

const dialogTree = computed<DialogNode[]>(() => [
  {
    id: 'step1',
    text: t('components.dialog.WemHintDialog.steps.step1.text'),
    responses: [
      {
        label: t('components.dialog.WemHintDialog.steps.step1.responses.next'),
        nextId: 'step2',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step2',
    text: t('components.dialog.WemHintDialog.steps.step2.text'),
    responses: [
      {
        label: t('components.dialog.WemHintDialog.steps.step2.responses.back'),
        nextId: 'step1',
        type: 'danger',
      },
      {
        label: t('components.dialog.WemHintDialog.steps.step2.responses.next'),
        nextId: 'step3',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step3',
    text: t('components.dialog.WemHintDialog.steps.step3.text', { count: PSY_PITY_THRESHOLD }),
    responses: [
      {
        label: t('components.dialog.WemHintDialog.steps.step3.responses.back'),
        nextId: 'step2',
        type: 'danger',
      },
      {
        label: t('components.dialog.WemHintDialog.steps.step3.responses.map'),
        type: 'primary',
        action: () => {
          layout.openMap()
          emit('done', 'wemHint')
        },
      },
      {
        label: t('components.dialog.WemHintDialog.steps.step3.responses.valid'),
        type: 'valid',
        action: () => emit('done', 'wemHint'),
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
