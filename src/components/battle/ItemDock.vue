<script setup lang="ts">
import type { ThrowableItem } from '~/data/items/throwables'
import type { DexShlagemon } from '~/type/shlagemon'
import { throwables } from '~/data/items/throwables'
import { THROW_COOLDOWN } from '~/stores/throwables'
import { HAPTIC, vibrate } from '~/utils/haptics'

/**
 * Pied de la carte de son Shlagémon, miroir de la capture sous la carte ennemie :
 * l'objet en main (un toucher le lance) et, à droite, le choix de l'objet. La
 * potion du roi y vit aussi : elle se maintient, et seulement contre un roi.
 */
const props = defineProps<{
  /** Ce que le combat autorise. */
  mode: 'wild' | 'trainer' | 'king' | 'boss' | 'forbidden'
  enemy: DexShlagemon
  /** Combat arrêté : on ne lance pas. */
  busy: boolean
  /** Une ball est lancée : seul le filet passe. */
  capturing: boolean
  /** Le filet, lui, ne passe pas (personne à attraper). */
  netBusy: boolean
  overlayTarget: HTMLElement | null
  enemyArea: HTMLElement | null
  playerArea: HTMLElement | null
  /** Dégâts qu'une grenade ferait maintenant. */
  blast: number
}>()
const emit = defineEmits<{ (e: 'hit', amount: number): void }>()

const KING = 'king-potion'
const HOLD_MS = 1000

const { t } = useI18n()
const { fmt } = useNumberFormat()
const inventory = useInventoryStore()
const throws = useThrowStore()
const king = useKingPotionStore()
const audio = useAudioStore()
const shortcuts = useShortcutsStore()
const reduced = useReducedMotion()

const count = (id: string) => inventory.items[id] ?? 0
const owned = computed(() => throwables.filter(item => count(item.id)))
/** Contre un roi, sa potion est en main d'office jusqu'à ce qu'on en choisisse une autre. */
const skippedKing = ref(false)
const kingReady = computed(() => props.mode === 'king' && !!king.power && !king.used)

const selected = computed<ThrowableItem | typeof KING | undefined>(() => {
  if (kingReady.value && (!skippedKing.value || !owned.value.length))
    return KING
  return owned.value.find(i => i.id === throws.current)
    ?? owned.value[0]
    // Potion du roi déjà bue et rien d'autre : le pied reste, grisé, pour le dire.
    ?? (props.mode === 'king' && king.power
      ? KING
      : undefined)
})
const item = computed(() => selected.value === KING
  ? undefined
  : selected.value)
const isKing = computed(() => selected.value === KING)

function valueOf(kind: ThrowableItem['kind']) {
  return t(`components.battle.ItemDock.value.${kind}`, {
    n: fmt(props.blast),
  })
}

const name = computed(() => isKing.value
  ? t('components.battle.ItemDock.king')
  : item.value
    ? t(item.value.name)
    : '')
const redundant = computed(() => !!item.value && throws.redundant(item.value, props.enemy.id))
/** Le filet est le seul objet qui se lance pendant une capture. */
const waiting = computed(() => props.capturing && item.value?.kind !== 'net')
const stopped = computed(() => item.value?.kind === 'net'
  ? props.netBusy
  : props.busy || props.capturing)
const off = computed(() => {
  if (waiting.value || props.mode === 'forbidden')
    return true
  if (isKing.value)
    return king.used
  return throws.cooldown > 0 || redundant.value
})
const value = computed(() => {
  if (props.mode === 'forbidden' || (isKing.value && king.used))
    return ''
  if (!isKing.value && throws.cooldown > 0)
    return t('components.battle.ItemDock.seconds', { n: throws.cooldown })
  return item.value
    ? valueOf(item.value.kind)
    : ''
})
const line = computed(() => {
  if (props.mode === 'forbidden') {
    return {
      text: t('components.battle.ItemDock.forbidden'),
      tone: '',
    }
  }
  if (waiting.value) {
    return {
      text: t('components.battle.ItemDock.waitCapture'),
      tone: '',
    }
  }
  if (isKing.value) {
    return king.used
      ? {
          text: t('components.battle.ItemDock.kingUsed'),
          tone: '',
        }
      : {
          text: t('components.battle.ItemDock.kingHint'),
          tone: 'king',
        }
  }
  if (throws.cooldown > 0) {
    return {
      text: t('components.battle.ItemDock.cooling'),
      tone: '',
    }
  }
  if (redundant.value) {
    return {
      text: t('components.battle.ItemDock.active'),
      tone: '',
    }
  }
  return item.value
    ? {
        text: t(`components.battle.ItemDock.effect.${item.value.kind}`),
        tone: item.value.target,
      }
    : { text: '', tone: '' }
})

/* ---- Animation de la languette ---- */
const flash = ref<'shot' | 'nope' | 'swapped' | ''>('')
const { start: endFlash } = useTimeoutFn(() => (flash.value = ''), 600, { immediate: false })
function pulse(kind: 'shot' | 'nope' | 'swapped') {
  flash.value = ''
  nextTick(() => {
    flash.value = kind
    endFlash()
  })
}
const readyAgain = ref(false)
const { start: endReady } = useTimeoutFn(() => (readyAgain.value = false), 600, { immediate: false })
watch(() => throws.cooldown, (now, before) => {
  if (before > 0 && now <= 0) {
    readyAgain.value = true
    endReady()
  }
})

/* ---- Vol de l'objet, impact et chiffre ---- */
const iconEl = ref<HTMLElement | null>(null)
const flights = shallowRef<{ id: number, icon: string, style: Record<string, string> }[]>([])
const impacts = shallowRef<{ id: number, text: string, kind: string, style: Record<string, string> }[]>([])
let uid = 0
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => {
    timers.delete(id)
    fn()
  }, ms)
  timers.add(id)
}
onBeforeUnmount(() => timers.forEach(clearTimeout))

function centre(el: HTMLElement | null) {
  const origin = props.overlayTarget?.getBoundingClientRect()
  const rect = el?.getBoundingClientRect()
  return origin && rect
    ? { x: rect.left - origin.left + rect.width / 2, y: rect.top - origin.top + rect.height / 2 }
    : null
}

const FLIGHT_MS = 560
function animate(thrown: ThrowableItem, text: string, land: () => void) {
  const from = centre(iconEl.value)
  const to = centre(thrown.target === 'enemy'
    ? props.enemyArea
    : props.playerArea)
  const impact = () => {
    land()
    if (!to)
      return
    const id = ++uid
    impacts.value = [
      ...impacts.value,
      {
        id,
        text,
        kind: thrown.kind,
        style: { left: `${to.x}px`, top: `${to.y}px` },
      },
    ]
    later(() => (impacts.value = impacts.value.filter(i => i.id !== id)), 1300)
  }
  if (reduced.value || !from || !to) {
    impact()
    return
  }
  const id = ++uid
  const top = Math.min(from.y, to.y) - 110
  flights.value = [
    ...flights.value,
    {
      id,
      icon: thrown.icon!,
      style: {
        '--x0': `${from.x}px`,
        '--y0': `${from.y}px`,
        '--xm': `${from.x + (to.x - from.x) * 0.55}px`,
        '--ym': `${Math.max(12, top)}px`,
        '--x1': `${to.x}px`,
        '--y1': `${to.y}px`,
      },
    },
  ]
  later(() => {
    flights.value = flights.value.filter(f => f.id !== id)
    impact()
  }, FLIGHT_MS)
}

function launch() {
  const thrown = item.value
  if (!thrown)
    return
  if (stopped.value || off.value || !throws.use(thrown, props.enemy.id)) {
    pulse('nope')
    vibrate(HAPTIC.tick)
    return
  }
  pulse('shot')
  vibrate(HAPTIC.commit)
  audio.playSynthSfx('capThrow')
  const target = props.enemy
  const amount = thrown.kind === 'grenade'
    ? Math.min(target.hpCurrent, props.blast)
    : 0
  animate(thrown, amount
    ? `−${fmt(amount)}`
    : t(`components.battle.ItemDock.pop.${thrown.kind}`), () => {
    audio.playSynthSfx(amount ? 'lootBoom' : 'lootSparkle')
    // L'ennemi a pu tomber ou changer pendant le vol.
    if (amount && target.id === props.enemy.id && target.hpCurrent > 0)
      emit('hit', amount)
  })
}

/* ---- Potion du roi : maintenir 1 s ---- */
const holding = ref(false)
let hold: ReturnType<typeof setTimeout> | undefined
let soundId: number | undefined
function cancelHold() {
  clearTimeout(hold)
  if (soundId !== undefined)
    audio.stopSfx('items-KingPotion', soundId)
  soundId = undefined
  holding.value = false
}
function startHold() {
  if (!isKing.value || holding.value)
    return
  if (king.used || stopped.value) {
    pulse('nope')
    return
  }
  holding.value = true
  soundId = audio.playSfx('items-KingPotion', { loop: true })
  hold = setTimeout(() => {
    king.activate(props.enemy)
    cancelHold()
    pulse('shot')
  }, HOLD_MS)
}
onBeforeUnmount(cancelHold)

function onDown(e: PointerEvent) {
  if (e.button === 0)
    startHold()
}
/** Un toucher lance ; la potion du roi, elle, passe par le maintien. */
function onClick(e: MouseEvent) {
  if (!isKing.value)
    launch()
  // Au clavier (Entrée), pas de maintien possible : la potion part d'un coup.
  else if (e.detail === 0 && !king.used && !stopped.value)
    king.activate(props.enemy)
}

/* ---- Choix de l'objet ---- */
const picking = ref(false)
const tray = ref<HTMLElement | null>(null)
const swapEl = ref<HTMLElement | null>(null)
const dockEl = ref<HTMLElement | null>(null)
const trayStyle = ref<Record<string, string>>({})
function placeTray() {
  const origin = props.overlayTarget?.getBoundingClientRect()
  const rect = dockEl.value?.getBoundingClientRect()
  if (!origin || !rect)
    return
  const bottom = origin.bottom - rect.top + 6
  trayStyle.value = {
    right: `${Math.max(4, origin.right - rect.right)}px`,
    bottom: `${bottom}px`,
    maxHeight: `${origin.height - bottom - 8}px`,
  }
}
function togglePick() {
  if (props.mode === 'forbidden') {
    pulse('nope')
    return
  }
  placeTray()
  picking.value = !picking.value
}
onClickOutside(tray, () => (picking.value = false), {
  ignore: [swapEl],
})
useBackLayer(() => (picking.value = false), picking)

function choose(id: string) {
  if (id === KING) {
    if (!kingReady.value)
      return
    skippedKing.value = false
  }
  else {
    if (!count(id))
      return
    throws.current = id
    skippedKing.value = true
  }
  picking.value = false
  pulse('swapped')
}

const groups = computed(() => [
  ...(king.power
    ? [
        {
          tone: 'king',
          title: t(`components.battle.ItemDock.group.${props.mode === 'king'
            ? 'king'
            : 'kingLocked'}`),
          rows: [
            {
              id: KING,
              icon: 'i-game-icons:potion-ball mask-rainbow',
              name: t('components.battle.ItemDock.king'),
              text: t('components.battle.ItemDock.kingHint'),
              qty: props.mode !== 'king'
                ? '🔒'
                : king.used
                  ? t('components.battle.ItemDock.drunk')
                  : '1',
              disabled: !kingReady.value,
            },
          ],
        },
      ]
    : []),
  ...(['enemy', 'self'] as const).map(target => ({
    tone: target,
    title: t(`components.battle.ItemDock.group.${target}`),
    rows: throwables.filter(i => i.target === target).map(i => ({
      id: i.id,
      icon: i.icon!,
      name: t(i.name),
      text: count(i.id)
        ? t(i.description)
        : t('components.battle.ItemDock.recipe'),
      qty: `×${fmt(count(i.id))}`,
      disabled: !count(i.id),
    })),
  })),
])

/* ---- Clavier : K lance (maintenu pour la potion du roi), L change d'objet ---- */
function free(key: string, e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  return e.key.toLowerCase() === key && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey
    && !(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))
    && !shortcuts.shortcuts.some(s => s.key === key)
}
useEventListener('keydown', (e: KeyboardEvent) => {
  if (free('k', e)) {
    if (isKing.value)
      startHold()
    else
      launch()
  }
  else if (free('l', e)) {
    togglePick()
  }
})
useEventListener('keyup', (e: KeyboardEvent) => {
  if (e.key.toLowerCase() === 'k')
    cancelHold()
})
</script>

<template>
  <div
    ref="dockEl"
    class="dock"
    :class="[flash, { off, king: isKing && !king.used && mode !== 'forbidden', ready: readyAgain }]"
    data-test="item-dock"
    @contextmenu.prevent="togglePick"
  >
    <button
      type="button"
      class="main"
      :aria-label="`${name}. ${line.text}`"
      :aria-disabled="off"
      data-test="item-dock-throw"
      @click="onClick"
      @pointerdown="onDown"
      @pointerup="cancelHold"
      @pointerleave="cancelHold"
      @pointercancel="cancelHold"
    >
      <i v-if="holding" class="hold" aria-hidden="true" />
      <span ref="iconEl" class="icon">
        <span v-if="isKing" class="i-game-icons:potion-ball mask-rainbow glyph" aria-hidden="true" />
        <span v-else :class="item?.icon" class="glyph" aria-hidden="true" />
        <span v-if="item" class="count" aria-hidden="true">{{ fmt(count(item.id)) }}</span>
      </span>
      <span class="mid">
        <span class="row">
          <b>{{ name }}</b>
          <em>{{ value }}</em>
        </span>
        <span class="effect" :class="line.tone">{{ line.text }}</span>
        <span class="bar" aria-hidden="true">
          <i
            :key="throws.cooldown > 0 ? 'cool' : 'full'"
            :class="{ cooling: !isKing && throws.cooldown > 0 }"
            :style="{ animationDuration: `${THROW_COOLDOWN}s`, width: off && (isKing || !throws.cooldown) ? '0' : '100%' }"
          />
        </span>
      </span>
    </button>
    <button
      ref="swapEl"
      v-tooltip="{ content: t('components.battle.ItemDock.change'), placement: 'bottom' }"
      type="button"
      class="swap"
      :aria-label="t('components.battle.ItemDock.change')"
      :aria-expanded="picking"
      data-test="item-dock-change"
      @click="togglePick"
    >
      <span class="i-carbon:chevron-sort text-lg" aria-hidden="true" />
    </button>
  </div>

  <Teleport v-if="overlayTarget" :to="overlayTarget">
    <Transition name="tray">
      <div v-if="picking" ref="tray" class="tray tiny-scrollbar" :style="trayStyle" role="menu" data-test="item-dock-tray">
        <template v-for="group in groups" :key="group.tone">
          <h3 :class="group.tone">
            {{ group.title }}
          </h3>
          <button
            v-for="row in group.rows"
            :key="row.id"
            type="button"
            role="menuitemradio"
            class="pick"
            :class="{ disabled: row.disabled }"
            :aria-checked="row.id === (isKing ? KING : item?.id)"
            :aria-disabled="row.disabled"
            :data-pick="row.id"
            @click="choose(row.id)"
          >
            <span :class="row.icon" class="shrink-0 text-2xl" aria-hidden="true" />
            <span class="min-w-0 flex flex-1 flex-col text-left">
              <b class="truncate text-xs">{{ row.name }}</b>
              <span class="text-[10px] leading-tight op-75">{{ row.text }}</span>
            </span>
            <span class="shrink-0 text-sm font-extrabold tabular-nums">{{ row.qty }}</span>
          </button>
        </template>
      </div>
    </Transition>

    <span v-for="f in flights" :key="f.id" class="flight" :style="f.style" aria-hidden="true">
      <span class="flight-x"><span class="flight-y"><span :class="f.icon" class="spin" /></span></span>
    </span>
    <span v-for="i in impacts" :key="i.id" class="impact" :class="i.kind" :style="i.style" role="status">
      <i class="ring" aria-hidden="true" />
      <i class="late ring" aria-hidden="true" />
      <b>{{ i.text }}</b>
    </span>
  </Teleport>
</template>

<style scoped>
/* Même grammaire que la languette de capture : tonale, coins bas arrondis. */
.dock {
  display: flex;
  width: 100%;
  min-height: 46px;
  border-top: 1px solid var(--sc-divider, rgba(15, 23, 42, 0.1));
  border-radius: 0 0 12px 12px;
  background: rgb(var(--brand-solid) / 0.14);
  color: rgb(var(--brand-ink));
  white-space: nowrap;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}
.main {
  position: relative;
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 8px;
  overflow: hidden;
  border-radius: 0 0 0 12px;
  padding: 3px 4px 3px 7px;
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-touch-callout: none;
}
.icon {
  position: relative;
  display: grid;
  width: 36px;
  height: 36px;
  flex: none;
  place-items: center;
}
.glyph {
  display: block;
  width: 34px;
  height: 34px;
  transform-origin: 50% 90%;
}
.count {
  position: absolute;
  right: -6px;
  bottom: -4px;
  min-width: 18px;
  border: 1.5px solid var(--sc-ring, #fff);
  border-radius: 999px;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  padding: 0 3px;
  font-size: 10px;
  font-weight: 800;
  line-height: 15px;
  text-align: center;
}
.mid {
  position: relative;
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}
.row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px;
  min-width: 0;
}
.row b {
  overflow: hidden;
  font-size: 12px;
  line-height: 14px;
  text-overflow: ellipsis;
}
.row em {
  flex: none;
  font-size: 13px;
  font-style: normal;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 14px;
}
.effect {
  overflow: hidden;
  color: var(--sc-fg);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 13px;
  text-overflow: ellipsis;
}
.effect.enemy {
  color: var(--dock-foe);
}
.effect.self {
  color: var(--dock-me);
}
.dock,
.tray {
  --dock-foe: #c81e1e;
  --dock-me: #1d4ed8;
}
:global(html.dark .tray) {
  background: #111827;
}
:global(html.dark .dock),
:global(html.dark .tray) {
  --dock-foe: #ff9a9a;
  --dock-me: #9dbdff;
}
.bar {
  height: 4px;
  overflow: hidden;
  border-radius: 99px;
  background: color-mix(in srgb, currentColor 18%, transparent);
}
.bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: currentColor;
  transform-origin: left;
}
.bar i.cooling {
  animation: refill linear both;
}
.swap {
  display: grid;
  width: 40px;
  flex: none;
  place-items: center;
  border-left: 1px solid var(--sc-divider, rgba(15, 23, 42, 0.1));
  border-radius: 0 0 12px 0;
  cursor: pointer;
}
.swap:hover,
.swap[aria-expanded='true'] {
  background: rgb(var(--brand-solid) / 0.18);
}
/* Potion du roi prête : la languette s'allume, comme « Lance ! » sur la capture. */
.dock.king {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}
.dock.king .effect {
  color: rgb(var(--brand-on));
}
.dock.king .glyph {
  animation: rock 1.6s ease-in-out infinite;
}
.dock.off {
  background: var(--btn-disabled-bg);
  color: var(--btn-disabled-ink);
}
.dock.off .effect {
  color: var(--btn-disabled-ink);
}
.dock.off .glyph {
  filter: grayscale(1);
  opacity: 0.5;
}
.hold {
  position: absolute;
  inset: 0 auto 0 0;
  width: 100%;
  background: rgb(255 255 255 / 0.45);
  transform-origin: left;
  animation: refill 1s linear both;
}
.dock.shot,
.dock.ready {
  animation: flash 0.55s;
}
.dock.shot .count,
.dock.ready .glyph {
  animation: bump 0.5s;
}
.dock.nope {
  animation: nope 0.45s;
}
.dock.swapped .icon,
.dock.swapped .mid {
  animation: swap-in 0.24s cubic-bezier(0.2, 0.9, 0.3, 1.3);
}

.tray {
  position: absolute;
  z-index: 500;
  width: min(17rem, calc(100% - 8px));
  overflow-y: auto;
  border-radius: 14px;
  background: #fff;
  box-shadow:
    var(--sc-shadow),
    0 0 0 2px #3b82f6;
  color: var(--sc-fg);
  padding: 4px;
  transform-origin: bottom right;
}
.tray h3 {
  margin: 4px 8px 0;
  font-size: 11px;
  font-weight: 800;
}
.tray h3.enemy {
  color: var(--dock-foe);
}
.tray h3.self {
  color: var(--dock-me);
}
.tray h3.king {
  color: rgb(var(--brand-ink));
}
.pick {
  display: flex;
  width: 100%;
  min-height: 42px;
  align-items: center;
  gap: 8px;
  border-radius: 9px;
  padding: 2px 8px;
  cursor: pointer;
}
.pick[aria-checked='true'] {
  background: rgb(var(--brand-solid) / 0.18);
  box-shadow: inset 0 0 0 1.5px rgb(var(--brand-solid));
}
.pick.disabled {
  cursor: default;
  opacity: 0.5;
}
.tray-enter-active,
.tray-leave-active {
  transition:
    opacity 0.14s ease,
    transform 0.14s ease;
}
.tray-enter-from,
.tray-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.97);
}

/* Parabole : x linéaire, y en cloche, et l'objet tourne sur lui-même. */
.flight,
.flight-x,
.flight-y {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
}
.flight {
  z-index: 25;
}
.flight-x {
  animation: fly-x 0.56s linear both;
}
.flight-y {
  animation: fly-y 0.56s linear both;
}
.spin {
  display: block;
  width: 46px;
  height: 46px;
  margin: -23px 0 0 -23px;
  animation: spin 0.56s linear both;
  filter: drop-shadow(0 4px 6px rgb(0 0 0 / 0.5));
}
.impact {
  position: absolute;
  z-index: 25;
  pointer-events: none;
  --hue: #fb923c;
}
.impact.net {
  --hue: #2dd4bf;
}
.impact.diploma {
  --hue: #4ade80;
}
.impact.lid {
  --hue: #60a5fa;
}
.impact.kebab {
  --hue: #fbbf24;
}
.ring {
  position: absolute;
  width: 64px;
  height: 64px;
  margin: -32px 0 0 -32px;
  border: 4px solid var(--hue);
  border-radius: 50%;
  animation: burst 0.6s ease-out both;
}
.ring.late {
  animation-delay: 0.12s;
}
.impact b {
  position: absolute;
  color: var(--hue);
  font-size: 26px;
  font-weight: 900;
  text-shadow:
    0 0 3px #000,
    0 2px 0 #000;
  white-space: nowrap;
  transform: translate(-50%, -100%);
  animation: rise 1.3s ease-out both;
}

@keyframes refill {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
@keyframes rock {
  0%,
  60%,
  100% {
    transform: rotate(0);
  }
  15% {
    transform: rotate(-14deg);
  }
  30% {
    transform: rotate(12deg);
  }
  45% {
    transform: rotate(-8deg);
  }
}
@keyframes flash {
  from {
    filter: brightness(1.8);
  }
}
@keyframes bump {
  40% {
    transform: scale(1.4);
  }
}
@keyframes nope {
  20% {
    transform: translateX(-4px);
  }
  45% {
    transform: translateX(4px);
  }
  70% {
    transform: translateX(-2px);
  }
}
@keyframes swap-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}
@keyframes fly-x {
  0% {
    transform: translateX(var(--x0));
  }
  55% {
    transform: translateX(var(--xm));
  }
  100% {
    transform: translateX(var(--x1));
  }
}
@keyframes fly-y {
  0% {
    transform: translateY(var(--y0));
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);
  }
  55% {
    transform: translateY(var(--ym));
    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);
  }
  100% {
    transform: translateY(var(--y1));
  }
}
@keyframes spin {
  0% {
    transform: rotate(0) scale(0.8);
  }
  55% {
    transform: rotate(270deg) scale(1.4);
  }
  100% {
    transform: rotate(540deg) scale(1);
  }
}
@keyframes burst {
  0% {
    opacity: 1;
    transform: scale(0.3);
  }
  100% {
    opacity: 0;
    transform: scale(2.3);
  }
}
@keyframes rise {
  0% {
    opacity: 0;
    transform: translate(-50%, -20%) scale(0.5);
  }
  20% {
    opacity: 1;
    transform: translate(-50%, -100%) scale(1.25);
  }
  75% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -200%) scale(1);
  }
}
:global(html.reduce-motion .dock),
:global(html.reduce-motion .dock *),
:global(html.reduce-motion .impact b) {
  animation: none !important;
}
:global(html.reduce-motion .impact .ring) {
  display: none;
}
</style>
