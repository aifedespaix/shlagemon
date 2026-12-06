<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { profMerdant } from '~/data/characters/prof-merdant'
import { shlageball } from '~/data/items/shlageball'

const emit = defineEmits(['done'])
const inventory = useInventoryStore()
const { t } = useI18n()

const dialogTree = computed<DialogNode[]>(() => [
  {
    id: 'step1',
    text: t('components.dialog.Level5Dialog.steps.step1.text'),
    responses: [
      {
        label: t('components.dialog.Level5Dialog.steps.step1.responses.next'),
        nextId: 'step2',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step2',
    text: t('components.dialog.Level5Dialog.steps.step2.text'),
    responses: [
      {
        label: t('components.dialog.Level5Dialog.steps.step2.responses.back'),
        nextId: 'step1',
        type: 'danger',
      },
      {
        label: t('components.dialog.Level5Dialog.steps.step2.responses.next'),
        nextId: 'step3',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step3',
    text: t('components.dialog.Level5Dialog.steps.step3.text'),
    responses: [
      {
        label: t('components.dialog.Level5Dialog.steps.step3.responses.back'),
        nextId: 'step2',
        type: 'danger',
      },
      {
        label: t('components.dialog.Level5Dialog.steps.step3.responses.next'),
        nextId: 'step4',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step4',
    text: t('components.dialog.Level5Dialog.steps.step4.text'),
    responses: [
      {
        label: t('components.dialog.Level5Dialog.steps.step4.responses.back'),
        nextId: 'step3',
        type: 'danger',
      },
      {
        label: t('components.dialog.Level5Dialog.steps.step4.responses.next'),
        nextId: 'step5',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step5',
    text: t('components.dialog.Level5Dialog.steps.step5.text'),
    responses: [
      {
        label: t('components.dialog.Level5Dialog.steps.step5.responses.back'),
        nextId: 'step4',
        type: 'danger',
      },
      {
        label: t('components.dialog.Level5Dialog.steps.step5.responses.valid'),
        type: 'valid',
        action: () => {
          inventory.add(shlageball.id, 10, { toast: true })
          emit('done', 'level5')
        },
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
