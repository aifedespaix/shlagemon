<script setup lang="ts">
/** « Y aller », grisé en « Tu y es » quand le joueur est déjà sur place. */
import type { QuestTarget } from '~/type/quest'

const props = withDefaults(defineProps<{
  target: QuestTarget
  king?: boolean
  size?: 'xs' | 'sm'
  variant?: 'plain' | 'tonal'
}>(), { size: 'xs', variant: 'tonal' })
const emit = defineEmits<{ (e: 'go'): void }>()
const { t } = useI18n()
const quests = useQuests()

const here = computed(() => quests.isHere(props.target, props.king))
const blocked = computed(() => here.value
  ? undefined
  : quests.goBlockedReason(props.target))

function go() {
  emit('go')
  quests.go(props.target, props.king)
}
</script>

<template>
  <UiButton :size="size" :variant="here ? 'tonal' : variant" :disabled="here || !!blocked" :aria-label="blocked" data-test="quest-go" @click="go">
    {{ t(here ? 'components.quest.Panel.youAreThere' : 'components.quest.Panel.go') }}
  </UiButton>
</template>
