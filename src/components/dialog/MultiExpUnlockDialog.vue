<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { profMerdant } from '~/data/characters/prof-merdant'

/**
 * Introduces the Multi-EXP list when it unlocks (arena victory), or explains
 * the new system to players who held the former single-holder item.
 */
const emit = defineEmits<{ (e: 'done', id: string): void }>()
const multiExp = useMultiExpStore()
const modal = useMultiExpModalStore()
const { t } = useI18n()

const prefix = 'components.dialog.MultiExpUnlockDialog.steps'

function finish(openModal: boolean) {
  if (openModal)
    modal.open()
  emit('done', 'multiExpUnlock')
}

const dialogTree = computed<DialogNode[]>(() => [
  {
    id: 'step1',
    text: multiExp.legacyUnlocked
      ? t(`${prefix}.step1.legacy`)
      : t(`${prefix}.step1.text`, { name: profMerdant.name }),
    responses: [
      {
        label: t(`${prefix}.next`),
        nextId: 'step2',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step2',
    text: t(`${prefix}.step2.text`),
    responses: [
      {
        label: t(`${prefix}.back`),
        nextId: 'step1',
        type: 'danger',
      },
      {
        label: t(`${prefix}.next`),
        nextId: 'step3',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step3',
    text: t(`${prefix}.step3.text`, { slots: multiExp.slots, max: multiExp.maxSlots }),
    responses: [
      {
        label: t(`${prefix}.back`),
        nextId: 'step2',
        type: 'danger',
      },
      {
        label: t(`${prefix}.next`),
        nextId: 'step4',
        type: 'primary',
      },
    ],
  },
  {
    id: 'step4',
    text: t(`${prefix}.step4.text`),
    responses: [
      {
        label: t(`${prefix}.later`),
        type: 'danger',
        action: () => finish(false),
      },
      {
        label: t(`${prefix}.open`),
        type: 'valid',
        action: () => finish(true),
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
