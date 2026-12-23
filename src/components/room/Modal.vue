<script setup lang="ts">
import type { RoomChoice } from '~/data/room'
import { isRoomChoiceOpen, roomDecors, roomFrames, roomTitles, roomWalls } from '~/data/room'
import { achievementMeta } from '~/utils/achievementMeta'

/** Ma chambre : l'étagère à trophées, et de quoi la décorer. */
const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
const { translate } = useTranslate()
const achievements = useAchievementsStore()
const room = useRoomStore()
const player = usePlayerStore()

const SHELF_SIZE = 12
/** Les plus belles médailles d'abord. */
const trophies = computed(() => achievements.unlockedList
  .map(a => ({ ...a, meta: achievementMeta(a.id) ?? { category: 'misc' as const, difficulty: 1 as const } }))
  .sort((a, b) => b.meta.difficulty - a.meta.difficulty || (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0))
  .slice(0, SHELF_SIZE))

const isOpen = (choice: RoomChoice) => isRoomChoiceOpen(choice, achievements.unlockedList)
function hint(choice: RoomChoice) {
  return choice.need < 9999
    ? t('components.room.Modal.need', { n: choice.need })
    : t('components.room.Modal.secret')
}

const wallStyle = computed(() => roomWalls.find(w => w.id === room.wall)?.style)
const frameStyle = computed(() => roomFrames.find(f => f.id === room.frame)?.style)
const placed = computed(() => roomDecors.filter(d => room.decors.includes(d.id)))

const groups = computed(() => [
  {
    id: 'title',
    choices: roomTitles,
    active: (id: string) => room.title === id,
    pick: (id: string) => room.title = id,
  },
  {
    id: 'frame',
    choices: roomFrames,
    active: (id: string) => room.frame === id,
    pick: (id: string) => room.frame = id,
  },
  {
    id: 'wall',
    choices: roomWalls,
    active: (id: string) => room.wall === id,
    pick: (id: string) => room.wall = id,
  },
  {
    id: 'decor',
    choices: roomDecors,
    active: (id: string) => room.decors.includes(id),
    pick: room.toggleDecor,
  },
])
</script>

<template>
  <UiModal v-model="open" :title="t('components.room.Modal.title')" size="lg">
    <div class="flex flex-col gap-3 text-sm">
      <div class="flex shrink-0 flex-col gap-3 rounded-xl p-3" :style="wallStyle">
        <div class="self-center border-4 rounded-lg bg-white px-3 py-1 text-center text-gray-900" :class="frameStyle">
          <b class="block">{{ player.pseudo || t('components.room.Modal.anonymous') }}</b>
          <span class="text-xs">{{ t(`components.room.Modal.titles.${room.title}`) }}</span>
        </div>

        <ul class="grid grid-cols-6 gap-1 border-b-8 border-amber-900 pb-1" :aria-label="t('components.room.Modal.shelf')">
          <li v-for="trophy in trophies" :key="trophy.id" class="flex justify-center">
            <button v-tooltip="translate(trophy.title, trophy.titleParams)" type="button" :aria-label="translate(trophy.title, trophy.titleParams)">
              <AchievementMedal :category="trophy.meta.category" :difficulty="trophy.meta.difficulty" :size="36" />
            </button>
          </li>
        </ul>
        <p v-if="!trophies.length" class="rounded bg-white/80 p-2 text-center text-xs text-gray-700">
          {{ t('components.room.Modal.empty') }}
        </p>

        <div class="min-h-12 flex items-end justify-around rounded-b-lg bg-black/25 p-2 text-4xl text-white" aria-hidden="true">
          <span v-for="decor in placed" :key="decor.id" :class="decor.icon" />
        </div>
      </div>

      <section v-for="group in groups" :key="group.id">
        <h3 class="mb-1 font-bold">
          {{ t(`components.room.Modal.${group.id === 'title' ? 'titleGroup' : group.id}`) }}
        </h3>
        <div class="flex flex-wrap gap-1">
          <UiButton
            v-for="choice in group.choices"
            :key="choice.id"
            size="sm"
            :type="group.active(choice.id) ? 'primary' : 'default'"
            :variant="group.active(choice.id) ? 'solid' : 'outline'"
            :aria-pressed="group.active(choice.id)"
            :disabled="!isOpen(choice)"
            @click="group.pick(choice.id)"
          >
            <span v-if="!isOpen(choice)" class="i-carbon-locked" aria-hidden="true" />
            {{ isOpen(choice) ? t(`components.room.Modal.${group.id}s.${choice.id}`) : hint(choice) }}
          </UiButton>
        </div>
      </section>
    </div>
  </UiModal>
</template>
