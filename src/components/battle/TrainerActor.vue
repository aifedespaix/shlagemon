<script setup lang="ts">
import type { Character } from '~/type/character'

/**
 * Dresseur adverse dans la scène de combat : portrait debout avec ombre au sol,
 * respiration continue, réactions au combat et bulles de messages (taquineries,
 * encouragements, insultes). Purement décoratif : jamais cliquable.
 */
type Kind = 'start' | 'hit' | 'hurt' | 'ko' | 'you' | 'lose'
type Anim = 'talk' | 'hype' | 'rage' | 'cry' | ''

const props = defineProps<{
  character: Character
  /** Aura d'anomalie : halo violet autour du portrait. */
  corrupted?: boolean
  /** Pas encore en scène (il est sur l'écran « VS ») : caché et muet. */
  offstage?: boolean
  /** Dernier événement du combat ; la clé change à chaque événement. */
  event?: { kind: Kind, key: number }
}>()

const ANIM: Record<Kind, Anim> = {
  start: 'talk',
  hit: 'hype',
  hurt: 'talk',
  ko: 'rage',
  you: 'hype',
  lose: 'cry',
}
/** Durée de lecture : un minimum, plus environ 60 ms par caractère. */
const MIN_HOLD_MS = 3500
function holdFor(text: string) {
  return Math.min(9000, Math.max(MIN_HOLD_MS, 1800 + text.length * 70))
}
/** Situations fréquentes : on ne parle qu'à l'occasion pour ne pas saouler. */
const RARE: Kind[] = ['hit', 'hurt']

const { t, te } = useI18n()
const message = ref('')
const shown = ref(false)
const anim = ref<Anim>('')
const animKey = ref(0)
let lastSpoke = 0
/** Durée d'affichage de la bulle courante (ms). */
const hold = ref(MIN_HOLD_MS)

const { start: hide, stop: cancelHide } = useTimeoutFn(() => (shown.value = false), hold, { immediate: false })
const { start: endAnim } = useTimeoutFn(() => (anim.value = ''), 1200, { immediate: false })

function play(next: Anim) {
  anim.value = next
  animKey.value++
  endAnim()
}

/** Répliques disponibles pour ce personnage et cette situation (clés numérotées). */
function keysFor(kind: Kind): string[] {
  const keys: string[] = []
  for (let n = 1; te(`${linesPath(kind)}.${n}`); n++)
    keys.push(`${linesPath(kind)}.${n}`)
  return keys
}
function linesPath(kind: Kind) {
  return `data.trainerLines.${props.character.id}.${kind}`
}

/** Sac mélangé par situation : aucune réplique ne revient avant que les autres soient passées. */
const bags: Partial<Record<Kind, string[]>> = {}
const lastKey: Partial<Record<Kind, string>> = {}
function pick(kind: Kind): string | undefined {
  let bag = bags[kind]
  if (!bag?.length) {
    const last = lastKey[kind]
    bag = keysFor(kind)
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]]
    }
    // Évite de répéter la dernière réplique en début de nouveau sac.
    if (bag.length > 1 && bag[bag.length - 1] === last)
      bag.unshift(bag.pop()!)
    bags[kind] = bag
  }
  const key = bag.pop()
  if (key)
    lastKey[kind] = key
  return key
}
function say(kind: Kind) {
  // Uniquement des répliques propres au personnage : pas de phrase générique.
  const key = pick(kind)
  if (!key)
    return
  message.value = t(key)
  hold.value = holdFor(message.value)
  shown.value = true
  cancelHide()
  hide()
  lastSpoke = Date.now()
}

watch(() => props.event?.key, () => {
  const kind = props.event?.kind
  if (!kind)
    return
  if (RARE.includes(kind)) {
    // Réaction muette fréquente, réplique rare (6 s mini entre deux).
    if (Date.now() - lastSpoke < 9000 || Math.random() > 0.3)
      return
  }
  play(ANIM[kind])
  say(kind)
})

function enter() {
  play('talk')
  say('start')
}
onMounted(() => {
  if (!props.offstage)
    enter()
})
watch(() => props.offstage, offstage => offstage || enter())
</script>

<template>
  <div class="trainer-actor" :class="{ offstage: props.offstage }" aria-hidden="true">
    <div class="actor-body">
      <div class="actor-shadow" />
      <div :key="animKey" class="actor-sprite" :class="[anim, { corrupted: props.corrupted }]">
        <CharacterImage
          :id="props.character.id"
          :alt="props.character.name"
          :icon="props.character.icon"
          no-animation
          class="h-full w-full"
        />
      </div>
      <div class="actor-bubble" :class="{ show: shown }">
        <small>{{ props.character.name }}</small>
        {{ message }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.trainer-actor {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
}
.offstage {
  visibility: hidden;
}
.actor-body {
  position: absolute;
  right: 1%;
  top: 8%;
  width: 28%;
  height: 30%;
}
.actor-shadow {
  position: absolute;
  left: 50%;
  bottom: 2%;
  width: 70%;
  height: 8%;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(ellipse at center, var(--sc-ground-shadow, rgba(15, 23, 42, 0.22)) 0%, transparent 70%);
}
.actor-sprite {
  position: relative;
  height: 100%;
  transform-origin: 50% 100%;
  animation: actor-idle 3.2s ease-in-out infinite;
}
.actor-sprite.corrupted {
  filter: drop-shadow(0 0 5px rgb(192 77 255 / 0.9)) drop-shadow(0 0 16px rgb(192 77 255 / 0.5));
}
.actor-sprite.talk {
  animation: actor-talk 0.5s ease-in-out 2;
}
.actor-sprite.hype {
  animation: actor-hype 0.35s ease-out 3;
}
.actor-sprite.rage {
  animation: actor-rage 0.12s linear 6;
}
.actor-sprite.cry {
  animation: actor-cry 0.9s ease-in-out 2;
}
/* Bulle posée sur le bas du portrait : le haut de la scène est masqué par l'interface. */
.actor-bubble {
  position: absolute;
  right: 42%;
  bottom: 0;
  z-index: 2;
  width: max-content;
  max-width: min(150px, 52vw);
  padding: 6px 9px;
  border: 2px solid #0f172a;
  border-radius: 12px;
  background: #fff;
  color: #0f172a;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.25;
  opacity: 0;
  transform: translateY(6px) scale(0.85);
  transform-origin: 85% 100%;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}
.actor-bubble.show {
  opacity: 1;
  transform: none;
}
.actor-bubble small {
  display: block;
  margin-bottom: 2px;
  color: #64748b;
  font-size: 10px;
  font-weight: 600;
}
@container scene (min-width: 700px) {
  .actor-body {
    right: 1.5%;
    top: 18%;
    width: 18%;
    height: 48%;
  }
  .actor-bubble {
    right: 0;
    bottom: 4%;
    max-width: 210px;
    font-size: 13px;
  }
}
@keyframes actor-idle {
  0%,
  100% {
    transform: scale(1, 1);
  }
  50% {
    transform: scale(1.02, 0.975);
  }
}
@keyframes actor-talk {
  0%,
  100% {
    transform: translateY(0) rotate(0);
  }
  30% {
    transform: translateY(-6%) rotate(-3deg);
  }
  60% {
    transform: translateY(0) rotate(2deg);
  }
}
@keyframes actor-hype {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-10%);
  }
}
@keyframes actor-rage {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-4px);
  }
  75% {
    transform: translateX(4px);
  }
}
@keyframes actor-cry {
  0%,
  100% {
    transform: rotate(0);
  }
  50% {
    transform: rotate(-5deg);
  }
}
</style>
