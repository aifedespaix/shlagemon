<script setup lang="ts">
import { arenaChallengeKey, arenaChallengeTier, arenaFirstWinTier } from '~/data/lootbox/tiers'
import { matchupKind } from '~/utils/arenaMatchup'

/**
 * Écran de fin d'arène (victoire ou défaite), à la place des anciens dialogues.
 * Victoire : badge mis en scène, palier de capture, équipe victorieuse.
 * Défaite : bilan duel par duel, cause probable, et trois sorties
 * (même équipe, modifier l'équipe, quitter).
 */
const emit = defineEmits<{
  (e: 'collect', openBox: boolean): void
  (e: 'retry'): void
  (e: 'edit'): void
  (e: 'quit'): void
}>()

const arena = useArenaStore()
const player = usePlayerStore()
const { t } = useI18n()

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const wide = computed(() => width.value >= 720)

const won = computed(() => arena.result === 'win')
/** Boîte offerte à la première victoire de cette arène (aucune si déjà obtenue). */
const lootBox = useLootBoxStore()
const challenge = computed(() => arena.challenge)
const boxTier = computed(() => {
  const id = arena.arenaData?.id
  if (challenge.value > 0) {
    return id && lootBox.dailyAvailable(arenaChallengeKey(id, challenge.value))
      ? arenaChallengeTier[challenge.value]
      : undefined
  }
  return id && !lootBox.granted[`${id}:first`]
    ? arenaFirstWinTier[id]
    : undefined
})
const total = computed(() => arena.enemyTeam.length)
const badge = computed(() => arena.arenaData?.badge)
const capFrom = computed(() => player.captureLevelCap)
const capTo = computed(() => Math.max(player.captureLevelCap, badge.value?.levelCap ?? 0))

/** Rang du duel perdu ; -1 si on a abandonné. */
const lostIndex = computed(() => arena.duelResults.indexOf('lose'))
const wins = computed(() => arena.duelResults.filter(r => r === 'win').length)

const rows = computed(() => arena.enemyTeam.map((foe, i) => ({
  foe,
  ally: arena.team[i],
  result: arena.duelResults[i] ?? null,
})))

function typesOf(mon: { base: { types: { name: string }[] } }) {
  return mon.base.types.map(ty => t(ty.name)).join(' / ')
}

const cause = computed(() => {
  const i = lostIndex.value
  if (i < 0)
    return ''
  const ally = arena.team[i]
  const foe = arena.enemyTeam[i]
  if (!ally || !foe)
    return ''
  const params = {
    ally: t(ally.base.name),
    foe: t(foe.base.name),
    allyTypes: typesOf(ally),
    foeTypes: typesOf(foe),
    allyLvl: ally.lvl,
    foeLvl: foe.lvl,
  }
  return t(`components.arena.ResultView.cause.${matchupKind(ally, foe)}`, params)
})
</script>

<template>
  <div ref="root" class="result">
    <div class="body tiny-scrollbar" :class="{ 'is-wide': wide }">
      <section class="hero" :class="won ? 'is-win' : 'is-lose'">
        <template v-if="won">
          <img
            v-if="badge"
            class="badge"
            :src="`/icons/badges/${badge.id}.webp`"
            :alt="t(badge.name)"
          >
          <h2>
            {{ challenge > 0
              ? t('components.arena.ResultView.challengeTitle', { n: challenge })
              : t('components.arena.ResultView.winTitle', { name: badge ? t(badge.name) : '' }) }}
          </h2>
          <p>{{ t('components.arena.ResultView.winText', { n: total }) }}</p>
        </template>
        <template v-else>
          <h2 class="text-red-700 dark:text-red-400">
            {{ lostIndex >= 0
              ? t('components.arena.ResultView.loseTitle', { n: lostIndex + 1, total })
              : t('components.arena.ResultView.quitTitle') }}
          </h2>
          <p>{{ t('components.arena.ResultView.loseText', { n: wins, total }) }}</p>
        </template>
      </section>

      <section class="details">
        <div v-if="won && challenge === 0" class="reward">
          <span class="i-carbon-target reward-icon" aria-hidden="true" />
          <div class="reward-text">
            <strong>{{ t('components.arena.ResultView.capTitle') }}</strong>
            <span>{{ t('components.arena.ResultView.capText') }}</span>
          </div>
          <span class="reward-value">{{ capFrom }} → {{ capTo }}</span>
        </div>
        <div v-if="won && boxTier" class="reward">
          <span class="box-icon"><LootboxBox :tier="boxTier" /></span>
          <div class="reward-text">
            <strong>{{ t('components.arena.ResultView.boxTitle', { tier: t(`components.lootbox.tier.${boxTier}`) }) }}</strong>
            <span>{{ challenge > 0 ? t('components.arena.ResultView.boxTextChallenge') : t('components.arena.ResultView.boxText') }}</span>
          </div>
        </div>
        <div v-else-if="won && challenge > 0" class="reward is-done">
          <span class="i-carbon-time reward-icon" aria-hidden="true" />
          <div class="reward-text">
            <strong>{{ t('components.arena.ResultView.boxDoneTitle') }}</strong>
            <span>{{ t('components.arena.ResultView.boxDoneText') }}</span>
          </div>
        </div>
        <div v-else-if="cause" class="cause">
          <strong>{{ t('components.arena.ResultView.causeTitle', { n: lostIndex + 1 }) }}</strong>
          <p>{{ cause }}</p>
          <p>{{ t('components.arena.ResultView.tip') }}</p>
        </div>

        <ul class="recap">
          <li v-for="(row, i) in rows" :key="row.foe.id" class="recap-row" :class="{ 'is-skipped': !row.result }">
            <span class="rank">{{ i + 1 }}</span>
            <span class="mini">
              <ShlagemonImage :id="row.ally.base.id" :alt="t(row.ally.base.name)" :shiny="row.ally.isShiny" :ultra="row.ally.isUltra" class="h-full w-full object-contain" />
            </span>
            <span class="vs">VS</span>
            <span class="mini">
              <ShlagemonImage :id="row.foe.base.id" :alt="t(row.foe.base.name)" :shiny="row.foe.isShiny" :ultra="row.foe.isUltra" class="h-full w-full object-contain" />
            </span>
            <span class="names">{{ t(row.ally.base.name) }} · {{ t(row.foe.base.name) }}</span>
            <span
              class="chip"
              :class="[row.result ? `is-${row.result}` : '', row.result === 'win' ? 'text-green-700 dark:text-green-400' : '', row.result === 'lose' ? 'text-red-700 dark:text-red-400' : '']"
            >
              {{ row.result ? t(`components.arena.ResultView.${row.result}`) : t('components.arena.ResultView.skipped') }}
            </span>
          </li>
        </ul>
      </section>
    </div>

    <div class="foot">
      <template v-if="won">
        <UiButton
          v-if="boxTier"
          variant="tonal"
          tone="neutral"
          size="lg"
          @click="emit('collect', false)"
        >
          {{ t('components.arena.ResultView.collectKeep') }}
        </UiButton>
        <UiButton variant="plain" tone="ok" size="lg" class="grow" @click="emit('collect', true)">
          {{ boxTier ? t('components.arena.ResultView.collectOpen') : t('components.arena.ResultView.collect') }}
        </UiButton>
      </template>
      <template v-else>
        <UiButton variant="plain" tone="boss" size="lg" class="retry" @click="emit('retry')">
          {{ t('components.arena.ResultView.retry') }}
        </UiButton>
        <UiButton variant="tonal" tone="brand" @click="emit('edit')">
          {{ t('components.arena.ResultView.edit') }}
        </UiButton>
        <UiButton variant="ghost" tone="neutral" @click="emit('quit')">
          {{ t('components.arena.ResultView.quit') }}
        </UiButton>
      </template>
    </div>
  </div>
</template>

<style scoped>
.result {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px;
}
.body.is-wide {
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 32px;
  padding: 24px;
}
.body.is-wide > section {
  flex: 1;
  max-width: 420px;
}
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}
.hero h2 {
  font-size: 20px;
  font-weight: 800;
}
.hero p {
  font-size: 13px;
  opacity: 0.75;
}
.badge {
  width: 112px;
  height: 112px;
  object-fit: contain;
  filter: drop-shadow(0 4px 10px rgb(var(--brand-solid) / 0.45));
  animation: badge-in 0.6s cubic-bezier(0.2, 1.4, 0.4, 1);
}
@keyframes badge-in {
  from {
    transform: scale(0.4);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .badge {
    animation: none;
  }
}
.details {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.reward,
.cause {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid rgb(var(--brand-solid));
  background: rgb(var(--brand-solid) / 0.1);
  font-size: 13px;
}
.reward {
  align-items: center;
}
.cause {
  flex-direction: column;
  gap: 4px;
  border-color: #b45309;
  background: rgb(180 83 9 / 0.08);
}
.box-icon {
  width: 40px;
  height: 40px;
  flex: none;
}
.reward-icon {
  font-size: 24px;
}
.reward-text {
  display: flex;
  flex: 1;
  flex-direction: column;
}
.reward-text span {
  font-size: 12px;
  opacity: 0.75;
}
.reward-value {
  font-size: 18px;
  font-weight: 800;
  color: rgb(var(--brand-ink));
  white-space: nowrap;
}
.recap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  list-style: none;
}
.recap-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid rgb(148 163 184 / 0.4);
}
.recap-row.is-skipped {
  opacity: 0.55;
}
.rank {
  width: 14px;
  font-size: 12px;
  font-weight: 800;
  opacity: 0.6;
}
.mini {
  width: 30px;
  height: 30px;
  flex: none;
}
.vs {
  font-size: 10px;
  font-weight: 800;
  opacity: 0.6;
}
.names {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}
.chip {
  flex: none;
  padding: 1px 8px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 800;
  background: rgb(148 163 184 / 0.25);
}
.chip.is-win {
  background: rgb(21 128 61 / 0.18);
}
.chip.is-lose {
  background: rgb(185 28 28 / 0.16);
}
.foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid rgb(148 163 184 / 0.35);
}
.grow {
  flex: 1;
}
.foot {
  flex-wrap: wrap;
}
.retry {
  flex: 1 1 100%;
}
</style>
