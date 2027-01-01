<script setup lang="ts">
import { arenas } from '~/data/arenas'
import { arenaChallengeKey, arenaChallengeTier } from '~/data/lootbox/tiers'
import { challengeProfile, challengeTiers } from '~/utils/arenaChallenge'
import { MAX_ARENA_LEVEL_GAP } from '~/utils/arenaMatchup'

/**
 * Accueil de l'arène : qui t'attend, les règles, les six adversaires (types bien
 * visibles), la récompense et l'état des autres arènes. Remplace l'ancien dialogue.
 */
const emit = defineEmits<{
  (e: 'start'): void
}>()

const arena = useArenaStore()
const player = usePlayerStore()
const dialog = useDialogStore()
const { t } = useI18n()

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const wide = computed(() => width.value >= 720)

const data = computed(() => arena.arenaData)
const keeper = computed(() => arena.keeper!)
const progress = useZoneProgressStore()
const zone = useZoneStore()
const isChallenge = computed(() => arena.challenge > 0)
const cleared = computed(() => progress.getChallengeCleared(zone.current.id))
const anomaly = useAnomalyStore()
const tiers = computed(() => challengeTiers(anomaly.active))
const lootBox = useLootBoxStore()
/** Le palier peut-il encore donner sa boîte aujourd'hui ? */
function boxReady(n: number) {
  return !!data.value && lootBox.dailyAvailable(arenaChallengeKey(data.value.id, n))
}
/** Niveau affiché sur chaque palier. */
function tierLevel(n: 1 | 2 | 3 | 4) {
  return data.value
    ? challengeProfile(data.value.level, n).level
    : 0
}
/** Ce que demande le palier choisi (tous les adversaires se valent). */
const selected = computed(() => data.value && arena.challenge > 0
  ? challengeProfile(data.value.level, arena.challenge as 1 | 2 | 3 | 4)
  : null)
/** La boîte du jour de ce palier est déjà prise : on le dit avant le combat. */
const noBox = computed(() => arena.challenge > 0 && !boxReady(arena.challenge))
function pickTier(n: 1 | 2 | 3 | 4) {
  if (data.value)
    arena.setArena(data.value, n)
}
const firstVisit = computed(() => !dialog.isDone('arenaWelcomeIntro'))

function stateOf(id: string, required?: string): 'done' | 'current' | 'locked' {
  if (player.hasBadge(id))
    return 'done'
  if (required && !player.hasBadge(required))
    return 'locked'
  return 'current'
}
const list = computed(() => arenas.map(a => ({
  id: a.id,
  name: t(a.badge.name),
  badgeId: a.badge.id,
  level: a.level,
  cap: a.badge.levelCap,
  state: a.id === data.value?.id
    ? 'here' as const
    : stateOf(a.id, a.requiredBadgeId),
})))

function start() {
  dialog.markDone('arenaWelcomeIntro')
  emit('start')
}
</script>

<template>
  <div v-if="data" ref="root" class="hub">
    <div class="body tiny-scrollbar" :class="{ 'is-wide': wide }">
      <section class="main">
        <div class="leader">
          <div class="avatar">
            <CharacterImage :id="keeper.id" :alt="keeper.name" :icon="keeper.icon" class="object-contain" />
          </div>
          <div class="bubble">
            <strong>{{ keeper.name }}</strong>
            <p v-if="arena.occupier">
              {{ t(`data.villageOccupation.arena.${arena.occupier.id}.${isChallenge ? 'challenge' : firstVisit ? 'intro' : 'back'}`, { levelCap: data.badge.levelCap }) }}
            </p>
            <p v-else-if="isChallenge">
              {{ t('components.arena.Hub.challengeIntro') }}
            </p>
            <p v-else>
              {{ firstVisit
                ? t('components.arena.Hub.intro', { levelCap: data.badge.levelCap })
                : t('components.arena.Hub.back', { levelCap: data.badge.levelCap }) }}
            </p>
          </div>
        </div>

        <div v-if="isChallenge" class="challenge">
          <h3>{{ t('components.arena.Hub.challengeTitle') }}</h3>
          <div class="tiers" role="radiogroup" :aria-label="t('components.arena.Hub.challengeTitle')">
            <button
              v-for="n in tiers"
              :key="n"
              type="button"
              role="radio"
              class="tier"
              :class="{ 'is-on': arena.challenge === n }"
              :aria-checked="arena.challenge === n"
              @click="pickTier(n)"
            >
              <strong>{{ n === 4 ? t('components.arena.Hub.anomalyTier') : t('components.arena.Hub.level', { n: tierLevel(n) }) }}</strong>
              <small>{{ boxReady(n) ? t(`components.arena.Hub.tier.${arenaChallengeTier[n]}`) : t('components.arena.Hub.boxTomorrow') }}</small>
              <span v-if="cleared >= n" class="i-carbon-checkmark tier-done" aria-hidden="true" />
            </button>
          </div>
          <p v-if="selected" class="foes-hint">
            {{ t('components.arena.Hub.challengeNeeds', { level: selected.level, rarity: selected.rarity, min: selected.level - MAX_ARENA_LEVEL_GAP }) }}
            <template v-if="selected.kit">
              {{ t('components.arena.Hub.challengeKit') }}
            </template>
          </p>
          <p class="foes-hint">
            {{ t('components.arena.Hub.challengeHint') }}
          </p>
        </div>

        <ul class="rules">
          <li><span class="i-carbon-fire" aria-hidden="true" />{{ t('components.arena.Hub.ruleDuels', { n: arena.lineup.length }) }}</li>
          <li><span class="i-carbon-touch-1-filled" aria-hidden="true" />{{ t('components.arena.Hub.ruleAuto') }}</li>
          <li><span class="i-carbon-warning-alt" aria-hidden="true" />{{ t('components.arena.Hub.ruleLose') }}</li>
        </ul>

        <div class="foes">
          <h3>{{ t('components.arena.Hub.foes') }}</h3>
          <ul class="foe-row">
            <li v-for="(foe, i) in arena.lineupDex" :key="foe.id" class="foe">
              <span class="foe-rank">{{ i + 1 }}</span>
              <span class="foe-img">
                <ShlagemonImage :id="foe.base.id" :alt="t(foe.base.name)" :shiny="foe.isShiny" :ultra="foe.isUltra" class="h-full w-full object-contain" />
              </span>
              <span class="foe-lvl">{{ t('components.arena.Hub.level', { n: foe.lvl }) }}</span>
              <span class="foe-types">
                <ShlagemonTypeIcon v-for="type in foe.base.types" :key="type.id" :value="type" size="lg" />
              </span>
            </li>
          </ul>
          <p class="foes-hint">
            {{ t('components.arena.Hub.typesHint') }}
          </p>
        </div>

        <div v-if="!isChallenge" class="reward">
          <img class="reward-badge" :src="`/icons/badges/${data.badge.id}.webp`" :alt="t(data.badge.name)">
          <div class="reward-text">
            <strong>{{ t(data.badge.name) }}</strong>
            <span>{{ t('components.arena.Hub.reward', { n: data.badge.levelCap }) }}</span>
          </div>
        </div>
      </section>

      <section class="others">
        <h3>{{ t('components.arena.Hub.others') }}</h3>
        <ul class="arena-list">
          <li v-for="a in list" :key="a.id" class="arena-row" :class="`is-${a.state}`">
            <img class="arena-badge" :src="`/icons/badges/${a.badgeId}.webp`" alt="">
            <span class="arena-text">
              <strong>{{ a.name }}</strong>
              <small>{{ t('components.arena.Hub.arenaLine', { level: a.level, cap: a.cap }) }}</small>
            </span>
            <span class="arena-state">{{ t(`components.arena.Hub.state.${a.state}`) }}</span>
          </li>
        </ul>
      </section>
    </div>

    <div class="foot">
      <p v-if="noBox" class="no-box" role="status">
        <span class="i-carbon-time" aria-hidden="true" />
        {{ t('components.arena.Hub.noBox') }}
      </p>
      <UiButton variant="plain" tone="boss" size="lg" class="start" @click="start">
        {{ t('components.arena.Hub.start') }}
      </UiButton>
    </div>
  </div>
</template>

<style scoped>
.hub {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  min-height: 0;
}
.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 12px;
}
.body.is-wide {
  flex-direction: row;
  align-items: flex-start;
  justify-content: center;
  gap: 32px;
  padding: 20px;
}
.main {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.is-wide .main {
  flex: 1;
  max-width: 520px;
}
.is-wide .others {
  width: 280px;
}
h3 {
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.65;
  margin-bottom: 6px;
}
.leader {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}
.avatar {
  width: 72px;
  height: 72px;
  flex: none;
  border-radius: 16px;
  overflow: hidden;
  background: rgb(var(--brand-solid) / 0.12);
}
.bubble {
  position: relative;
  flex: 1;
  padding: 8px 12px;
  border-radius: 14px;
  border: 1.5px solid rgb(148 163 184 / 0.5);
  font-size: 13px;
}
.bubble p {
  margin-top: 2px;
}
.rules {
  display: flex;
  flex-direction: column;
  gap: 6px;
  list-style: none;
  font-size: 13px;
}
.rules li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rules li > span {
  font-size: 18px;
  flex: none;
  color: rgb(var(--brand-ink));
}
.foe-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  list-style: none;
}
.is-wide .foe-row {
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
.foe {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  border-radius: 12px;
  border: 2px solid #ef4444;
}
.foe-rank {
  position: absolute;
  top: -8px;
  left: -6px;
  min-width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border-radius: 99px;
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
}
.foe-img {
  width: 52px;
  height: 52px;
}
.foe-lvl {
  font-size: 11px;
  font-weight: 700;
  opacity: 0.75;
}
.foe-types {
  display: flex;
  gap: 4px;
}
.foes-hint {
  margin-top: 6px;
  font-size: 12px;
  opacity: 0.7;
}
.reward {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid rgb(var(--brand-solid));
  background: rgb(var(--brand-solid) / 0.1);
}
.reward-badge {
  width: 44px;
  height: 44px;
  object-fit: contain;
}
.reward-text {
  display: flex;
  flex-direction: column;
  font-size: 13px;
}
.reward-text span {
  font-size: 12px;
  opacity: 0.75;
}
.tiers {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(64px, 1fr));
  gap: 8px;
}
.tier {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 4px;
  border-radius: 12px;
  border: 1.5px solid rgb(148 163 184 / 0.5);
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.tier.is-on {
  border-color: rgb(var(--brand-solid));
  background: rgb(var(--brand-solid) / 0.12);
}
.tier strong {
  font-size: 15px;
}
.tier small {
  font-size: 11px;
  opacity: 0.8;
}
.tier-done {
  position: absolute;
  top: 4px;
  right: 4px;
  font-size: 14px;
  color: #15803d;
}
.arena-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  list-style: none;
}
.arena-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid rgb(148 163 184 / 0.4);
}
.arena-row.is-here {
  border: 2px solid #ef4444;
}
.arena-row.is-locked {
  opacity: 0.55;
}
.arena-row.is-locked .arena-badge {
  filter: grayscale(1);
}
.arena-badge {
  width: 32px;
  height: 32px;
  object-fit: contain;
  flex: none;
}
.arena-text {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  font-size: 13px;
}
.arena-text small {
  font-size: 11px;
  opacity: 0.7;
}
.arena-state {
  flex: none;
  font-size: 11px;
  font-weight: 800;
  padding: 1px 8px;
  border-radius: 99px;
  background: rgb(148 163 184 / 0.25);
}
.foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid rgb(148 163 184 / 0.35);
}
.foot {
  flex-wrap: wrap;
}
.no-box {
  display: flex;
  flex: 1 1 100%;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  color: #b45309;
}
:global(html.dark .no-box) {
  color: #fbbf24;
}
.start {
  flex: 1;
}
</style>
