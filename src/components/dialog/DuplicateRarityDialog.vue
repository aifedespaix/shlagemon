<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { profMerdant } from '~/data/characters/prof-merdant'
import { superShlageball } from '~/data/items/shlageball'

const emit = defineEmits(['done'])
const { t } = useI18n()
const inventory = useInventoryStore()
const dex = useShlagedexStore()
const gameState = useGameStateStore()

const starterName = computed(() => {
  const id = gameState.starterId
  if (!id)
    return ''
  const mon = dex.shlagemons.find(m => m.base.id === id)
  return mon
    ? t(mon.base.name)
    : ''
})

const LAST = 3
const dialogTree = computed<DialogNode[]>(() => Array.from({ length: LAST }, (_, i) => {
  const n = i + 1
  const key = `components.dialog.DuplicateRarityDialog.steps.step${n}`
  const responses: DialogNode['responses'] = []
  if (n > 1) {
    responses.push({
      label: t(`${key}.responses.back`),
      nextId: `step${n - 1}`,
      type: 'danger',
    })
  }
  if (n < LAST) {
    responses.push({
      label: t(`${key}.responses.next`),
      nextId: `step${n + 1}`,
      type: 'primary',
    })
  }
  else {
    responses.push({
      label: t(`${key}.responses.valid`),
      type: 'valid',
      action: () => {
        inventory.add(superShlageball.id, 1, { toast: true })
        emit('done', 'rarityIntro')
      },
    })
  }
  return {
    id: `step${n}`,
    text: t(`${key}.text`, { starter: starterName.value }),
    responses,
  }
}))
</script>

<template>
  <DialogBox
    :character="profMerdant"
    :dialog-tree="dialogTree"
  />
</template>
