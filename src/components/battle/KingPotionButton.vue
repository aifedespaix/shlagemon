<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import { storeToRefs } from 'pinia'
import { useAudioStore } from '~/stores/audio'
import { useKingPotionStore } from '~/stores/kingPotion'

const props = defineProps<{ enemy: DexShlagemon | null }>()

const HOLD_MS = 1000

const { t } = useI18n()
const { fmt } = useNumberFormat()
const potion = useKingPotionStore()
const { power, used, lastResult } = storeToRefs(potion)
const audio = useAudioStore()

const holding = ref(false)
let timer: ReturnType<typeof useTimeoutFn> | null = null
let soundId: number | undefined

function stopSound() {
  if (soundId !== undefined) {
    audio.stopSfx('items-KingPotion', soundId)
    soundId = undefined
  }
}

function cancelHold() {
  timer?.stop()
  timer = null
  stopSound()
  holding.value = false
}

function startHold() {
  if (!power.value || used.value || holding.value)
    return
  holding.value = true
  soundId = audio.playSfx('items-KingPotion', { loop: true })
  timer = useTimeoutFn(() => {
    potion.activate(props.enemy ?? undefined)
    stopSound()
    holding.value = false
  }, HOLD_MS)
}

function isTyping(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key.toLowerCase() !== 'k' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTyping(e))
    return
  startHold()
}

function onKeyup(e: KeyboardEvent) {
  if (e.key.toLowerCase() === 'k')
    cancelHold()
}

useEventListener('keydown', onKeydown)
useEventListener('keyup', onKeyup)
const showPop = ref(false)
const popTimer = useTimeoutFn(() => {
  showPop.value = false
}, 2500, { immediate: false })
watch(lastResult, (r) => {
  showPop.value = !!r
  if (r)
    popTimer.start()
})
onBeforeUnmount(cancelHold)

const popText = computed(() => lastResult.value
  ? t(`components.battle.KingPotionButton.${lastResult.value.kind}`, {
      amount: fmt(lastResult.value.amount),
    })
  : '')
</script>

<template>
  <div class="king-potion" :class="{ 'is-used': used }">
    <Transition name="pop">
      <div
        v-if="showPop && lastResult"
        :key="lastResult.id"
        class="pop"
        :class="lastResult.kind"
        role="status"
      >
        {{ popText }}
      </div>
    </Transition>
    <button
      v-tooltip="t('components.battle.KingPotionButton.hint')"
      type="button"
      class="btn"
      :class="[`tier-${power}`, { holding }]"
      :disabled="used"
      :aria-label="t('components.battle.KingPotionButton.label')"
      @pointerdown.prevent="startHold"
      @pointerup="cancelHold"
      @pointerleave="cancelHold"
      @pointercancel="cancelHold"
      @contextmenu.prevent
    >
      <svg class="ring" viewBox="0 0 40 40" aria-hidden="true">
        <circle class="ring-fill" cx="20" cy="20" r="18" pathLength="100" />
      </svg>
      <span class="mask-rainbow i-game-icons:potion-ball icon" aria-hidden="true" />
    </button>
    <span class="label">
      {{ used ? t('components.battle.KingPotionButton.used') : t('components.battle.KingPotionButton.hold') }}
    </span>
  </div>
</template>

<style scoped>
.king-potion {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 9999px;
  border: 2px solid #a06bff;
  background: rgba(14, 18, 34, 0.82);
  color: #fff;
  touch-action: none;
  user-select: none;
  cursor: pointer;
}
.btn:disabled {
  border-color: #ffffff30;
  opacity: 0.45;
  cursor: default;
}
.icon {
  width: 28px;
  height: 28px;
}
.ring {
  position: absolute;
  inset: -2px;
  width: calc(100% + 4px);
  height: calc(100% + 4px);
  transform: rotate(-90deg);
  pointer-events: none;
}
.ring-fill {
  fill: none;
  stroke: #a06bff;
  stroke-width: 3;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  transition: stroke-dashoffset 0.15s ease;
}
.btn.holding .ring-fill {
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 1s linear;
}
.label {
  font-size: 10px;
  font-weight: 600;
  color: #e9ecf6;
  text-shadow: 0 1px 2px #000a;
}
.pop {
  position: absolute;
  bottom: 70px;
  left: 0;
  white-space: nowrap;
  font-weight: 800;
  font-size: 15px;
  padding: 2px 8px;
  border-radius: 8px;
  background: rgba(14, 18, 34, 0.9);
  pointer-events: none;
}
.pop.heal {
  color: #2fd4b5;
  border: 1px solid #2fd4b5;
}
.pop.hit {
  color: #ff5a5f;
  border: 1px solid #ff5a5f;
}
.pop-enter-active {
  transition:
    transform 0.35s ease-out,
    opacity 0.35s;
}
.pop-leave-active {
  transition: opacity 0.4s;
}
.pop-enter-from {
  transform: translateY(14px);
  opacity: 0;
}
.pop-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .btn.holding .ring-fill,
  .pop-enter-active {
    transition: none;
  }
}
</style>
