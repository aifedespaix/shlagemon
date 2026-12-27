<script setup lang="ts">
/** Au bord de la piste : le morceau (écouté en direct), la difficulté, le verre, puis « Danser ». */
import { clubTracks, getClubTrack } from '~/data/nightclub/tracks'
import { formatCompact } from '~/utils/formatCompact'
import { CLUB_LEVELS, DRUNK_TIP_STEP, FULL_TIPS_PER_DAY } from '~/utils/rhythm'

const emit = defineEmits<{ dance: [] }>()
const { t, locale } = useI18n()
const club = useNightclubStore()
const bar = useBarStore()
const audio = useAudioStore()
const player = useClubPlayer()
const drinkSound = useDrinkSound()

function drink() {
  if (bar.takeDrink())
    drinkSound()
}

const root = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(root)
const wide = computed(() => width.value > height.value * 1.1)
const track = computed(() => getClubTrack(club.trackId))
const rules = ref(false)
const calibration = ref(false)

/**
 * Extrait en boucle du morceau choisi, à partir de son premier drop.
 *
 * @param lead - Silence avant la reprise, le temps du scratch, en ms.
 */
async function preview(lead = 0) {
  const chosen = track.value
  try {
    await player.load(chosen.url)
    if (chosen.id !== club.trackId)
      return
    const drop = chosen.sections.find(s => s[0] === 'drop')?.[1] ?? 0
    await player.play(chosen.url, drop, lead, true)
  }
  catch {
    // Pas d'extrait (réseau coupé, pas de son) : la danse le redira.
  }
}

// Changer de disque : un coup de scratch, puis le suivant tombe.
watch(() => club.trackId, () => preview(player.scratch()))
onMounted(() => preview())

const visibility = useDocumentVisibility()
watch(visibility, value => value === 'hidden'
  ? player.stop()
  : preview())

function choose(id: string) {
  if (club.trackId === id)
    preview()
  club.trackId = id
}
</script>

<template>
  <div ref="root" class="club-lobby" :class="{ 'is-wide': wide }">
    <NightclubScene class="stage" :record="track.id" :bpm="track.bpm" :hue="track.hue" :hype="0.6" />

    <div class="sheet">
      <ul class="tracks" role="radiogroup" :aria-label="t('components.nightclub.Lobby.tracks')">
        <li v-for="item in clubTracks" :key="item.id">
          <button
            type="button"
            role="radio"
            class="track"
            :aria-checked="item.id === club.trackId"
            :style="{ '--hue': item.hue }"
            @click="choose(item.id)"
          >
            <span class="disc" aria-hidden="true" />
            <span class="min-w-0 flex-1 text-left">
              <b class="block truncate">{{ item.title }}</b>
              <small class="block truncate opacity-70">{{ item.style }} · {{ item.bpm }} BPM</small>
            </span>
            <span v-if="club.record(item.id, club.level)" class="rank" :class="`rank-${club.record(item.id, club.level)!.rank}`">
              {{ club.record(item.id, club.level)!.rank }}
              <i v-if="club.record(item.id, club.level)!.fullCombo" class="i-carbon:star-filled" aria-hidden="true" />
            </span>
          </button>
        </li>
      </ul>

      <div class="levels" role="radiogroup" :aria-label="t('components.nightclub.Lobby.level')">
        <button
          v-for="level in CLUB_LEVELS"
          :key="level"
          type="button"
          role="radio"
          :aria-checked="club.level === level"
          @click="club.level = level"
        >
          {{ t(`components.nightclub.Lobby.levels.${level}`) }}
        </button>
      </div>

      <div class="actions">
        <UiButton
          variant="outline"
          tone="neutral"
          size="lg"
          native-type="button"
          :class="{ 'opacity-50': !bar.canAffordClubDrink }"
          :aria-label="t('components.nightclub.Lobby.drink', { price: bar.clubDrinkPrice })"
          @click="drink"
        >
          <span class="i-game-icons:beer-stein" aria-hidden="true" />
          <span class="text-xs">{{ formatCompact(bar.clubDrinkPrice, locale) }}</span>
        </UiButton>
        <UiButton variant="plain" size="lg" class="min-h-12 flex-1" native-type="button" data-test="club-dance" @click="emit('dance')">
          <span class="i-carbon:music" aria-hidden="true" />
          {{ t('components.nightclub.Lobby.dance') }}
        </UiButton>
        <button type="button" class="icon-btn" :aria-label="t('components.nightclub.Lobby.calibration')" @click="calibration = true">
          <span class="i-carbon:settings-adjust" aria-hidden="true" />
        </button>
        <button type="button" class="icon-btn" :aria-label="t('components.nightclub.Lobby.rules')" @click="rules = true">
          <span class="i-carbon:gift" aria-hidden="true" />
        </button>
      </div>

      <p v-if="!audio.isMusicEnabled" class="note">
        {{ t('components.nightclub.Lobby.muted') }}
        <button type="button" class="underline" @click="audio.isMusicEnabled = true; preview()">
          {{ t('components.nightclub.Lobby.unmute') }}
        </button>
      </p>
      <p v-else-if="bar.drunkLevel" class="note">
        {{ t('components.nightclub.Lobby.drunk', { bonus: Math.round(bar.drunkLevel * DRUNK_TIP_STEP * 100) }) }}
      </p>
    </div>

    <UiModal v-model="rules" size="sm" :title="t('components.nightclub.Lobby.rules')">
      <ul class="m-0 flex flex-col list-none gap-3 p-0 text-sm">
        <li v-for="(icon, key) in { tip: 'i-carbon:currency-dollar', box: 'i-carbon:gift', vinyl: 'i-carbon:music', drunk: 'i-game-icons:beer-stein', how: 'i-carbon:touch-1' }" :key="key" class="flex gap-2">
          <span :class="icon" class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{{ t(`components.nightclub.Lobby.help.${key}`, { n: FULL_TIPS_PER_DAY }) }}</span>
        </li>
      </ul>
    </UiModal>

    <UiModal v-model="calibration" size="sm" :title="t('components.nightclub.Lobby.calibration')">
      <div class="flex flex-col gap-3 text-sm">
        <p class="m-0">
          {{ t('components.nightclub.Lobby.calibrationHelp') }}
        </p>
        <div class="flex items-center justify-between gap-3">
          <UiButton variant="tonal" tone="neutral" size="lg" native-type="button" :disabled="club.offsetMs <= -300" @click="club.offsetMs -= 20">
            −20
          </UiButton>
          <b class="text-lg tabular-nums">{{ club.offsetMs > 0 ? '+' : '' }}{{ club.offsetMs }} ms</b>
          <UiButton variant="tonal" tone="neutral" size="lg" native-type="button" :disabled="club.offsetMs >= 400" @click="club.offsetMs += 20">
            +20
          </UiButton>
        </div>
      </div>
    </UiModal>
  </div>
</template>

<style scoped>
.club-lobby {
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 0.4rem;
}
.stage {
  flex: 0 1 30%;
  min-height: 5.5rem;
  border-radius: 0.75rem;
}
.sheet {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  gap: 0.4rem;
}
.is-wide {
  flex-direction: row;
}
.is-wide .stage {
  flex: 1;
}
.is-wide .sheet {
  flex: 0 0 24rem;
}
.tracks {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  gap: 0.3rem;
  margin: 0;
  padding: 2px;
  overflow-y: auto;
  list-style: none;
}
.track {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.2rem 0.6rem;
  border: 2px solid rgb(128 128 150 / 0.25);
  border-radius: 0.75rem;
  cursor: pointer;
}
.track[aria-checked='true'] {
  border-color: hsl(var(--hue) 85% 52%);
  background: hsl(var(--hue) 85% 52% / 0.14);
}
.disc {
  flex: none;
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    #fff 0 8%,
    hsl(var(--hue) 85% 55%) 10% 32%,
    #15101f 34% 60%,
    #3b3450 62%,
    #15101f 66%
  );
}
.track[aria-checked='true'] .disc {
  animation: vinyl 1.8s linear infinite;
  outline: 2px dashed hsl(var(--hue) 85% 55%);
}
@keyframes vinyl {
  to {
    transform: rotate(360deg);
  }
}
.rank {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 1.25rem;
  font-weight: 900;
}
.rank i {
  font-size: 0.8rem;
  color: #e8a200;
}
.rank-S {
  color: #e8a200;
}
.rank-A {
  color: #3d9a1f;
}
.rank-B {
  color: #1b8fc4;
}
.levels {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.3rem;
}
.levels button {
  min-height: 2.5rem;
  border: 2px solid rgb(128 128 150 / 0.25);
  border-radius: 0.75rem;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}
.levels button[aria-checked='true'] {
  border-color: #e5268a;
  background: #e5268a;
  color: #fff;
}
.actions {
  display: flex;
  align-items: stretch;
  gap: 0.4rem;
}
.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  min-height: 3rem;
  border-radius: 0.75rem;
  border: 2px solid rgb(128 128 150 / 0.25);
  font-size: 1.15rem;
  cursor: pointer;
}
.note {
  margin: 0;
  text-align: center;
  font-size: 0.75rem;
}
</style>
