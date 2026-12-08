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
  /** Dernier événement du combat ; la clé change à chaque événement. */
  event?: { kind: Kind, key: number }
}>()

/** Nombre de répliques par situation dans le fichier i18n. */
const LINES: Record<Kind, number> = {
  start: 3,
  hit: 4,
  hurt: 3,
  ko: 3,
  you: 3,
  lose: 3,
}
const ANIM: Record<Kind, Anim> = {
  start: 'talk',
  hit: 'hype',
  hurt: 'talk',
  ko: 'rage',
  you: 'hype',
  lose: 'cry',
}
/** Situations fréquentes : on ne parle qu'à l'occasion pour ne pas saouler. */
const RARE: Kind[] = ['hit', 'hurt']

const { t, te } = useI18n()
const message = ref('')
const shown = ref(false)
const anim = ref<Anim>('')
const animKey = ref(0)
let lastSpoke = 0

const { start: hide } = useTimeoutFn(() => (shown.value = false), 2800, { immediate: false })
const { start: endAnim } = useTimeoutFn(() => (anim.value = ''), 1200, { immediate: false })

function play(next: Anim) {
  anim.value = next
  animKey.value++
  endAnim()
}

function say(kind: Kind) {
  // Réplique propre au personnage si elle existe (une fois sur deux), sinon générique.
  const own = `data.trainerLines.${props.character.id}.${kind}`
  if (kind !== 'hit' && kind !== 'hurt' && te(own) && Math.random() < 0.6) {
    message.value = t(own)
  }
  else {
    const n = 1 + Math.floor(Math.random() * LINES[kind])
    message.value = t(`components.battle.TrainerActor.${kind}.${n}`)
  }
  shown.value = true
  hide()
  lastSpoke = Date.now()
}

watch(() => props.event?.key, () => {
  const kind = props.event?.kind
  if (!kind)
    return
  if (RARE.includes(kind)) {
    // Réaction muette fréquente, réplique rare (6 s mini entre deux).
    if (Date.now() - lastSpoke < 6000 || Math.random() > 0.3)
      return
  }
  play(ANIM[kind])
  say(kind)
})

onMounted(() => {
  play('talk')
  say('start')
})
</script>

<template>
  <div class="trainer-actor" aria-hidden="true">
    <div class="actor-body">
      <div class="actor-shadow" />
      <div :key="animKey" class="actor-sprite" :class="anim">
        <CharacterImage
          :id="props.character.id"
          :alt="props.character.name"
          :icon="props.character.icon"
          class="h-full w-full"
        />
      </div>
    </div>
    <div class="actor-bubble" :class="{ show: shown }">
      <small>{{ props.character.name }}</small>
      {{ message }}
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
.actor-bubble {
  position: absolute;
  right: 6%;
  top: 41%;
  width: max-content;
  max-width: 150px;
  padding: 6px 9px;
  border: 2px solid #0f172a;
  border-radius: 12px;
  background: #fff;
  color: #0f172a;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.25;
  opacity: 0;
  transform: scale(0.8);
  transform-origin: 85% 0;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}
.actor-bubble.show {
  opacity: 1;
  transform: scale(1);
}
.actor-bubble small {
  display: block;
  margin-bottom: 2px;
  color: #64748b;
  font-size: 10px;
  font-weight: 600;
}
/* Queue vers le haut, en direction du dresseur. */
.actor-bubble::after {
  content: '';
  position: absolute;
  top: -7px;
  right: 22px;
  width: 10px;
  height: 10px;
  border-top: 2px solid #0f172a;
  border-left: 2px solid #0f172a;
  background: #fff;
  transform: rotate(45deg);
}
@container scene (min-width: 700px) {
  .actor-body {
    right: 1.5%;
    top: 18%;
    width: 18%;
    height: 48%;
  }
  .actor-bubble {
    right: 2%;
    top: 4%;
    max-width: 190px;
  }
  .actor-bubble::after {
    top: auto;
    bottom: -7px;
    transform: rotate(225deg);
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
