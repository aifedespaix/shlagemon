<script setup lang="ts">
import type { RoomChoice } from '~/data/room'
import { getCharacterTrack } from '~/data/music'
import { isRoomChoiceOpen, roomDecors, roomFrameColors, roomFrames, roomTitles, roomWalls } from '~/data/room'
import { ROOM_FIXTURES } from '~/data/roomSpots'
import { PSEUDO_MAX_LENGTH } from '~/stores/player'
import { achievementMeta } from '~/utils/achievementMeta'

/**
 * Ma chambre, au QG du Village F : on y pose ses meubles où l'on veut, on
 * choisit son nom, son titre et la déco. La scène montre le résultat, les
 * onglets les choix, tous visibles avant d'être posés.
 */

const { t } = useI18n()
const { translate } = useTranslate()
const achievements = useAchievementsStore()
const room = useRoomStore()
const cosmetics = useCosmeticsStore()
const player = usePlayerStore()
const audio = useAudioStore()

/** Le thème d'aife accompagne la chambre, puis la musique d'avant revient. */
const ROOM_MUSIC = getCharacterTrack('aife')
let previousMusic: string | undefined

function leaveRoomMusic() {
  if (!ROOM_MUSIC || audio.currentTrack() !== ROOM_MUSIC)
    return
  if (previousMusic)
    audio.fadeToMusic(previousMusic)
  else
    audio.fadeOutMusic()
}

onMounted(() => {
  if (ROOM_MUSIC) {
    previousMusic = audio.currentTrack()
    audio.fadeToMusic(ROOM_MUSIC)
  }
})

onBeforeUnmount(leaveRoomMusic)

const SHELF_SIZE = 12
/** Les plus belles médailles d'abord. */
const trophies = computed(() => achievements.unlockedList
  .map(a => ({
    ...achievementMeta(a.id) ?? { category: 'misc' as const, difficulty: 1 as const },
    id: a.id,
    name: translate(a.title, a.titleParams),
    at: a.unlockedAt ?? 0,
  }))
  .sort((a, b) => b.difficulty - a.difficulty || b.at - a.at)
  .slice(0, SHELF_SIZE))

type Tab = 'title' | 'frame' | 'wall' | 'decor'
const tab = ref<Tab>('decor')
const tabs: { id: Tab, icon: string }[] = [
  { id: 'decor', icon: 'i-carbon-cube' },
  { id: 'wall', icon: 'i-carbon-paint-brush' },
  { id: 'title', icon: 'i-carbon-user-profile' },
  { id: 'frame', icon: 'i-carbon-crop' },
]
const catalog: Record<Tab, (RoomChoice & { style?: string, icon?: string })[]> = {
  title: roomTitles,
  frame: roomFrames,
  wall: roomWalls,
  decor: roomDecors,
}

const count = computed(() => achievements.unlockedList.length)
const isOpen = (choice: RoomChoice) => isRoomChoiceOpen(choice, achievements.unlockedList, cosmetics.owned)
const isSecret = (choice: RoomChoice) => choice.need >= 9999 && !choice.cosmetic

function isActive(id: string) {
  if (tab.value === 'decor')
    return room.decors.includes(id)
  return room[tab.value] === id
}

const selected = ref<string | null>(null)
/** Le tiroir des choix se range pour laisser toute la place à la chambre. */
const trayOpen = useLocalStorage('room-tray-open', true)
function openTab(id: Tab) {
  tab.value = id
  trayOpen.value = true
}
const note = ref('')
const { start: fadeNote, stop: keepNote } = useTimeoutFn(() => note.value = '', 2600, { immediate: false })
function say(text: string) {
  keepNote()
  note.value = text
  fadeNote()
}

function label(id: string) {
  return t(`components.room.View.${tab.value}s.${id}`)
}

function pick(choice: RoomChoice) {
  if (!isOpen(choice)) {
    if (choice.cosmetic) {
      say(t('components.room.View.fromBox', {
        choice: label(choice.id),
      }))
      return
    }
    say(isSecret(choice)
      ? t('components.room.View.missingSecret')
      : t('components.room.View.missing', {
          choice: label(choice.id),
          n: choice.need - count.value,
        }))
    return
  }
  note.value = ''
  audio.playSynthSfx('click')
  if (tab.value === 'decor') {
    room.toggleDecor(choice.id)
    selected.value = null
  }
  else {
    room[tab.value] = choice.id
  }
}

/** La couronne reste sur la plaque : elle ne se sélectionne pas. */
const movable = computed(() => !!selected.value && (ROOM_FIXTURES.includes(selected.value) || room.decors.includes(selected.value)))
const removable = computed(() => !!selected.value && !ROOM_FIXTURES.includes(selected.value))
const flippable = computed(() => !!selected.value && !['sign', 'shelf'].includes(selected.value))

function flip() {
  const id = selected.value!
  const spot = room.spotOf(id)
  room.move(id, { ...spot, flip: !spot.flip })
  audio.playSynthSfx('click')
}
function store() {
  room.toggleDecor(selected.value!)
  selected.value = null
  audio.playSynthSfx('click')
}
function tidy() {
  room.tidy()
  selected.value = null
  audio.playSynthSfx('click')
}

const editing = ref(false)
const draft = ref('')
const input = ref<HTMLInputElement | null>(null)
async function edit() {
  draft.value = player.pseudo
  editing.value = true
  await nextTick()
  input.value?.focus()
  input.value?.select()
}
/** Un champ vidé ne fait pas perdre le nom déjà choisi. */
function save() {
  if (!editing.value)
    return
  editing.value = false
  if (!draft.value.trim() || draft.value.trim() === player.pseudo)
    return
  player.rename(draft.value)
  audio.playSynthSfx('click')
}
</script>

<template>
  <div class="room-view">
    <div class="room">
      <div class="stage">
        <RoomScene v-model:selected="selected" class="scene-fill" :trophies="trophies" @note="say" />

        <!-- Une seule ligne, toujours à la même place : nom, actions ou message. -->
        <div class="bar">
          <form v-if="editing" class="name-form" @submit.prevent="save">
            <input
              ref="input"
              v-model="draft"
              type="text"
              :maxlength="PSEUDO_MAX_LENGTH"
              :aria-label="t('components.room.Scene.nameLabel')"
              :placeholder="t('components.room.Scene.nameLabel')"
              autocomplete="nickname"
              enterkeyhint="done"
              @keydown.esc.prevent.stop="editing = false"
              @blur="save"
            >
            <UiButton size="sm" variant="plain" native-type="submit" :aria-label="t('components.room.Scene.save')" @pointerdown.prevent>
              <span class="i-carbon-checkmark" aria-hidden="true" />
            </UiButton>
          </form>
          <template v-else-if="movable">
            <span class="bar-label" role="status">{{ note || t(`components.room.Scene.items.${selected}`) }}</span>
            <UiButton v-if="selected === 'sign'" size="sm" variant="tonal" native-type="button" data-testid="room-rename" @click="edit">
              <span class="i-carbon-edit" aria-hidden="true" />
              {{ t('components.room.Scene.changeName') }}
            </UiButton>
            <UiButton v-if="flippable" size="sm" variant="tonal" tone="neutral" native-type="button" data-testid="room-flip" @click="flip">
              <span class="i-carbon-reflect-horizontal" aria-hidden="true" />
              {{ t('components.room.Scene.flip') }}
            </UiButton>
            <UiButton v-if="removable" size="sm" variant="tonal" tone="neutral" native-type="button" data-testid="room-store" @click="store">
              <span class="i-carbon-archive" aria-hidden="true" />
              {{ t('components.room.Scene.store') }}
            </UiButton>
          </template>
          <template v-else>
            <span class="bar-label" role="status">{{ note || t(trophies.length ? 'components.room.Scene.hint' : 'components.room.Scene.empty') }}</span>
            <UiButton v-if="!player.pseudo" size="sm" variant="tonal" native-type="button" data-testid="room-rename" @click="edit">
              {{ t('components.room.Scene.choose') }}
            </UiButton>
            <UiButton v-else-if="Object.keys(room.spots).length" size="sm" variant="ghost" tone="neutral" native-type="button" @click="tidy">
              {{ t('components.room.Scene.tidy') }}
            </UiButton>
          </template>
        </div>
      </div>

      <div class="panel">
        <div class="tray-head">
          <div class="tabs" role="tablist">
            <button
              v-for="{ id, icon } in tabs"
              :key="id"
              type="button"
              role="tab"
              :aria-selected="trayOpen && tab === id"
              :class="trayOpen && tab === id ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300' : 'text-gray-600 dark:text-gray-400'"
              @click="openTab(id)"
            >
              <span :class="icon" class="shrink-0 text-base" aria-hidden="true" />
              {{ t(`components.room.View.tabs.${id}`) }}
            </button>
          </div>
          <button
            type="button"
            class="fold text-gray-600 dark:text-gray-400"
            :aria-expanded="trayOpen"
            :aria-label="t(trayOpen ? 'components.room.View.fold' : 'components.room.View.unfold')"
            data-testid="room-fold"
            @click="trayOpen = !trayOpen"
          >
            <span :class="trayOpen ? 'i-carbon-chevron-down' : 'i-carbon-chevron-up'" aria-hidden="true" />
          </button>
        </div>

        <ul v-show="trayOpen" class="choices" :class="`choices-${tab}`">
          <li v-for="choice in catalog[tab]" :key="`${tab}-${choice.id}`">
            <button
              type="button"
              class="choice border-gray-200 dark:border-gray-700"
              :class="{
                '!border-brand-500 bg-brand-500/10': isActive(choice.id),
                'locked bg-gray-50 dark:bg-white/5': !isOpen(choice),
              }"
              :aria-pressed="isActive(choice.id)"
              :aria-disabled="!isOpen(choice)"
              :aria-label="isOpen(choice) || !isSecret(choice) ? label(choice.id) : t('components.room.View.secret')"
              @click="pick(choice)"
            >
              <span v-if="tab === 'wall'" class="swatch" :style="choice.style" aria-hidden="true" />
              <span v-else-if="tab === 'frame'" class="mini" :style="{ borderColor: roomFrameColors[choice.id] }" aria-hidden="true">Aa</span>
              <RoomFurniture v-else-if="tab === 'decor'" :id="choice.id" class="thumb" />

              <span class="name">
                {{ isOpen(choice) || !isSecret(choice) ? label(choice.id) : t('components.room.View.secret') }}
              </span>

              <span v-if="!isOpen(choice)" class="lock">
                <span class="i-carbon-locked shrink-0" aria-hidden="true" />
                <template v-if="choice.cosmetic">{{ t('components.room.View.box') }}</template>
                <template v-else-if="!isSecret(choice)">{{ count }}/{{ choice.need }}</template>
              </span>
              <span v-if="isActive(choice.id)" class="check i-carbon-checkmark-filled text-brand-600 dark:text-brand-400" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* La chambre tient dans le panneau : aucune barre de défilement. */
.room-view {
  container-type: size;
  min-height: 0;
  flex: 1;
}
.room {
  display: flex;
  height: 100%;
  width: 100%;
  max-width: 72rem;
  margin: 0 auto;
  flex-direction: column;
  gap: 0.375rem;
}
.stage {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
}
.scene-fill {
  flex: 1;
}
.bar {
  display: flex;
  height: 2.75rem;
  flex: none;
  align-items: center;
  gap: 0.375rem;
}
.bar-label {
  padding-left: 0.5rem;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.2;
}
.name-form {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.375rem;
}
.name-form input {
  min-width: 0;
  height: 2.5rem;
  flex: 1;
  border: 2px solid rgb(var(--brand-500));
  border-radius: 0.5rem;
  background: transparent;
  padding: 0 0.6rem;
  font-size: 1rem;
  font-weight: 700;
  outline: none;
}
.panel {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 0.375rem;
}
.tray-head {
  display: flex;
  justify-content: center;
  gap: 0.25rem;
}
.tabs {
  display: flex;
  min-width: 0;
  flex: 1;
  gap: 0.25rem;
}
.tabs button,
.fold {
  display: flex;
  min-height: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.6rem;
  cursor: pointer;
}
.tabs button {
  min-width: 0;
  flex: 1;
  gap: 0.3rem;
  font-size: 0.8rem;
  font-weight: 700;
}
.fold {
  width: 2.5rem;
  flex: none;
  font-size: 1.1rem;
}
/* Même hauteur pour les quatre onglets : la chambre ne saute pas. */
.choices {
  display: grid;
  height: 9.25rem;
  margin: 0;
  padding: 0;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  grid-auto-rows: minmax(0, 1fr);
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 0.3rem;
  list-style: none;
}
.choices-title {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(3, minmax(0, 1fr));
}
.choices-frame {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.choices li {
  display: flex;
  min-width: 0;
  min-height: 0;
}
.choice {
  position: relative;
  display: flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1rem;
  overflow: hidden;
  border-width: 2px;
  border-style: solid;
  border-radius: 0.6rem;
  padding: 0.15rem;
  text-align: center;
  cursor: pointer;
}
.choice:active {
  transform: scale(0.96);
}
.locked > :not(.lock) {
  opacity: 0.4;
}
.thumb {
  width: 100%;
  min-height: 0;
  flex: 1;
}
.name {
  max-width: 100%;
  overflow: hidden;
  font-size: 0.66rem;
  font-weight: 700;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.choices-title .name {
  font-size: 0.7rem;
  white-space: normal;
}
.lock {
  display: flex;
  align-items: center;
  gap: 0.15rem;
  font-size: 0.62rem;
  line-height: 1;
}
.locked .thumb + .name {
  display: none;
}
.swatch {
  width: 100%;
  min-height: 0;
  flex: 1;
  border-radius: 0.4rem;
}
.mini {
  display: grid;
  width: 3rem;
  height: 2rem;
  place-items: center;
  border: 4px solid;
  border-radius: 0.5rem;
  background: #fff;
  color: #111827;
  font-size: 0.7rem;
  font-weight: 800;
}
.check {
  position: absolute;
  top: 0.1rem;
  right: 0.1rem;
  font-size: 0.85rem;
}
/* Panneau large et bas (PC) : les choix passent à droite. */
/* Grand écran : les choix tiennent sur une seule rangée, sous la chambre. */
@container (min-width: 34rem) {
  .tabs {
    flex: 0 1 30rem;
  }
  .choices {
    height: 6rem;
    grid-template-columns: repeat(9, minmax(0, 1fr));
    grid-template-rows: minmax(0, 1fr);
  }
  .choices-wall {
    grid-template-columns: repeat(5, minmax(0, 8rem));
    justify-content: center;
  }
  .choices-frame {
    grid-template-columns: repeat(7, minmax(0, 7rem));
    justify-content: center;
  }
  .choices-title {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
  }
  .choices-title .name {
    font-size: 0.65rem;
  }
}
@container (min-width: 34rem) and (max-height: 30rem) {
  .choices {
    height: 4.5rem;
  }
}
/* Petit téléphone : une seule rangée qui glisse, la chambre garde sa place. */
@container (max-width: 33.99rem) and (max-height: 30rem) {
  .choices {
    height: 4.25rem;
    grid-auto-flow: column;
    grid-auto-columns: 4.25rem;
    grid-template-columns: none;
    grid-template-rows: minmax(0, 1fr);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .choices-title {
    grid-auto-columns: 7.5rem;
  }
  .bar-label {
    font-size: 0.72rem;
  }
}
/* Très petit écran : les noms d'onglets d'abord, sans leurs icônes. */
@container (max-width: 21rem) {
  .tabs button span {
    display: none;
  }
}
</style>
