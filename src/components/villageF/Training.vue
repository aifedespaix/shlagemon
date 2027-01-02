<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import type { VfGame } from '~/stores/villageF'
import { VF_MISSIONS, VF_TAGS_MAX } from '~/data/villageF'
import { zonesData } from '~/data/zones'

/**
 * L'entraînement : les mini-jeux à volonté. Rien n'y libère un village, on n'y
 * garde qu'un meilleur score. Un jeu s'y ouvre une fois joué depuis un plan.
 */
const emit = defineEmits<{
  open: [view: { name: 'radio' | 'raid' | 'douane' | 'tags', mission: VfMissionId, practice: true }]
}>()

const k = 'components.villageF.Training'
const { t } = useI18n()
const vf = useVillageFStore()
const audio = useAudioStore()

const GAMES: { id: VfGame, place: 'radio' | 'douane' | 'wall' | 'boat', view: 'radio' | 'douane' | 'tags' | 'raid' }[] = [
  { id: 'radio', place: 'radio', view: 'radio' },
  { id: 'douane', place: 'douane', view: 'douane' },
  { id: 'wall', place: 'wall', view: 'tags' },
  { id: 'raid', place: 'boat', view: 'raid' },
]

const games = computed(() => {
  const played = {
    radio: vf.radio,
    douane: vf.customs,
    wall: vf.tags,
    raid: vf.raid,
  }
  return GAMES.map((game) => {
    // On s'entraîne au niveau du village le plus dur où l'on a déjà joué.
    const mission = [...VF_MISSIONS].reverse().find(m => played[game.id][m.id] !== undefined)
    const best = vf.practiceBest[game.id]
    return {
      ...game,
      mission: mission?.id,
      level: mission
        ? t(zonesData.find(z => z.id === mission.village)!.name)
        : '',
      best: best === undefined
        ? ''
        : game.id === 'douane'
          ? t(`${k}.best.douane`, {
              n: best > 0
                ? `+${best}`
                : best,
            })
          : game.id === 'wall'
            ? t(`${k}.best.wall`, { n: best, max: VF_TAGS_MAX })
            : '★'.repeat(best) + '☆'.repeat(Math.max(0, 3 - best)),
    }
  })
})

const refused = ref<VfGame>()
function play(game: typeof games.value[number]) {
  if (!game.mission) {
    refused.value = game.id
    audio.playSynthSfx('vfDeny')
    return
  }
  audio.playSynthSfx('vfTap')
  emit('open', { name: game.view, mission: game.mission, practice: true })
}
</script>

<template>
  <div class="yard" data-test="vf-training">
    <p class="yard__intro">
      {{ t(`${k}.intro`) }}
    </p>
    <ul class="yard__games">
      <li v-for="g in games" :key="g.id" class="min-h-0">
        <button
          type="button"
          class="game"
          :class="{ 'game--locked': !g.mission }"
          :aria-disabled="!g.mission"
          :data-test="`vf-train-${g.id}`"
          @click="play(g)"
        >
          <span class="game__art"><VillageFPlace :kind="g.place" /></span>
          <b class="game__name">
            <span v-if="!g.mission" class="i-mdi:lock" aria-hidden="true" />
            {{ t(`${k}.game.${g.id}`) }}
          </b>
          <span class="game__info">{{ !g.mission ? t(`${k}.${refused === g.id ? 'refuse' : 'locked'}`) : g.best || g.level }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.yard {
  container: yard / size;
  display: flex;
  min-height: 0;
  flex: 1;
  width: 100%;
  flex-direction: column;
  gap: 0.5rem;
  overflow-y: auto;
  padding: 0.5rem;
  border: 3px solid #15131c;
  border-radius: 0.875rem;
  background: #cdb58a;
  color: #15131c;
}
:global(html.dark .yard) {
  background: #3a3024;
  color: #f4f1ea;
}
.yard__intro {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 800;
  text-align: center;
}
.yard__games {
  display: grid;
  flex: 1;
  width: 100%;
  max-width: 48rem;
  max-height: 32rem;
  margin: auto;
  padding: 0;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(7rem, 1fr);
  gap: 0.5rem;
  list-style: none;
}
@container yard (min-width: 40rem) {
  .yard__games {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    max-height: 16rem;
  }
}
.game {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  gap: 0.125rem;
  padding: 0.375rem;
  border: 3px solid #15131c;
  border-radius: 0.625rem;
  background: #fbf9f4;
  color: #15131c;
  cursor: pointer;
}
.game:active {
  transform: scale(0.97);
}
.game--locked {
  background: #d9d4cc;
  color: #4b4756;
}
.game--locked .game__art {
  filter: grayscale(1) contrast(0.7);
}
:global(html.dark .game) {
  background: #201d29;
  color: #f4f1ea;
}
:global(html.dark .game--locked) {
  background: #2f2c38;
  color: #bdb8c6;
}
.game__art {
  position: relative;
  width: 100%;
  min-height: 0;
  flex: 1;
}
.game__art > * {
  position: absolute;
  inset: 0;
  height: 100%;
}
.game__name {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.875rem;
}
.game__info {
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
}
</style>
