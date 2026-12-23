<script setup lang="ts">
/**
 * Le bouton du soulèvement : on le maintient (doigt, souris ou clavier). Il
 * s'enfonce, se remplit, tremble de plus en plus et lâche des ondes.
 */
defineProps<{
  label: string
  /** Remplissage de 0 à 1. */
  progress: number
}>()
const held = defineModel<boolean>({ required: true })
/** Une onde par appui, et par temps tant qu'on tient (voir `wave`). */
const waves = ref<number[]>([])
let uid = 0

function wave() {
  waves.value = [
    ...waves.value.slice(-3),
    ++uid,
  ]
}
function press(e: Event) {
  if ((e as KeyboardEvent).repeat)
    return
  held.value = true
  wave()
  if (e instanceof PointerEvent)
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function release() {
  held.value = false
}
defineExpose({ wave })
</script>

<template>
  <button
    type="button"
    class="press"
    :class="{ held, idle: !held && progress < 0.02 }"
    :style="{ '--p': progress }"
    @pointerdown.prevent="press"
    @pointerup="release"
    @pointercancel="release"
    @keydown.space.prevent="press"
    @keydown.enter.prevent="press"
    @keyup.space="release"
    @keyup.enter="release"
    @blur="release"
    @contextmenu.prevent
  >
    <i v-for="id in waves" :key="id" class="wave" data-motion-only aria-hidden="true" />
    <span class="face">
      <i class="fill" aria-hidden="true" />
      <span class="label"><AnomalyFist class="icon" />{{ label }}</span>
    </span>
  </button>
</template>

<style scoped>
.press {
  position: relative;
  padding: 0 1.2cqmin 1.2cqmin 0;
  border: 0;
  background: none;
  color: #111;
  font-family: var(--poster);
  font-weight: 900;
  font-size: max(24px, 6.4cqmin);
  text-transform: uppercase;
  cursor: pointer;
  touch-action: none;
}
/* L'ombre plate : la face vient s'écraser dessus quand on appuie. */
.press::before {
  content: '';
  position: absolute;
  inset: 1.2cqmin 0 0 1.2cqmin;
  border-radius: 16px;
  background: #000;
  outline: 3px solid var(--green);
  outline-offset: -3px;
}
.face {
  position: relative;
  display: block;
  overflow: hidden;
  border: 4px solid #000;
  border-radius: 16px;
  background: var(--yellow);
  transition: transform 0.07s ease-out;
}
.fill {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(-55deg, var(--green) 0 3cqmin, #56e6b0 3cqmin 6cqmin);
  background-size: 200% 100%;
  transform: scaleX(var(--p));
  transform-origin: left;
}
.label {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2cqmin;
  min-width: min(74cqw, 70cqmin);
  padding: 2cqmin 4cqmin;
  line-height: 1;
}
.icon {
  flex: none;
  width: 1.1em;
  height: 1.6em;
  transition: transform 0.15s;
}
.press.held .face {
  animation: squish 0.18s ease-out;
  transform: translate(1.2cqmin, 1.2cqmin);
}
.press.held .label {
  animation: tremble 0.09s linear infinite;
}
.press.held .fill {
  animation: flow 0.7s linear infinite;
}
.press.held .icon {
  transform: translateY(-0.12em) scale(1.25);
}
.press.idle .face {
  animation: invite 1.25s ease-in-out infinite;
}
.press:focus-visible {
  outline: 3px solid var(--ink);
  outline-offset: 5px;
  border-radius: 18px;
}
.wave {
  position: absolute;
  inset: 0;
  border: 1cqmin solid var(--yellow);
  border-radius: 20px;
  pointer-events: none;
  animation: wave 0.9s cubic-bezier(0.1, 0.7, 0.4, 1) forwards;
}
@keyframes squish {
  0% {
    transform: none;
  }
  45% {
    transform: translate(1.2cqmin, 1.6cqmin) scale(1.05, 0.84);
  }
  100% {
    transform: translate(1.2cqmin, 1.2cqmin);
  }
}
@keyframes tremble {
  25% {
    transform: translate(calc(var(--p) * 1cqmin), calc(var(--p) * -0.6cqmin));
  }
  75% {
    transform: translate(calc(var(--p) * -1cqmin), calc(var(--p) * 0.6cqmin));
  }
}
@keyframes flow {
  to {
    background-position: 7.33cqmin 0;
  }
}
@keyframes invite {
  50% {
    transform: translate(-0.5cqmin, -0.9cqmin) scale(1.035);
  }
}
@keyframes wave {
  to {
    transform: scale(1.7, 3.2);
    border-width: 0;
    opacity: 0;
  }
}
</style>
