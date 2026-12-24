<script setup lang="ts">
import type { LootTierId } from '~/type/lootbox'
import { LOGIN_CYCLE_DAYS, loginRewardTier } from '~/data/loginCalendar/rewards'
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Récompense quotidienne : s'ouvre seule à la première ouverture du jeu de la
 * journée (une fois l'aventure commencée) et depuis Paramètres > Général.
 *
 * Les 30 jours sont posés sur un chemin en serpentin (5 par rangée, la
 * dernière case de chaque rangée est un palier). La boîte du jour est dans le
 * pied de la modale, toujours visible : elle se secoue, s'ouvre et éclate au
 * clic sur « Récupérer ». Trois états : à récupérer, récupérée, déjà prise
 * (compte à rebours).
 */
const calendar = useLoginCalendarStore()
const gameState = useGameStateStore()
const lootModal = useLootBoxModalStore()
const audio = useAudioStore()
const reduced = useReducedMotion()
const { t } = useI18n()

const show = ref(false)
const gained = ref<{ day: number, tier: LootTierId, boxId: string | null } | null>(null)
const claiming = ref(false)
const burstRank = ref<0 | 1 | 2 | 3 | null>(null)
const burstKey = ref(0)
const now = ref(Date.now())
const { pause, resume } = useIntervalFn(() => (now.value = Date.now()), 1000, { immediate: false })

let curEl: HTMLElement | null = null
const timers: ReturnType<typeof setTimeout>[] = []
function later(fn: () => void, ms: number) {
  timers.push(setTimeout(fn, ms))
}

const phase = computed<'ready' | 'claiming' | 'claimed' | 'waiting'>(() => {
  if (claiming.value)
    return 'claiming'
  if (gained.value)
    return 'claimed'
  return calendar.canClaim(now.value)
    ? 'ready'
    : 'waiting'
})

/** Jour de la boîte mise en avant (celle du jour). */
const todayDay = computed(() => {
  if (phase.value === 'claimed' && gained.value)
    return gained.value.day
  if (phase.value === 'waiting')
    return calendar.done || 1
  return calendar.nextDay
})
const todayTier = computed<LootTierId>(() => gained.value?.tier ?? loginRewardTier(todayDay.value))
const todayRank = computed(() => tierRank(todayTier.value) as 0 | 1 | 2 | 3)
const doneCount = computed(() => calendar.done)
const streak = computed(() => phase.value === 'claimed'
  ? calendar.streak
  : calendar.currentStreak(now.value))

const rows = computed(() => Array.from({ length: LOGIN_CYCLE_DAYS / 5 }, (_, k) => {
  const doneInRow = Math.max(0, Math.min(5, doneCount.value - k * 5))
  return {
    k,
    reverse: k % 2 === 1,
    turn: k < LOGIN_CYCLE_DAYS / 5 - 1,
    filled: doneCount.value > k * 5 + 5,
    fill: doneInRow <= 1
      ? 0
      : (doneInRow - 1) / 4 * 80,
    cells: Array.from({ length: 5 }, (_, i) => {
      const day = k * 5 + i + 1
      const tier = loginRewardTier(day)
      return {
        day,
        tier,
        rank: tierRank(tier),
        done: day <= doneCount.value,
        cur: day === todayDay.value,
        popped: !!gained.value && day === gained.value.day,
      }
    }),
  }
}))

function tierName(tier: LootTierId) {
  return t(`components.loginCalendar.Modal.tiers.${tier}`)
}

/** Message de série : état de la flamme puis objectif (prochain palier). */
const message = computed(() => {
  const n = streak.value
  const ready = phase.value === 'ready' || phase.value === 'claiming'
  const d = ready
    ? todayDay.value
    : doneCount.value
  let head = ''
  if (ready && n === 0 && calendar.total > 0)
    head = t('components.loginCalendar.Modal.msgBroken')
  else if (ready && calendar.total === 0)
    head = t('components.loginCalendar.Modal.msgFirst')
  else if (n >= 7)
    head = t('components.loginCalendar.Modal.msgHot', { n })
  else if (n >= 2)
    head = t('components.loginCalendar.Modal.msgStreak', { n })
  else if (n === 1)
    head = t('components.loginCalendar.Modal.msgStarted')
  if (ready && n === 0 && calendar.total > 0)
    return head
  if (!ready && d >= LOGIN_CYCLE_DAYS)
    return `${head} ${t('components.loginCalendar.Modal.msgCycleEnd')}`.trim()
  let m = ready
    ? d
    : Math.min(LOGIN_CYCLE_DAYS, d + 1)
  while (m % 5 !== 0)
    m++
  const left = m - d
  const tier = tierName(loginRewardTier(m))
  const tail = left === 0
    ? t('components.loginCalendar.Modal.msgToday', { tier })
    : t(left === 1
        ? 'components.loginCalendar.Modal.msgLeftOne'
        : 'components.loginCalendar.Modal.msgLeftMany', { n: left, tier, day: m })
  return `${head} ${tail}`.trim()
})

const countdown = computed(() => {
  const s = Math.max(0, Math.ceil((calendar.nextAvailableAt(now.value) - now.value) / 1000))
  const p = (v: number) => String(v).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`
})

const shakeLevel = computed<0 | 1 | 2 | 3>(() => phase.value === 'claiming'
  ? ([1, 1, 2, 3] as const)[todayRank.value]
  : 0)

function claim() {
  if (claiming.value || !calendar.canClaim())
    return
  if (reduced.value) {
    finishClaim()
    return
  }
  claiming.value = true
  audio.playSynthSfx(todayRank.value >= 2
    ? 'lootChargeBig'
    : 'lootCharge')
  later(finishClaim, [650, 850, 1050, 1300][todayRank.value])
}

const jingles = [
  'lootNormal',
  'lootRare',
  'lootEpic',
  'lootLegendary',
] as const
function finishClaim() {
  const res = calendar.claim()
  claiming.value = false
  if (!res)
    return
  gained.value = res
  const rank = tierRank(res.tier) as 0 | 1 | 2 | 3
  audio.playSynthSfx(jingles[rank])
  if (!reduced.value) {
    burstRank.value = rank
    burstKey.value++
    later(() => (burstRank.value = null), 2200)
  }
}

function openBox() {
  const id = gained.value?.boxId
  show.value = false
  if (id)
    nextTick(() => lootModal.openBox(id))
}

function setCur(el: unknown, isCur: boolean) {
  if (isCur)
    curEl = el as HTMLElement | null
}

function onClose() {
  gained.value = null
  claiming.value = false
  burstRank.value = null
}

watch(show, (v) => {
  calendar.panelOpen = v
  if (v) {
    now.value = Date.now()
    resume()
    // Le chemin défile jusqu'au jour courant (le dernier rang peut être hors champ).
    later(() => curEl?.scrollIntoView({
      block: 'center',
      behavior: reduced.value
        ? 'auto'
        : 'smooth',
    }), 400)
  }
  else {
    pause()
  }
})
watch(() => calendar.panelOpen, (v) => {
  if (v)
    show.value = true
})

onMounted(() => {
  if (calendar.panelOpen)
    show.value = true
  later(() => {
    if (gameState.hasPokemon && calendar.canClaim())
      show.value = true
  }, 1500)
})
onBeforeUnmount(() => timers.splice(0).forEach(clearTimeout))
</script>

<template>
  <UiModal v-model="show" guard-taps :title="t('components.loginCalendar.Modal.title')" size="md" @close="onClose">
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <span class="lc-chip" :class="{ 'is-off': streak === 0 }">
          <span class="i-carbon-fire text-base" :class="streak ? 'lc-flame' : ''" aria-hidden="true" />
          {{ t('components.loginCalendar.Modal.streakDays', { n: streak }, streak) }}
        </span>
        <span class="lc-chip">
          {{ t('components.loginCalendar.Modal.best', { n: calendar.bestStreak }) }}
        </span>
        <span class="lc-chip ml-auto">{{ doneCount }}/{{ LOGIN_CYCLE_DAYS }}</span>
      </div>
      <p class="m-0 text-sm opacity-80">
        {{ message }}
      </p>

      <div class="lc-path" role="group" :aria-label="t('components.loginCalendar.Modal.pathLabel')">
        <div
          v-for="row in rows"
          :key="row.k"
          class="lc-row"
          :class="{ 'is-rev': row.reverse, 'is-turn': row.turn, 'is-filled': row.filled, 'turn-r': row.turn && !row.reverse, 'turn-l': row.turn && row.reverse }"
        >
          <div v-for="d in row.cells" :key="d.day" class="lc-cell">
            <div
              :ref="(el) => setCur(el, d.cur)"
              class="lc-node bg-white dark:bg-gray-900"
              :class="[
                `loot-r${d.rank}`,
                d.rank ? 'is-ms' : '',
                d.done ? 'is-done' : '',
                d.cur ? 'is-cur' : '',
                d.cur && phase === 'ready' && !reduced ? 'is-live' : '',
              ]"
              role="img"
              :aria-label="[
                t('components.loginCalendar.Modal.day', { n: d.day }),
                d.rank ? t('components.loginCalendar.Modal.boxOf', { tier: tierName(d.tier) }) : '',
                d.done ? t('components.loginCalendar.Modal.claimedShort') : '',
              ].filter(Boolean).join(', ')"
            >
              <span v-if="d.done" class="i-carbon-checkmark text-lg" :class="d.popped ? 'lc-pop' : ''" aria-hidden="true" />
              <LootboxBox v-else-if="d.rank || d.cur" class="lc-mini" :tier="d.tier" />
              <span v-else>{{ d.day }}</span>
              <span v-if="d.rank && !d.cur && !d.done" class="lc-lbl" aria-hidden="true">{{ tierName(d.tier) }}</span>
            </div>
          </div>
          <div class="lc-fill" :style="{ width: `${row.fill}%` }" />
        </div>
      </div>
    </div>

    <template #footer>
      <div class="w-full flex flex-col gap-3">
        <div class="lc-dock" :class="[phase === 'waiting' ? 'loot-r0 is-dim' : `loot-r${todayRank}`, phase === 'claimed' ? 'is-claimed' : '']" aria-live="polite">
          <div class="lc-dock-box" :class="{ 'is-bob': phase === 'ready' && !reduced }">
            <LootboxBox :tier="phase === 'waiting' ? 'normal' : todayTier" :open="phase === 'claimed'" :shake="shakeLevel" />
            <LootboxSparkles v-if="burstRank !== null" :key="burstKey" :rarity="burstRank" :count="[14, 22, 34, 50][burstRank]" :reach="150" />
            <span v-if="phase === 'waiting'" class="lc-stamp"><span class="i-carbon-checkmark" aria-hidden="true" /></span>
          </div>
          <div class="min-w-0 flex-1">
            <b class="block text-base">
              <template v-if="phase === 'waiting'">{{ t('components.loginCalendar.Modal.alreadyDone', { day: todayDay }) }}</template>
              <template v-else-if="phase === 'claimed' && gained">{{ t('components.loginCalendar.Modal.gained', { tier: tierName(gained.tier) }) }}</template>
              <template v-else>{{ t('components.loginCalendar.Modal.today', { day: todayDay, tier: tierName(todayTier) }) }}</template>
            </b>
            <span class="text-sm opacity-75">
              <template v-if="phase === 'claimed' || phase === 'waiting'">{{ t('components.loginCalendar.Modal.nextIn') }} <span class="lc-cd">{{ countdown }}</span></template>
              <template v-else>{{ t('components.loginCalendar.Modal.ready') }}</template>
            </span>
          </div>
        </div>
        <div class="flex gap-2">
          <UiButton v-if="phase === 'ready' || phase === 'claiming'" variant="plain" tone="brand" class="grow" :disabled="phase === 'claiming'" @click="claim">
            {{ t('components.loginCalendar.Modal.claim') }}
          </UiButton>
          <template v-else-if="phase === 'claimed'">
            <UiButton v-if="gained?.boxId" variant="plain" tone="brand" class="grow" @click="openBox">
              {{ t('components.loginCalendar.Modal.open') }}
            </UiButton>
            <UiButton variant="tonal" tone="neutral" :class="gained?.boxId ? '' : 'grow'" @click="show = false">
              {{ t('components.loginCalendar.Modal.later') }}
            </UiButton>
          </template>
          <UiButton v-else variant="tonal" tone="neutral" class="grow" @click="show = false">
            {{ t('components.loginCalendar.Modal.close') }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiModal>
</template>

<style scoped>
.lc-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 0.8rem;
  font-weight: 700;
}
.lc-chip.is-off {
  opacity: 0.65;
}
.lc-flame {
  color: #ea580c;
}
:global(.dark .lc-flame) {
  color: #fb923c;
}

.lc-path {
  display: flex;
  flex-direction: column;
  padding: 6px 0 2px;
}
.lc-row {
  --lc-h: 84px;
  position: relative;
  display: flex;
  height: var(--lc-h);
}
.lc-row.is-rev {
  flex-direction: row-reverse;
}
/* Piste (gris) puis remplissage (couleur principale) entre les centres des cases. */
.lc-row::before,
.lc-fill {
  content: '';
  position: absolute;
  top: 50%;
  left: 10%;
  right: 10%;
  height: 6px;
  margin-top: -3px;
  border-radius: 3px;
  background: color-mix(in srgb, currentColor 12%, transparent);
}
.lc-fill {
  right: auto;
  background: rgb(var(--brand-solid));
  transition: width 0.9s cubic-bezier(0.4, 0, 0.2, 1);
}
.is-rev .lc-fill {
  left: auto;
  right: 10%;
}
/* Coude vers la rangée suivante. */
.lc-row.is-turn::after {
  content: '';
  position: absolute;
  top: 50%;
  height: var(--lc-h);
  width: 6px;
  border-radius: 3px;
  background: color-mix(in srgb, currentColor 12%, transparent);
}
.lc-row.turn-r::after {
  right: calc(10% - 3px);
}
.lc-row.turn-l::after {
  left: calc(10% - 3px);
}
.lc-row.is-filled::after {
  background: rgb(var(--brand-solid));
}
.lc-cell {
  position: relative;
  z-index: 2;
  flex: 1;
  display: grid;
  place-items: center;
}

.lc-node {
  --sz: 40px;
  position: relative;
  display: grid;
  place-items: center;
  width: var(--sz);
  height: var(--sz);
  border-radius: 50%;
  border: 2.5px solid color-mix(in srgb, currentColor 16%, transparent);
  font-size: 0.8rem;
  font-weight: 800;
  color: color-mix(in srgb, currentColor 60%, transparent);
}
.lc-node.is-ms {
  --sz: 52px;
  border-color: var(--lc);
  color: var(--lc);
  background-image: linear-gradient(var(--ls), var(--ls));
}
.lc-node.is-done {
  background: rgb(var(--brand-solid));
  background-image: none;
  border-color: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}
.lc-node.is-ms.is-done {
  background: var(--lc);
  border-color: var(--lc);
  color: var(--loot-on);
}
.lc-node.is-cur {
  --sz: 58px;
  border-color: rgb(var(--brand-solid));
  box-shadow: 0 0 0 4px color-mix(in srgb, rgb(var(--brand-solid)) 25%, transparent);
}
.lc-node.is-cur.is-ms {
  border-color: var(--lc);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--lc) 25%, transparent);
}
.lc-node.is-cur.is-done {
  box-shadow: none;
}
.lc-node.is-live::after {
  content: '';
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  border: 2.5px solid rgb(var(--brand-solid));
  animation: lc-ring 1.8s ease-out infinite;
}
@keyframes lc-ring {
  from {
    transform: scale(1);
    opacity: 0.9;
  }
  to {
    transform: scale(1.5);
    opacity: 0;
  }
}
.lc-mini {
  width: 62%;
  height: auto;
}
.lc-lbl {
  position: absolute;
  bottom: -16px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 0.6rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  white-space: nowrap;
}
.lc-pop {
  animation: lc-pop 0.5s cubic-bezier(0.2, 1.8, 0.4, 1) both;
}
@keyframes lc-pop {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
}

.lc-dock {
  display: flex;
  align-items: center;
  gap: 12px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--lc) 35%, transparent);
  background: var(--ls);
  padding: 10px 12px;
}
.lc-dock.is-claimed {
  animation: lc-flash 0.6s ease-out;
}
@keyframes lc-flash {
  from {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--lc) 60%, transparent);
  }
  to {
    box-shadow: 0 0 0 18px transparent;
  }
}
.lc-dock-box {
  position: relative;
  flex: none;
  width: 64px;
  height: 54px;
}
.lc-dock.is-dim .lc-dock-box :deep(svg) {
  filter: grayscale(1);
  opacity: 0.45;
}
.lc-dock-box.is-bob {
  animation: lc-bob 2.6s ease-in-out infinite;
}
@keyframes lc-bob {
  50% {
    transform: translateY(-5px);
  }
}
.lc-stamp {
  position: absolute;
  right: -4px;
  top: -4px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #16a34a;
  color: #fff;
  font-size: 0.9rem;
}
.lc-cd {
  font-variant-numeric: tabular-nums;
  font-weight: 800;
}

@media (max-width: 640px) {
  .lc-row {
    --lc-h: 76px;
  }
}
@media (max-width: 380px) {
  .lc-node {
    --sz: 36px;
  }
  .lc-node.is-ms {
    --sz: 44px;
  }
  .lc-node.is-cur {
    --sz: 50px;
  }
}
</style>
