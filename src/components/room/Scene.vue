<script setup lang="ts">
import type { RoomItem, RoomSpot } from '~/data/roomSpots'
import type { AchievementCategory, AchievementDifficulty } from '~/utils/achievementMeta'
import type { SynthSfxKind } from '~/utils/synthSfx'
import { roomFrameColors, roomWalls } from '~/data/room'
import { ROOM_FIXTURES, roomItems } from '~/data/roomSpots'

/**
 * La chambre vue de face. Chaque meuble se glisse où l'on veut : au mur pour ce
 * qui s'accroche, au sol pour le reste, le plus en avant cachant les autres.
 */
export interface RoomTrophy {
  id: string
  name: string
  category: AchievementCategory
  difficulty: AchievementDifficulty
}

defineProps<{ trophies: RoomTrophy[] }>()
const emit = defineEmits<{ note: [text: string] }>()
/** Meuble touché : la barre sous la scène propose ses actions. */
const selected = defineModel<string | null>('selected', { required: true })

const { t } = useI18n()
const room = useRoomStore()
const player = usePlayerStore()
const audio = useAudioStore()

const WALL_SHARE = 0.55
const scene = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(scene)
/** Les meubles grandissent avec la chambre, sans jamais devenir illisibles. */
const scale = computed(() => Math.min(1.9, Math.max(0.5, Math.min(width.value / 400, height.value / 320))))
const floorTop = computed(() => height.value * WALL_SHARE)

const wallStyle = computed(() => roomWalls.find(w => w.id === room.wall)?.style)
const frameColor = computed(() => roomFrameColors[room.frame] ?? 'transparent')
const shown = computed(() => roomItems.filter(i => ROOM_FIXTURES.includes(i.id) || room.decors.includes(i.id)))

/** Bornes du point d'ancrage : centre au mur, pieds au sol. */
function bounds(item: RoomItem) {
  const w = item.w * scale.value
  const h = item.h * scale.value
  const minX = w / 2
  const maxX = Math.max(minX, width.value - w / 2)
  if (item.zone === 'wall') {
    const minY = h / 2 + 2
    return {
      w,
      h,
      minX,
      maxX,
      minY,
      maxY: Math.max(minY, floorTop.value - h / 2),
    }
  }
  const minY = floorTop.value + 8
  return {
    w,
    h,
    minX,
    maxX,
    minY,
    maxY: Math.max(minY, height.value - 3),
  }
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k
function unlerp(a: number, b: number, v: number) {
  return b > a
    ? (v - a) / (b - a)
    : 0.5
}

const placed = computed(() => shown.value.map((item) => {
  const spot = room.spotOf(item.id)
  const b = bounds(item)
  const x = lerp(b.minX, b.maxX, spot.x)
  const y = lerp(b.minY, b.maxY, spot.y)
  const top = item.zone === 'wall'
    ? y - b.h / 2
    : y - b.h
  return {
    item,
    spot,
    style: {
      width: `${b.w}px`,
      height: `${b.h}px`,
      transform: `translate(${x - b.w / 2}px, ${top}px)`,
      zIndex: item.zone === 'wall'
        ? 1
        : 10 + Math.round(y),
    },
  }
}))

/** Ce que fait chaque meuble quand on s'en sert : rien de tout ça ne se sauvegarde. */
const on = reactive<Record<string, boolean>>({ lavalamp: true })
const taps = reactive<Record<string, number>>({})
const reels = ref(['7', '7', '7'])
const SYMBOLS = ['7', '★', '$', '♣']
const PIZZA_BITES = 3

const SOUNDS: Record<string, SynthSfxKind> = {
  window: 'click',
  bed: 'lootCard',
  pizza: 'lootTick',
  plant: 'whistleShort',
  poster: 'cardFlip',
  disco: 'lootSparkle',
  toilet: 'lootAll',
  lavalamp: 'click',
  slot: 'lootTally',
  jacuzzi: 'cry0',
}

function use(id: string) {
  const sound = SOUNDS[id]
  if (!sound)
    return emit('note', '')
  taps[id] = (taps[id] ?? 0) + 1
  on[id] = !on[id]
  let line = id
  let kind = sound
  if (id === 'bed' && !on.bed)
    line = 'bedUp'
  if (id === 'disco' || id === 'lavalamp' || id === 'jacuzzi')
    line = `${id}${on[id] ? 'On' : 'Off'}`
  if (id === 'pizza' && taps.pizza % (PIZZA_BITES + 1) === 0) {
    line = 'pizzaGone'
    kind = 'drinkBurp'
  }
  if (id === 'slot') {
    reels.value = reels.value.map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)])
    if (new Set(reels.value).size === 1) {
      line = 'slotWin'
      kind = 'lootCollect'
    }
  }
  audio.playSynthSfx(kind, 'village')
  emit('note', t(`components.room.Scene.use.${line}`))
}

const dragging = ref<string | null>(null)
let grab: { x: number, y: number, fromX: number, fromY: number, moved: boolean } | null = null

function onDown(event: PointerEvent, item: RoomItem, spot: RoomSpot) {
  if (event.button !== 0 || grab)
    return
  const b = bounds(item)
  grab = {
    x: event.clientX,
    y: event.clientY,
    fromX: lerp(b.minX, b.maxX, spot.x),
    fromY: lerp(b.minY, b.maxY, spot.y),
    moved: false,
  }
  dragging.value = item.id
  ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
}

function onMove(event: PointerEvent, item: RoomItem) {
  if (!grab || dragging.value !== item.id)
    return
  const dx = event.clientX - grab.x
  const dy = event.clientY - grab.y
  if (!grab.moved && Math.hypot(dx, dy) < 6)
    return
  grab.moved = true
  selected.value = item.id
  const b = bounds(item)
  room.move(item.id, {
    ...room.spotOf(item.id),
    x: unlerp(b.minX, b.maxX, grab.fromX + dx),
    y: unlerp(b.minY, b.maxY, grab.fromY + dy),
  })
}

function onUp(event: PointerEvent, item: RoomItem) {
  if (!grab || dragging.value !== item.id)
    return
  const tapped = !grab.moved && event.type === 'pointerup'
  grab = null
  dragging.value = null
  if (!tapped) {
    audio.playSynthSfx('click')
    return
  }
  // La capture du pointeur ramène la cible au meuble : on cherche sous le doigt.
  const trophy = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-trophy]')
  selected.value = item.id
  if (trophy)
    emit('note', trophy.dataset.trophy!)
  else
    use(item.id)
}

const STEP = 0.04
function onKey(event: KeyboardEvent, id: string) {
  const delta: Record<string, [number, number]> = {
    ArrowLeft: [-STEP, 0],
    ArrowRight: [STEP, 0],
    ArrowUp: [0, -STEP],
    ArrowDown: [0, STEP],
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    selected.value = id
    use(id)
    return
  }
  const d = delta[event.key]
  if (!d)
    return
  event.preventDefault()
  event.stopPropagation()
  const spot = room.spotOf(id)
  room.move(id, { ...spot, x: spot.x + d[0], y: spot.y + d[1] })
  selected.value = id
}

const name = (id: string) => t(`components.room.Scene.items.${id}`)
</script>

<template>
  <div ref="scene" class="scene" :style="wallStyle" @pointerdown.self="selected = null">
    <div v-if="room.wall === 'damp'" class="stains" aria-hidden="true" />
    <div class="floor" :style="{ top: `${floorTop}px` }" @pointerdown="selected = null" />
    <div v-if="on.disco && room.decors.includes('disco')" class="party" aria-hidden="true" />
    <div
      v-for="{ item, spot, style } in width ? placed : []"
      :key="item.id"
      class="item"
      :class="{ 'item--on': selected === item.id, 'item--drag': dragging === item.id }"
      :style="style"
      role="button"
      tabindex="0"
      :aria-label="name(item.id)"
      :aria-pressed="selected === item.id"
      :data-testid="`room-item-${item.id}`"
      @pointerdown="onDown($event, item, spot)"
      @pointermove="onMove($event, item)"
      @pointerup="onUp($event, item)"
      @pointercancel="onUp($event, item)"
      @keydown="onKey($event, item.id)"
    >
      <div class="art" :class="{ 'art--flip': spot.flip }">
        <template v-if="item.id === 'sign'">
          <RoomFurniture v-if="room.decors.includes('crown')" id="crown" class="crown" />
          <div class="sign" :class="{ 'sign--none': room.frame === 'none' }" :style="{ borderColor: frameColor, fontSize: `${scale * 16}px` }" data-testid="room-name">
            <b>{{ player.pseudo || '???' }}</b>
            <small>{{ t(`components.room.View.titles.${room.title}`) }}</small>
          </div>
        </template>
        <ul v-else-if="item.id === 'shelf'" class="shelf" :aria-label="t('components.room.Scene.shelf')">
          <li v-for="i in 12" :key="i">
            <span v-if="trophies[i - 1]" :data-trophy="trophies[i - 1].name">
              <AchievementMedal :category="trophies[i - 1].category" :difficulty="trophies[i - 1].difficulty" :size="Math.round(24 * scale)" />
            </span>
          </li>
        </ul>
        <!-- La clé qui change rejoue la secousse à chaque toucher. -->
        <div v-else :key="taps[item.id] ?? 0" class="h-full w-full" :class="taps[item.id] ? `react react--${item.id}` : ''">
          <RoomFurniture
            :id="item.id"
            class="h-full w-full"
            :on="!!on[item.id]"
            :bites="item.id === 'pizza' ? (taps.pizza ?? 0) % (PIZZA_BITES + 1) : 0"
            :reels="reels"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scene {
  position: relative;
  min-height: 0;
  overflow: hidden;
  border-radius: 1rem;
  color: #111827;
  /* Un doigt qui glisse déplace un meuble, pas la page. */
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
:global(html.dark .scene) {
  filter: brightness(0.82);
}
.stains {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 18% 12% at 8% 4%, rgb(90 110 60 / 0.4), transparent 70%),
    radial-gradient(ellipse 14% 16% at 96% 34%, rgb(90 110 60 / 0.35), transparent 70%),
    radial-gradient(ellipse 22% 7% at 44% 55%, rgb(120 100 50 / 0.3), transparent 70%);
}
.floor {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  border-top: 7px solid #6b3f22;
  background: repeating-linear-gradient(90deg, #b97a48 0 54px, #8f5730 54px 56px);
}
.item {
  position: absolute;
  top: 0;
  left: 0;
  cursor: grab;
  border-radius: 0.5rem;
  touch-action: none;
}
.item--on {
  outline: 2px dashed #111827;
  outline-offset: 2px;
  box-shadow: 0 0 0 4px rgb(255 255 255 / 0.55);
}
.item--drag {
  z-index: 2000 !important;
  cursor: grabbing;
}
.art {
  width: 100%;
  height: 100%;
  transition: transform 0.15s;
}
.item--drag .art {
  transform: scale(1.06);
}
.art--flip > svg {
  transform: scaleX(-1);
}
.crown {
  position: absolute;
  top: -22%;
  left: 38%;
  width: 24%;
  height: 34%;
}
.sign {
  display: flex;
  width: 100%;
  height: 82%;
  margin-top: 8%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 0.3em solid;
  border-radius: 0.6em;
  outline: 2.5px solid #2a1b14;
  background: #fff;
  line-height: 1.15;
  text-align: center;
}
.sign--none {
  border-width: 0;
}
.sign b,
.sign small {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sign b {
  font-size: 0.95em;
}
.sign small {
  color: #4b5563;
  font-size: 0.7em;
}
.shelf {
  display: grid;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  grid-template-rows: 1fr 1fr;
  list-style: none;
  /* Deux planches d'un seul tenant, avec leurs équerres. */
  background:
    linear-gradient(#a9683f, #a9683f) 50% calc(50% - 2px) / calc(100% - 4px) 5px no-repeat,
    linear-gradient(#a9683f, #a9683f) 50% calc(100% - 2px) / calc(100% - 4px) 5px no-repeat,
    linear-gradient(#2a1b14, #2a1b14) 0 50% / 100% 9px no-repeat,
    linear-gradient(#2a1b14, #2a1b14) 0 100% / 100% 9px no-repeat,
    linear-gradient(#6d3f25, #6d3f25) 8% 100% / 5px 62% no-repeat,
    linear-gradient(#6d3f25, #6d3f25) 92% 100% / 5px 62% no-repeat;
}
.shelf li {
  display: flex;
  min-height: 0;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 9px;
}
.shelf span {
  display: flex;
}
.art--flip .shelf,
.art--flip .sign {
  transform: none;
}
.party {
  position: absolute;
  inset: 0;
  z-index: 1500;
  pointer-events: none;
  mix-blend-mode: multiply;
  background:
    radial-gradient(circle at 20% 30%, rgb(244 114 182 / 0.55), transparent 35%),
    radial-gradient(circle at 75% 25%, rgb(96 165 250 / 0.55), transparent 35%),
    radial-gradient(circle at 50% 80%, rgb(250 204 21 / 0.55), transparent 40%),
    radial-gradient(circle at 90% 70%, rgb(52 211 153 / 0.5), transparent 30%);
  animation: party 2.4s steps(4) infinite;
}
@keyframes party {
  to {
    filter: hue-rotate(360deg);
  }
}
.react {
  animation: wiggle 0.4s ease-out;
  transform-origin: 50% 100%;
}
.react--toilet {
  animation: shake 0.6s linear;
}
.react--poster {
  animation: wiggle 0.6s ease-out;
  transform-origin: 50% 0;
}
@keyframes wiggle {
  25% {
    transform: rotate(-6deg) scale(1.04, 0.96);
  }
  55% {
    transform: rotate(4deg);
  }
  80% {
    transform: rotate(-2deg);
  }
}
@keyframes shake {
  10%,
  40%,
  70% {
    transform: translateX(-4%);
  }
  25%,
  55%,
  85% {
    transform: translateX(4%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .art {
    transition: none;
  }
  .react,
  .party {
    animation: none;
  }
}
:global(html.reduce-motion .react),
:global(html.reduce-motion .party) {
  animation: none;
}
:global(html.reduce-motion .art) {
  transition: none;
}
:global(html.dark .sign[data-testid='room-name']) {
  background: #1c1a26;
  color: #f4efe2;
}
:global(html.dark .sign[data-testid='room-name'] small) {
  color: #b9b4c6;
}
</style>
