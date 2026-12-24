<script setup lang="ts">
import type { AchievementCategory, AchievementDifficulty } from '~/utils/achievementMeta'
import { roomDecors, roomFrames, roomWalls } from '~/data/room'
import { PSEUDO_MAX_LENGTH } from '~/stores/player'

/**
 * La chambre vue de face : la plaque au nom du joueur, l'étagère à trophées et
 * les objets posés, chacun à sa place au mur ou au sol.
 */
export interface RoomTrophy {
  id: string
  name: string
  category: AchievementCategory
  difficulty: AchievementDifficulty
}

const props = defineProps<{
  trophies: RoomTrophy[]
  /** Nombre d'emplacements de l'étagère. */
  slots: number
  /** Message affiché sous l'étagère (trophée touché, choix verrouillé). */
  note: string
}>()
const emit = defineEmits<{ note: [text: string] }>()

const { t } = useI18n()
const room = useRoomStore()
const player = usePlayerStore()
const audio = useAudioStore()

const wallStyle = computed(() => roomWalls.find(w => w.id === room.wall)?.style)
const frameStyle = computed(() => roomFrames.find(f => f.id === room.frame)?.style)
/** La couronne, elle, se pose sur la plaque. */
const placed = computed(() => roomDecors.filter(d => d.id !== 'crown' && room.decors.includes(d.id)))
const empty = computed(() => Math.max(0, props.slots - props.trophies.length))

/** Grand écran : la chambre a de la place, les médailles aussi. */
const wide = useMediaQuery('(min-width: 640px)')
const medalSize = computed(() => wide.value
  ? 48
  : 32)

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
  <div class="scene" :style="wallStyle">
    <div class="wall">
      <div class="plate-row">
        <span v-if="room.decors.includes('crown')" class="crown i-game-icons:crown" aria-hidden="true" />
        <form v-if="editing" class="plate editing" @submit.prevent="save">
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
          <button type="submit" class="ok" :aria-label="t('components.room.Scene.save')" @pointerdown.prevent>
            <span class="i-carbon-checkmark" aria-hidden="true" />
          </button>
        </form>
        <button
          v-else
          type="button"
          class="plate border-[5px]"
          :class="[frameStyle, { unnamed: !player.pseudo }]"
          :aria-label="player.pseudo ? t('components.room.Scene.rename', { name: player.pseudo }) : t('components.room.Scene.choose')"
          data-testid="room-name"
          @click="edit"
        >
          <span class="who">
            <b>{{ player.pseudo || t('components.room.Scene.choose') }}</b>
            <small>{{ t(`components.room.Modal.titles.${room.title}`) }}</small>
          </span>
          <span class="i-carbon-edit pen" aria-hidden="true" />
        </button>
      </div>

      <ul class="shelves" :aria-label="t('components.room.Scene.shelf')">
        <li v-for="trophy in trophies" :key="trophy.id">
          <button type="button" :aria-label="trophy.name" @click="emit('note', trophy.name)">
            <AchievementMedal :category="trophy.category" :difficulty="trophy.difficulty" :size="medalSize" />
          </button>
        </li>
        <li v-for="i in empty" :key="`empty-${i}`" aria-hidden="true">
          <span class="hole" />
        </li>
      </ul>

      <p class="note" role="status">
        <span v-if="note || !trophies.length">{{ note || t('components.room.Scene.empty') }}</span>
      </p>
    </div>

    <div class="floor" />

    <TransitionGroup name="drop">
      <span
        v-for="decor in placed"
        :key="decor.id"
        class="decor"
        :class="[decor.icon, `decor-${decor.id}`]"
        aria-hidden="true"
      />
    </TransitionGroup>
  </div>
</template>

<style scoped>
.scene {
  position: relative;
  display: flex;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  border-radius: 1rem;
  color: #111827;
}
:global(html.dark .scene) {
  filter: brightness(0.85);
}
.wall {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 0.25rem;
  padding: 0 0.5rem;
}
.floor {
  height: 3rem;
  flex: none;
  border-top: 6px solid #6b3f22;
  background: repeating-linear-gradient(90deg, #a96b3d 0 46px, #9a5f34 46px 48px);
}
.plate-row {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 4rem;
  padding-top: 0.75rem;
  align-items: center;
  justify-content: center;
}
.plate {
  display: flex;
  max-width: 68%;
  min-width: 9rem;
  min-height: 3.25rem;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-radius: 0.75rem;
  background: #fff;
  color: #111827;
  padding: 0.15rem 0.75rem;
}
button.plate {
  cursor: pointer;
}
.who {
  display: flex;
  min-width: 0;
  flex-direction: column;
  line-height: 1.15;
}
.who b {
  overflow: hidden;
  font-size: 1.05rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.who small {
  overflow: hidden;
  color: #4b5563;
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pen {
  flex: none;
  color: rgb(var(--brand-600));
}
.unnamed .who b {
  color: rgb(var(--brand-700));
  font-size: 0.9rem;
  white-space: normal;
}
.editing {
  width: 100%;
  max-width: 18rem;
  border: 3px solid rgb(var(--brand-500));
  padding: 0.15rem 0.15rem 0.15rem 0.6rem;
}
.editing input {
  min-width: 0;
  flex: 1;
  background: transparent;
  color: #111827;
  font-size: 1rem;
  font-weight: 700;
  outline: none;
}
.ok {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
  place-items: center;
  border-radius: 0.5rem;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  font-size: 1.25rem;
  cursor: pointer;
}
.shelves {
  display: grid;
  width: 100%;
  max-width: 22rem;
  margin: 0;
  padding: 0;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  list-style: none;
}
/* Chaque case porte son bout de planche : les rangées font deux étagères. */
.shelves li {
  display: flex;
  height: 2.5rem;
  align-items: flex-end;
  justify-content: center;
  border-bottom: 5px solid #6b3f22;
  padding-bottom: 1px;
}
.shelves button {
  cursor: pointer;
}
.hole {
  width: 1.75rem;
  height: 1.75rem;
  margin-bottom: 3px;
  border: 2px dashed rgb(17 24 39 / 0.25);
  border-radius: 50%;
}
.note {
  display: flex;
  min-height: 1.5rem;
  align-items: center;
  margin: 0;
  text-align: center;
}
.note span {
  border-radius: 999px;
  background: rgb(255 255 255 / 0.9);
  padding: 0 0.6rem;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.5rem;
}

.crown {
  position: absolute;
  top: -0.4rem;
  left: calc(50% - 0.75rem);
  z-index: 1;
  font-size: 1.5rem;
  color: #d97706;
  pointer-events: none;
}

/* Chaque objet a sa place. */
.decor {
  position: absolute;
  pointer-events: none;
}
.decor-poster {
  top: 0.75rem;
  left: 0.6rem;
  font-size: 2.75rem;
  color: #be123c;
}
.decor-disco {
  top: 0.75rem;
  right: 0.6rem;
  font-size: 2.75rem;
  color: #0e7490;
}
.decor-plant {
  bottom: 1.25rem;
  left: 0.75rem;
  font-size: 3.25rem;
  color: #166534;
}
.decor-pizza {
  bottom: 0.35rem;
  left: 40%;
  font-size: 2.25rem;
  color: #fde047;
}
.decor-toilet {
  right: 0.75rem;
  bottom: 1rem;
  font-size: 3.5rem;
  color: #fff;
}
@media (min-width: 640px) {
  .wall {
    justify-content: center;
    gap: 1rem;
  }
  .floor {
    height: 6.5rem;
  }
  .plate {
    max-width: 90%;
    min-height: 4.25rem;
    padding: 0.25rem 1.25rem;
  }
  .who b {
    font-size: 1.5rem;
  }
  .who small {
    font-size: 0.9rem;
  }
  .shelves {
    max-width: 26rem;
    row-gap: 0.75rem;
  }
  .shelves li {
    height: 3.75rem;
    border-bottom-width: 7px;
  }
  .hole {
    width: 2.5rem;
    height: 2.5rem;
  }
  .note span {
    font-size: 0.85rem;
  }
  .crown {
    top: -0.9rem;
    left: calc(50% - 1.25rem);
    font-size: 2.5rem;
  }
  .decor-poster,
  .decor-disco {
    top: 1rem;
    font-size: 4rem;
  }
  .decor-plant {
    bottom: 2.5rem;
    font-size: 6rem;
  }
  .decor-pizza {
    bottom: 1rem;
    font-size: 4rem;
  }
  .decor-toilet {
    bottom: 2rem;
    font-size: 6rem;
  }
}

.decor-lavalamp {
  right: 3.75rem;
  bottom: 0.75rem;
  font-size: 2.25rem;
  color: #c026d3;
}
.decor-slot {
  bottom: 0.75rem;
  left: 17%;
  font-size: 2.5rem;
  color: #dc2626;
}
.decor-jacuzzi {
  bottom: 0.25rem;
  left: 52%;
  font-size: 3rem;
  color: #0891b2;
}
@media (min-width: 640px) {
  /* Grand écran : le mur sous les étagères est libre, la lampe a sa tablette. */
  .decor-lavalamp {
    right: 1.5rem;
    bottom: 9rem;
    border-bottom: 6px solid #6b3f22;
    font-size: 4rem;
  }
  .decor-slot,
  .decor-jacuzzi {
    bottom: 1.5rem;
    font-size: 5rem;
  }
  .decor-slot {
    left: 22%;
  }
  .decor-jacuzzi {
    left: 55%;
  }
}

.drop-enter-active,
.drop-leave-active {
  transition:
    transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 0.2s;
}
.drop-enter-from,
.drop-leave-to {
  transform: translateY(-1.5rem) scale(0.4);
  opacity: 0;
}
</style>

<style>
.room-disco {
  display: inline-block;
  width: 1em;
  height: 1em;
  flex: none;
  border-radius: 50%;
  background:
    repeating-linear-gradient(0deg, transparent 0 0.17em, rgb(15 23 42 / 0.45) 0.17em 0.2em),
    repeating-linear-gradient(90deg, transparent 0 0.17em, rgb(15 23 42 / 0.45) 0.17em 0.2em),
    radial-gradient(circle at 35% 30%, #fff, #a5b4fc 35%, #475569);
}
</style>
