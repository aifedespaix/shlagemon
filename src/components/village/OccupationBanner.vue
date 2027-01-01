<script setup lang="ts">
import type { Occupation } from '~/data/villageOccupation'
import { OCCUPATION_POSTERS } from '~/data/villageOccupation'

/**
 * Le bandeau d'un village occupé : les fascistes du coin (un appui, une insulte),
 * le slogan du moment, et la porte vers le raid une fois le Village F connu.
 */
const props = defineProps<{ occupation: Occupation }>()
const speaker = defineModel<string>('speaker', { default: '' })

const { t } = useI18n()
const panel = useMainPanelStore()
const villageF = useVillageFStore()
const arena = useArenaStore()

// Le slogan change à chaque visite.
const slogan = OCCUPATION_POSTERS[Math.floor(Math.random() * OCCUPATION_POSTERS.length)]
const faces = computed(() => [props.occupation.chief, ...props.occupation.thugs])
const town = computed(() => t(`components.panel.VillageF.tab.${props.occupation.mission}`))
/** Le raid s'ouvrira sur ce village-ci. */
function liberate() {
  villageF.focus = props.occupation.mission
  panel.showVillageF()
}
const speaking = computed(() => faces.value.find(f => f.id === speaker.value))
const { start, stop } = useTimeoutFn(() => (speaker.value = ''), 6000, { immediate: false })
watch(speaker, (id) => {
  stop()
  if (id)
    start()
}, { immediate: true })

function talk(id: string) {
  speaker.value = speaker.value === id
    ? ''
    : id
}
</script>

<template>
  <div class="occupied" data-test="village-occupied">
    <div class="occupied__top">
      <b class="occupied__title">{{ t('data.villageOccupation.banner') }}</b>
      <div class="occupied__faces">
        <button
          v-for="f in faces"
          :key="f.id"
          type="button"
          class="occupied__face"
          :class="{ 'is-on': speaker === f.id }"
          :aria-label="f.name"
          :aria-pressed="speaker === f.id"
          @click="talk(f.id)"
        >
          <CharacterImage :id="f.id" :icon="f.icon" alt="" />
        </button>
      </div>
      <UiButton
        v-if="villageF.found"
        variant="plain"
        tone="boss"
        size="sm"
        native-type="button"
        class="min-h-11 flex-none"
        :disabled="arena.inBattle"
        data-test="village-free"
        @click="liberate"
      >
        {{ t('data.villageOccupation.free') }}
      </UiButton>
    </div>
    <!-- Deux lignes réservées : l'insulte prend la place du slogan sans rien pousser. -->
    <p class="occupied__say" aria-live="polite">
      <span v-if="speaking">
        <b>{{ speaking.name }} :</b> {{ t(`data.villageOccupation.thug.${speaking.id}`) }}
      </span>
      <span v-else class="occupied__slogan">{{ t(`data.villageOccupation.poster.${slogan}.title`, { town }) }}</span>
    </p>
  </div>
</template>

<style scoped>
.occupied {
  flex: none;
  width: 100%;
  max-width: 48rem;
  margin: 0 auto;
  padding: 0.25rem 0.5rem;
  border: 3px solid #15131c;
  border-radius: 0.75rem;
  background: #b3121f;
  color: #fff7e6;
}
.occupied__top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.occupied__title {
  flex: 1;
  min-width: 0;
  font:
    400 1.125rem/1 'Shlag Poster',
    Impact,
    sans-serif;
  text-transform: uppercase;
}
.occupied__faces {
  display: flex;
  gap: 0.25rem;
}
.occupied__face {
  width: 2.5rem;
  height: 2.5rem;
  overflow: hidden;
  border: 2px solid #15131c;
  border-radius: 9999px;
  background: #fff7e6;
  cursor: pointer;
}
.occupied__face.is-on {
  border-color: #ffd23f;
}
.occupied__face:focus-visible {
  outline: 3px solid #fff;
}
.occupied__say {
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 2.625rem;
  margin-top: 0.125rem;
  overflow-y: auto;
  font-size: 0.75rem;
  line-height: 1.15;
  text-align: center;
  text-wrap: balance;
}
.occupied__slogan {
  font-weight: 800;
  text-transform: uppercase;
}
</style>
