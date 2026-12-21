<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { toast } from '~/modules/toast'

/**
 * Glisser une carte du Shlagédex, comme dans une appli de mail :
 * - vers la droite : Terminé (ou « Remettre en cours » dans le dossier Terminés) ;
 * - vers la gauche : Favori (jamais proposé ni rangé en Terminé ; ajout ou retrait).
 * Le Multi-EXP ne se gère plus au glissement (bouton de la fiche et modale).
 * Le fond coloré, l'icône et le libellé disent l'action ; l'icône grossit au
 * seuil (on peut relâcher). Sur PC, deux boutons apparaissent au survol.
 */
const props = defineProps<{ mon: DexShlagemon, swipe?: boolean }>()
const { t } = useI18n()
const finished = useDexFinishedStore()
const name = computed(() => t(props.mon.base.name))

const THRESHOLD = 84
const MAX = 170
const dx = ref(0)
const dragging = ref(false)
const leaving = ref(false)
let startX = 0
let startY = 0
let locked = false
let tracking = false
let swiped = false

const rightArmed = computed(() => dx.value > THRESHOLD)
const leftArmed = computed(() => dx.value < -THRESHOLD)
const rightLabel = computed(() => props.mon.finished
  ? t('components.shlagemon.SwipeRow.reopen')
  : t('components.shlagemon.SwipeRow.finish'))
const leftLabel = computed(() => props.mon.favorite
  ? t('components.shlagemon.SwipeRow.unfav')
  : t('components.shlagemon.SwipeRow.fav'))

function down(e: PointerEvent) {
  if (!props.swipe || (e.pointerType === 'mouse' && e.button !== 0))
    return
  tracking = true
  locked = false
  swiped = false
  startX = e.clientX
  startY = e.clientY
}
function move(e: PointerEvent) {
  if (!tracking)
    return
  const mx = e.clientX - startX
  const my = e.clientY - startY
  if (!locked) {
    if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.4) {
      locked = true
      dragging.value = true
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    else if (Math.abs(my) > 10) {
      tracking = false
      return
    }
  }
  if (locked) {
    dx.value = Math.max(-MAX, Math.min(MAX, mx))
  }
}
function up() {
  if (!tracking)
    return
  tracking = false
  if (!locked)
    return
  swiped = true
  dragging.value = false
  const v = dx.value
  if (v > THRESHOLD)
    commitFinish()
  else if (v < -THRESHOLD)
    commitFavorite()
  dx.value = 0
}
/** Évite que le relâchement d'un glissement soit pris pour un clic sur la carte. */
function swallowClick(e: MouseEvent) {
  if (swiped) {
    e.stopPropagation()
    e.preventDefault()
    swiped = false
  }
}

function commitFinish() {
  if (props.mon.favorite && !props.mon.finished) {
    toast.warning(t('components.shlagemon.SwipeRow.favBlocked'), { category: 'shlagemon', level: 0, pop: true })
    return
  }
  const filter = useDexFilterStore()
  const wasFinished = !!props.mon.finished
  const leave = filter.status !== 'all'
  const apply = () => {
    finished.toggle(props.mon)
    leaving.value = false
    toast.success(
      t(wasFinished ? 'components.shlagemon.SwipeRow.toastReopened' : 'components.shlagemon.SwipeRow.toastFinished', { name: name.value }),
      { category: 'shlagemon', level: 0, pop: true },
    )
  }
  if (leave) {
    leaving.value = true
    setTimeout(apply, 160)
  }
  else {
    apply()
  }
}

function commitFavorite() {
  const wasFav = !!props.mon.favorite
  finished.toggleFavorite(props.mon)
  toast.success(
    t(wasFav ? 'components.shlagemon.SwipeRow.toastUnfav' : 'components.shlagemon.SwipeRow.toastFav', { name: name.value }),
    { category: 'shlagemon', level: 0, pop: true },
  )
}
</script>

<template>
  <div v-if="!swipe" class="contents">
    <slot />
  </div>
  <div
    v-else
    class="swipe-row group relative overflow-hidden rounded-lg"
    :class="{ 'swipe-leaving': leaving }"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @click.capture="swallowClick"
  >
    <!-- Fonds révélés par le glissement -->
    <div
      class="absolute inset-0 flex items-center justify-start gap-2 bg-green-600 px-4 text-white dark:bg-green-700"
      :class="dx > 0 ? 'opacity-100' : 'opacity-0'"
      aria-hidden="true"
    >
      <span :class="[mon.finished ? 'i-carbon:undo' : 'i-carbon:checkmark-filled', rightArmed ? 'scale-140' : '']" class="text-2xl transition-transform" />
      <span class="flex flex-col leading-tight">
        <span class="text-sm font-bold">{{ rightLabel }}</span>
        <span class="text-[11px] opacity-90">{{ rightArmed ? t('components.shlagemon.SwipeRow.release') : t('components.shlagemon.SwipeRow.keepGoing') }}</span>
      </span>
    </div>
    <div
      class="absolute inset-0 flex items-center justify-end gap-2 bg-amber-500 px-4 text-white dark:bg-amber-600"
      :class="dx < 0 ? 'opacity-100' : 'opacity-0'"
      aria-hidden="true"
    >
      <span class="flex flex-col items-end leading-tight">
        <span class="text-sm font-bold">{{ leftLabel }}</span>
        <span class="text-[11px] opacity-90">{{ leftArmed ? t('components.shlagemon.SwipeRow.release') : t('components.shlagemon.SwipeRow.keepGoing') }}</span>
      </span>
      <span :class="[mon.favorite ? 'i-carbon:star' : 'i-carbon:star-filled', leftArmed ? 'scale-140' : '']" class="text-2xl transition-transform" />
    </div>
    <div
      class="swipe-front relative bg-white dark:bg-gray-900"
      :class="dragging ? '' : 'transition-transform duration-200'"
      :style="{ transform: leaving ? 'translateX(110%)' : `translateX(${dx}px)`, touchAction: 'pan-y' }"
    >
      <slot />
    </div>
    <!-- PC : boutons au survol -->
    <div class="absolute right-1.5 top-1/2 z-10 hidden gap-1 group-focus-within:flex group-hover:flex -translate-y-1/2 [@media(hover:none)]:!hidden">
      <button
        v-tooltip="leftLabel"
        type="button"
        class="h-7 w-7 flex items-center justify-center border border-gray-300 rounded-md bg-white text-base text-amber-600 dark:border-gray-600 dark:bg-gray-800 dark:text-amber-400"
        :aria-label="`${leftLabel} : ${name}`"
        @click.stop="commitFavorite"
      >
        <span :class="mon.favorite ? 'i-carbon:star-filled' : 'i-carbon:star'" aria-hidden="true" />
      </button>
      <button
        v-tooltip="rightLabel"
        type="button"
        class="h-7 w-7 flex items-center justify-center border border-gray-300 rounded-md bg-white text-base text-green-700 dark:border-gray-600 dark:bg-gray-800 dark:text-green-400"
        :aria-label="`${rightLabel} : ${name}`"
        @click.stop="commitFinish"
      >
        <span :class="mon.finished ? 'i-carbon:undo' : 'i-carbon:checkmark-filled'" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
