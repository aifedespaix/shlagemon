<script setup lang="ts">
import type { ButtonTone, ButtonType, ButtonVariantName } from '~/type/button'
import type { Character } from '~/type/character'
import type { DialogNode, DialogResponse } from '~/type/dialog'
import { getCharacterTrack, getZoneTrack } from '~/data/music'

/**
 * Props for {@link DialogBox}. Handles dialog tree and music behavior.
 */
const { dialogTree, character, orientation, exitTrack, keepMusicOnExit, playCharacterTrack, track }
  = withDefaults(defineProps<{
    dialogTree: DialogNode[]
    character: Character
    orientation?: 'row' | 'col'
    /** Track to play when the dialog closes. If omitted, the zone track is used. */
    exitTrack?: string
    /**
     * If true, the currently playing music continues when the dialog closes.
     * Useful when a following scene should keep the character track.
     */
    keepMusicOnExit?: boolean
    /**
     * Whether the character's music should play when the dialog opens.
     * Defaults to true to preserve existing behavior.
     */
    playCharacterTrack?: boolean
    /** Music of this scene, instead of the character's own theme. */
    track?: string
  }>(), {
    orientation: 'row',
    keepMusicOnExit: false,
    playCharacterTrack: true,
  })

const emit = defineEmits<{
  /** Une nouvelle réplique s'affiche. */
  node: [id: string]
}>()

const developer = useDeveloperStore()
const { t } = useI18n()

const buttonClass = computed(() =>
  orientation === 'col'
    ? 'w-full'
    : 'flex-1')

/**
 * Rôle de la réponse → rendu du bouton (une seule action « plain » par dialogue) :
 * valid / primary = confirmer, danger = perte, ghost = refuser, default = alternative.
 */
function responseStyle(type: ButtonType | undefined): { variant: ButtonVariantName, tone: ButtonTone } {
  switch (type) {
    case 'valid':
    case 'primary':
      return { variant: 'plain', tone: 'brand' }
    case 'danger':
      return { variant: 'plain', tone: 'danger' }
    case 'ghost':
      return { variant: 'ghost', tone: 'neutral' }
    default:
      return { variant: 'tonal', tone: 'neutral' }
  }
}

const currentNode = ref<DialogNode | undefined>()
const typingDone = ref(false)
const audio = useAudioStore()
const zone = useZoneStore()

/** Character speaking the current line: the node's speaker, or the main character. */
const speaker = computed<Character>(() => currentNode.value?.speaker ?? character)

const finishResponse = computed<DialogResponse | undefined>(() => {
  for (let nodeIndex = dialogTree.length - 1; nodeIndex >= 0; nodeIndex -= 1) {
    const node = dialogTree[nodeIndex]
    for (let responseIndex = node.responses.length - 1; responseIndex >= 0; responseIndex -= 1) {
      const response = node.responses[responseIndex]
      if (response.type === 'valid' && !response.nextId)
        return response
    }
  }
  return undefined
})

onMounted(() => {
  currentNode.value = dialogTree[0]
  if (track) {
    audio.fadeToMusic(track)
  }
  else if (playCharacterTrack) {
    const theme = getCharacterTrack(character.id)
    if (theme)
      audio.fadeToMusic(theme)
    else
      console.warn(`Missing music for character ${character.id}`)
  }
})

watch(currentNode, (node) => {
  typingDone.value = false
  if (node)
    emit('node', node.id)
})

onUnmounted(() => {
  if (keepMusicOnExit)
    return
  const next = exitTrack || getZoneTrack(zone.current.id, zone.current.type)
  if (next)
    audio.fadeToMusic(next)
})

function choose(r: DialogResponse) {
  const effect = r.type === 'danger' && r.nextId
    ? 'dialog-back'
    : 'confirm'
  audio.playSfx(effect)
  if (r.action)
    r.action()
  if (r.nextId) {
    currentNode.value = dialogTree.find(d => d.id === r.nextId)
    typingDone.value = false
  }
}

function skipDialog() {
  if (!finishResponse.value)
    return
  choose(finishResponse.value)
}
</script>

<template>
  <div class="relative h-full max-w-xl w-full flex flex-1 flex-col justify-center overflow-hidden">
    <UiButton
      v-if="developer.debug && finishResponse"
      v-tooltip.bottom="t('components.dialog.Box.debug.skip')"
      type="icon"
      size="xs"
      class="absolute right-2 top-2 z-10"
      :aria-label="t('components.dialog.Box.debug.skip')"
      :tabindex="0"
      @click="skipDialog"
    >
      <div class="i-carbon-flash" />
    </UiButton>
    <div class="grid grid-cols-3 max-h-80 flex-1 justify-center gap-2 rounded" md=" ">
      <div class="flex flex-1 flex-col justify-center gap-1">
        <div class="flex-1 basis-0 overflow-hidden">
          <AnomalyAura :active="speaker.aura">
            <CharacterImage :id="speaker.id" :alt="speaker.name" :icon="speaker.icon" class="object-contain" />
          </AnomalyAura>
        </div>
        <div class="p-1 text-center font-bold" aria-live="polite">
          {{ speaker.name }}
        </div>
      </div>

      <div class="col-span-2 flex flex-col justify-center gap-2">
        <div class="min-h-20 flex flex-col justify-center rounded-md bg-black/20 p-2">
          <UiTypingText
            v-if="currentNode"
            :text="currentNode.text"
            @finished="typingDone = true"
          />

          <!-- Contenu propre à une réplique (ex. l'interrupteur du labo) -->
          <slot name="extra" :node="currentNode" />

          <UiImageByBackground
            v-if="currentNode?.imageUrl"
            :src="currentNode.imageUrl"
            class="min-h-40 flex-1"
          />
        </div>
      </div>
    </div>

    <div class="flex justify-center gap-1 overflow-hidden p-2">
      <UiButton
        v-for="r in currentNode?.responses"
        :key="r.label"
        :variant="responseStyle(r.type).variant"
        :tone="responseStyle(r.type).tone"
        :class="[
          buttonClass,
          r.imageUrl && 'min-w-0 max-sm:h-auto max-sm:flex-col max-sm:px-1 max-sm:py-2 max-sm:text-sm',
          !typingDone && 'pointer-events-none select-none',
        ]"
        :disabled="!typingDone"
        :aria-hidden="!typingDone"
        :tabindex="typingDone ? undefined : -1"
        class="max-w-50vw"
        @click="choose(r)"
      >
        <img v-if="r.imageUrl" loading="lazy" decoding="async" :src="r.imageUrl" class="h-6 w-6 sm:mr-1" alt="">
        <span
          class="transition-[filter,opacity] duration-300 motion-reduce:transition-none"
          :class="!typingDone && 'opacity-40 blur-sm motion-reduce:blur-none motion-reduce:opacity-0'"
        >
          {{ r.label }}
        </span>
      </UiButton>
    </div>
  </div>
</template>
