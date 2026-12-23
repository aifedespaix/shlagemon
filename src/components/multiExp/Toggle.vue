<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp as multiExpItem } from '~/data/items'

/**
 * Icône Multi-EXP d'un Shlagémon en mode équipe : pleine et cochée s'il en est,
 * grise sinon, « ! » s'il en est sans rien gagner. Posée à côté de la carte (et
 * pas dedans) : toucher la carte ouvre toujours la fiche.
 */
const props = defineProps<{ mon: DexShlagemon, grid?: boolean }>()
const { t } = useI18n()
const store = useMultiExpStore()
const fatigue = useFatigueStore()
const team = useMultiExpTeam()
const reduced = useReducedMotion()

const member = computed(() => store.isMember(props.mon.id))
const principal = computed(() => store.status(props.mon) === 'principal')
const idle = computed(() => member.value && !['gains', 'principal'].includes(store.status(props.mon)))
/** On ne peut pas ajouter un occupé, un épuisé ni un Shlagémon au plafond. */
const blocked = computed(() => store.paused || (!member.value && (principal.value || !!props.mon.busy || fatigue.exhausted(props.mon) || store.wasted(props.mon) === 'maxed')))
const label = computed(() => t('components.multiExp.Toggle.label', {
  name: t(props.mon.base.name),
}))

const button = ref<HTMLButtonElement | null>(null)

/** Le portrait « vole » de la carte vers sa place dans la barre. */
async function fly() {
  const from = button.value?.parentElement?.querySelector('img')
  if (!from || reduced.value || typeof from.animate !== 'function')
    return
  const start = from.getBoundingClientRect()
  const src = from.currentSrc || from.src
  await nextTick()
  const to = document.querySelector(`[data-multi-slot="${props.mon.id}"] img`)?.getBoundingClientRect()
  if (!to)
    return
  const ghost = new Image()
  ghost.src = src
  Object.assign(ghost.style, {
    position: 'fixed',
    zIndex: '60',
    pointerEvents: 'none',
    objectFit: 'contain',
    transformOrigin: 'top left',
    left: `${start.left}px`,
    top: `${start.top}px`,
    width: `${start.width}px`,
    height: `${start.height}px`,
  })
  document.body.appendChild(ghost)
  ghost.animate([
    { transform: 'none' },
    { transform: `translate(${to.left - start.left}px, ${to.top - start.top}px) scale(${to.width / start.width}, ${to.height / start.height})` },
  ], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => ghost.remove()
}

function onClick() {
  if (team.toggle(props.mon) === 'added')
    fly()
}
</script>

<template>
  <button
    ref="button"
    type="button"
    class="multi-toggle"
    :class="[member ? 'is-on' : '', store.paused ? 'grayscale' : '', grid ? 'h-9 w-full' : 'w-11 self-stretch']"
    :disabled="blocked"
    :aria-pressed="member"
    :aria-label="label"
    @click.stop="onClick"
  >
    <span :class="multiExpItem.icon" class="text-2xl" aria-hidden="true" />
    <span v-if="member" class="mark" :class="idle ? 'mark-warn' : 'mark-ok'" aria-hidden="true">
      <span :class="idle ? 'i-mdi:exclamation-thick' : 'i-carbon:checkmark'" />
    </span>
  </button>
</template>

<style scoped>
.multi-toggle {
  position: relative;
  display: grid;
  flex-shrink: 0;
  place-items: center;
  min-height: 2.75rem;
  border-radius: 0.6rem;
  border: 2px solid rgb(148 163 184 / 0.7);
  color: rgb(100 116 139);
  animation: multi-enter 0.2s ease both;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}
.multi-toggle.is-on {
  border-color: rgb(219 39 119);
  background: rgb(219 39 119);
  color: #fff;
}
.multi-toggle:active {
  transform: scale(0.94);
}
.multi-toggle:disabled {
  opacity: 0.35;
}
.multi-toggle:focus-visible {
  outline: 2px solid rgb(14 165 233);
  outline-offset: 1px;
}
.dark .multi-toggle {
  color: rgb(148 163 184);
}
.dark .multi-toggle.is-on {
  color: #fff;
}
.mark {
  position: absolute;
  top: -0.25rem;
  right: -0.25rem;
  display: grid;
  width: 1.1rem;
  height: 1.1rem;
  place-items: center;
  border-radius: 999px;
  color: #fff;
  font-size: 0.75rem;
  animation: multi-pop 0.22s ease both;
}
.mark-ok {
  background: rgb(4 120 87);
}
.mark-warn {
  background: rgb(180 83 9);
}
@keyframes multi-enter {
  from {
    opacity: 0;
    transform: translateX(1rem);
  }
}
@keyframes multi-pop {
  from {
    transform: scale(0.3);
  }
  70% {
    transform: scale(1.25);
  }
}
:global(html.reduce-motion .multi-toggle),
:global(html.reduce-motion .mark) {
  animation: none;
  transition: none;
}
</style>
