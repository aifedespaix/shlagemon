<script setup lang="ts">
import type { RoomChoice } from '~/data/room'
import { getCharacterTrack } from '~/data/music'
import { isRoomChoiceOpen, roomDecors, roomFrames, roomTitles, roomWalls } from '~/data/room'
import { achievementMeta } from '~/utils/achievementMeta'

/**
 * Ma chambre : on y choisit son nom, son titre et la déco. La scène montre le
 * résultat, les onglets les choix, tous visibles avant d'être posés.
 */
const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
const { translate } = useTranslate()
const achievements = useAchievementsStore()
const room = useRoomStore()
const cosmetics = useCosmeticsStore()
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

watch(open, (shown) => {
  if (!shown) {
    leaveRoomMusic()
  }
  else if (ROOM_MUSIC) {
    previousMusic = audio.currentTrack()
    audio.fadeToMusic(ROOM_MUSIC)
  }
}, { immediate: true })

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
const tab = ref<Tab>('title')
const tabs: { id: Tab, icon: string }[] = [
  { id: 'title', icon: 'i-carbon-user-profile' },
  { id: 'frame', icon: 'i-carbon-crop' },
  { id: 'wall', icon: 'i-carbon-paint-brush' },
  { id: 'decor', icon: 'i-carbon-cube' },
]
const catalog: Record<Tab, (RoomChoice & { style?: string, icon?: string })[]> = {
  title: roomTitles,
  frame: roomFrames,
  wall: roomWalls,
  decor: roomDecors,
}

/** Couleur de chaque objet dans sa tuile. */
const decorColor: Record<string, string> = {
  pizza: 'text-amber-500',
  plant: 'text-green-700 dark:text-green-500',
  poster: 'text-rose-600 dark:text-rose-400',
  disco: '',
  crown: 'text-amber-600 dark:text-amber-400',
  toilet: 'text-sky-600 dark:text-sky-400',
  lavalamp: 'text-fuchsia-600 dark:text-fuchsia-400',
  slot: 'text-red-600 dark:text-red-400',
  jacuzzi: 'text-cyan-600 dark:text-cyan-400',
}

const count = computed(() => achievements.unlockedList.length)
const isOpen = (choice: RoomChoice) => isRoomChoiceOpen(choice, achievements.unlockedList, cosmetics.owned)
const isSecret = (choice: RoomChoice) => choice.need >= 9999 && !choice.cosmetic

function isActive(id: string) {
  if (tab.value === 'decor')
    return room.decors.includes(id)
  return room[tab.value] === id
}

const note = ref('')
const { start: fadeNote, stop: keepNote } = useTimeoutFn(() => note.value = '', 2600, { immediate: false })
function say(text: string) {
  keepNote()
  note.value = text
  fadeNote()
}

function label(id: string) {
  return t(`components.room.Modal.${tab.value}s.${id}`)
}

function pick(choice: RoomChoice) {
  if (!isOpen(choice)) {
    if (choice.cosmetic) {
      say(t('components.room.Modal.fromBox', {
        choice: label(choice.id),
      }))
      return
    }
    say(isSecret(choice)
      ? t('components.room.Modal.missingSecret')
      : t('components.room.Modal.missing', {
          choice: label(choice.id),
          n: choice.need - count.value,
        }))
    return
  }
  note.value = ''
  audio.playSynthSfx('click')
  if (tab.value === 'decor')
    room.toggleDecor(choice.id)
  else
    room[tab.value] = choice.id
}
</script>

<template>
  <UiModal v-model="open" :title="t('components.room.Modal.title')" size="lg" fill>
    <div class="room">
      <RoomScene class="stage" :trophies="trophies" :slots="SHELF_SIZE" :note="note" @note="say" />

      <div class="panel">
        <div class="tabs" role="tablist">
          <button
            v-for="{ id, icon } in tabs"
            :key="id"
            type="button"
            role="tab"
            :aria-selected="tab === id"
            :class="tab === id ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300' : 'text-gray-600 dark:text-gray-400'"
            @click="tab = id"
          >
            <span :class="icon" class="text-base" aria-hidden="true" />
            {{ t(`components.room.Modal.tabs.${id}`) }}
          </button>
        </div>

        <ul class="choices tiny-scrollbar" :class="`choices-${tab}`">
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
              @click="pick(choice)"
            >
              <span v-if="tab === 'wall'" class="swatch" :style="choice.style" aria-hidden="true" />
              <span v-else-if="tab === 'frame'" class="mini border-4" :class="choice.style" aria-hidden="true">Aa</span>
              <span v-else-if="tab === 'decor'" :class="[choice.icon, decorColor[choice.id]]" class="text-3xl" aria-hidden="true" />

              <span class="name">
                {{ isOpen(choice) || !isSecret(choice) ? label(choice.id) : t('components.room.Modal.secret') }}
              </span>

              <span v-if="!isOpen(choice)" class="lock">
                <span class="i-carbon-locked shrink-0" aria-hidden="true" />
                <template v-if="choice.cosmetic">{{ t('components.room.Modal.box') }}</template>
                <template v-else-if="!isSecret(choice)">{{ t('components.room.Modal.need', { have: count, n: choice.need }) }}</template>
              </span>
              <span v-if="isActive(choice.id)" class="check i-carbon-checkmark-filled text-brand-600 dark:text-brand-400" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>
    </div>
  </UiModal>
</template>

<style scoped>
.room {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.5rem;
}
.stage {
  height: clamp(14.5rem, 46%, 20rem);
  flex: none;
}
.panel {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.5rem;
}
.tabs {
  display: flex;
  flex: none;
  gap: 0.25rem;
}
.tabs button {
  display: flex;
  min-width: 0;
  min-height: 2.75rem;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  border-radius: 0.6rem;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.choices {
  display: grid;
  min-height: 0;
  margin: 0;
  padding: 0;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: max-content;
  align-content: start;
  gap: 0.4rem;
  list-style: none;
  overflow-y: auto;
}
.choices-frame,
.choices-decor {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.choices li {
  display: flex;
}
.choice {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 3.25rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  border-width: 2px;
  border-style: solid;
  border-radius: 0.75rem;
  padding: 0.4rem 0.3rem;
  text-align: center;
  cursor: pointer;
}
.choice:active {
  transform: scale(0.97);
}
.locked > :not(.lock) {
  opacity: 0.45;
}
.name {
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.15;
}
.lock {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  font-size: 0.7rem;
  opacity: 0.8;
}
.swatch {
  width: 100%;
  height: 2.25rem;
  border-radius: 0.4rem;
}
.mini {
  display: grid;
  width: 3rem;
  height: 2rem;
  place-items: center;
  border-radius: 0.5rem;
  background: #fff;
  color: #111827;
  font-size: 0.75rem;
  font-weight: 800;
}
.check {
  position: absolute;
  top: 0.2rem;
  right: 0.2rem;
  font-size: 1rem;
}
@media (min-width: 640px) {
  .room {
    flex-direction: row;
    gap: 0.75rem;
  }
  .stage {
    height: auto;
    flex: 1 1 0;
    min-width: 0;
  }
  .panel {
    flex: 0 0 20rem;
  }
}
</style>
