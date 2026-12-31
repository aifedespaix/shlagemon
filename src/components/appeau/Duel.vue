<script setup lang="ts">
import type { DuelItem } from '~/data/appeauDuels'
import type { DexShlagemon } from '~/type/shlagemon'
import { DUEL_ITEMS, duelDeck, duelMon, duelRule, duelSpecies, foeEdge, TEAM_SIZE } from '~/data/appeauDuels'
import { appeaux } from '~/data/appeaux'
import { zemmerde } from '~/data/bar/regulars'
import { APPEAU_DUEL_MUSIC, PALOMBIERE_MUSIC } from '~/data/music'

/**
 * Le duel qui clôt une suite d'appeau : on retourne les cartes prêtées, on en
 * prend trois, trois objets, puis le combat s'enchaîne sans clic d'attaque.
 * Rien n'est enregistré : perdre ne coûte rien.
 */
const props = defineProps<{ index: number }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const { t } = useI18n()
const appeau = useAppeauStore()
const dex = useShlagedexStore()
const disease = useDiseaseStore()
const featureLock = useFeatureLockStore()
const audio = useAudioStore()
const k = 'components.appeau.Duel'

// L'appeau gagné fait avancer `appeau.tier` : on garde celui du duel.
const index = props.index
const entry = appeaux[index]
const rule = duelRule(index)
const itemLimit = rule === 'austerity'
  ? 2
  : 3
const species = duelSpecies(index)

const stage = ref<'prep' | 'fight' | 'won' | 'lost'>('prep')

/* ---------- Préparation ---------- */
const deck = ref(drawDeck())
const foes = ref(drawFoes())
const picked = ref<string[]>([])
const bag = ref<DuelItem[]>([])
const hint = ref<DuelItem | null>(null)
const zoomed = ref<DexShlagemon | null>(null)
const zoomOpen = ref(false)

function drawDeck() {
  return duelDeck(index, entry.max)
    .sort(() => Math.random() - 0.5)
    .map(mon => ({ mon, down: true }))
}
function drawFoes() {
  return species.foes.map(base => duelMon(base, entry.max, foeEdge(index)))
}

let pressTimer: ReturnType<typeof setTimeout> | undefined
let longPressed = false
function pressStart(card: { mon: DexShlagemon, down: boolean }) {
  longPressed = false
  clearTimeout(pressTimer)
  if (card.down)
    return
  pressTimer = setTimeout(() => {
    longPressed = true
    zoom(card.mon)
  }, 450)
}
const pressEnd = () => clearTimeout(pressTimer)
function zoom(mon: DexShlagemon) {
  zoomed.value = mon
  zoomOpen.value = true
}

/** Une carte cachée se retourne ; visible, elle se prend ou se repose. */
function touch(card: { mon: DexShlagemon, down: boolean }) {
  if (longPressed) {
    longPressed = false
    return
  }
  if (card.down) {
    card.down = false
    return
  }
  const id = card.mon.id
  if (picked.value.includes(id))
    picked.value = picked.value.filter(p => p !== id)
  else if (picked.value.length < TEAM_SIZE)
    picked.value = [...picked.value, id]
}

function toggleItem(id: DuelItem) {
  hint.value = id
  if (bag.value.includes(id))
    bag.value = bag.value.filter(i => i !== id)
  else if (bag.value.length < itemLimit)
    bag.value = [...bag.value, id]
}

const goLabel = computed(() => {
  if (disease.active)
    return t(`${k}.sick`)
  if (picked.value.length < TEAM_SIZE)
    return t(`${k}.needCards`, { n: TEAM_SIZE - picked.value.length })
  if (bag.value.length < itemLimit)
    return t(`${k}.needItems`, { n: itemLimit - bag.value.length })
  return t(`${k}.fight`)
})
const ready = computed(() => !disease.active && picked.value.length === TEAM_SIZE && bag.value.length === itemLimit)

// Les trois cartes prises, on amène les objets à l'écran : ils sont souvent sous le bord.
const items = ref<HTMLElement | null>(null)
const reducedMotion = useReducedMotion()
watch(() => picked.value.length, (count) => {
  if (count === TEAM_SIZE) {
    nextTick(() => items.value?.scrollIntoView({
      block: 'nearest',
      behavior: reducedMotion.value ? 'auto' : 'smooth',
    }))
  }
})

/* ---------- Combat ---------- */
const team = ref<DexShlagemon[]>([])
const mine = ref(0)
const theirs = ref(0)
const used = ref<DuelItem[]>([])
const quitting = ref(false)
/** Entre deux cartes, la scène est démontée le temps que l'ancienne boucle de combat s'arrête. */
const between = ref(false)
const fighting = computed(() => stage.value === 'fight')
const player = computed(() => team.value[mine.value])
const enemy = computed(() => foes.value[theirs.value])
const fallen = computed(() => team.value.slice(0, mine.value))
const timers: ReturnType<typeof setTimeout>[] = []

function fight() {
  if (!ready.value)
    return
  team.value = picked.value.map((id) => {
    const mon = deck.value.find(c => c.mon.id === id)!.mon
    return { ...mon, hpCurrent: mon.hp }
  })
  foes.value.forEach(f => (f.hpCurrent = f.hp))
  mine.value = 0
  theirs.value = 0
  used.value = []
  // Le bonus (ou malus) d'équipe du Shlagédex ne doit rien changer au duel :
  // il s'applique au principal, on le retire donc des cartes prêtées.
  dex.setActiveShlagemon(team.value[0])
  const bonus = dex.bonusMultiplier
  team.value.forEach((mon) => {
    mon.attack = Math.round(mon.attack / bonus)
    mon.defense = Math.round(mon.defense / bonus)
  })
  between.value = false
  stage.value = 'fight'
}

function finish(win: boolean) {
  stopTimers()
  stage.value = win ? 'won' : 'lost'
  if (win)
    appeau.winDuel()
}

function onEnd() {
  // La carte suivante entre après un court temps ; le combat reprend avec les PV restants.
  timers.push(setTimeout(() => {
    if (!fighting.value)
      return
    const foeDown = enemy.value.hpCurrent <= 0
    const down = player.value.hpCurrent <= 0
    if (down && mine.value + 1 >= team.value.length)
      return finish(false)
    if (foeDown && theirs.value + 1 >= foes.value.length)
      return finish(true)
    between.value = true
    if (foeDown)
      theirs.value += 1
    if (down)
      mine.value += 1
    timers.push(setTimeout(() => (between.value = false), 120))
  }, 350))
}

/** Raison pour laquelle un objet ne peut pas servir maintenant. */
function blocked(id: DuelItem): string {
  if (used.value.includes(id))
    return t(`${k}.used`)
  if (id === 'revive' && !fallen.value.length)
    return t(`${k}.noFallen`)
  return ''
}

/** Modifie une stat d'une carte pendant dix secondes. */
function boost(mon: DexShlagemon, stat: 'attack' | 'defense', factor: number) {
  const before = mon[stat]
  mon[stat] = Math.round(before * factor)
  timers.push(setTimeout(() => (mon[stat] = Math.round(mon[stat] / factor)), 10_000))
}

function useItem(id: DuelItem) {
  const mon = player.value
  if (between.value || blocked(id) || !mon || mon.hpCurrent <= 0)
    return
  if (id === 'potion') {
    mon.hpCurrent = Math.min(dex.maxHp(mon), mon.hpCurrent + Math.round(dex.maxHp(mon) * (rule === 'half'
      ? 0.2
      : 0.4)))
  }
  else if (id === 'attack') {
    boost(mon, 'attack', 1.4)
  }
  else if (id === 'defense') {
    boost(mon, 'defense', 1.5)
  }
  else if (id === 'sleep') {
    boost(enemy.value, 'attack', 0.5)
  }
  else if (id === 'vitamins') {
    mon.attack = Math.round(mon.attack * 1.2)
    mon.defense = Math.round(mon.defense * 1.2)
  }
  else {
    // La carte tombée revient au bout de la file, à moitié de ses PV.
    const back = fallen.value[0]
    team.value.push({
      ...back,
      id: `${back.id}-bis`,
      hpCurrent: Math.round(back.hp / 2),
    })
  }
  used.value = [...used.value, id]
  audio.playSynthSfx('click')
}

function stopTimers() {
  timers.splice(0).forEach(clearTimeout)
}

function giveUp() {
  quitting.value = false
  finish(false)
}

function retry() {
  deck.value = drawDeck()
  foes.value = drawFoes()
  picked.value = []
  bag.value = []
  stage.value = 'prep'
}

useBackLayer(() => {
  if (fighting.value)
    quitting.value = true
  else
    emit('close')
})
useVillageExitGuard(() => fighting.value
  ? {
      title: t(`${k}.quitTitle`),
      text: t(`${k}.quitText`),
      confirmLabel: t(`${k}.quit`),
      stayLabel: t(`${k}.stay`),
      beforeLeave: giveUp,
    }
  : null)

// Potions du joueur en pause, sac et Shlagédex fermés, principal rendu à la sortie.
// Les quêtes et succès restent ouverts : les consulter ne change rien au duel.
let savedActive: DexShlagemon | null = null
onMounted(() => audio.fadeToMusic(APPEAU_DUEL_MUSIC))
// En quittant le village, c'est la musique de la destination qui prend le relais.
onUnmounted(() => {
  if (useMainPanelStore().current === 'palombiere')
    audio.fadeToMusic(PALOMBIERE_MUSIC)
})
onMounted(() => {
  savedActive = dex.activeShlagemon
  dex.suspendEffects()
  featureLock.lockInventory()
  featureLock.lockShlagedex()
  featureLock.lockZones()
})
onUnmounted(() => {
  stopTimers()
  clearTimeout(pressTimer)
  dex.resumeEffects()
  featureLock.unlockAll()
  if (savedActive)
    dex.setActiveShlagemon(savedActive)
})
</script>

<template>
  <LayoutTitledPanel title="" village :show-footer="false" @exit="emit('close')">
    <div v-if="stage === 'prep'" class="prep mx-auto h-full max-w-lg min-h-0 w-full flex flex-col gap-2 p-2">
      <div class="tiny-scrollbar min-h-0 flex flex-1 flex-col gap-2 overflow-y-auto px-1.5 pt-1">
        <header class="flex items-end gap-2">
          <img src="/characters/eric-zemmerde/eric-zemmerde-w512.webp" :alt="zemmerde.name" class="boss shrink-0 object-contain [@media(max-height:700px)]:hidden">
          <div class="min-w-0 flex-1 pb-1">
            <b class="block">{{ t(`data.appeaux.${entry.id}.name`) }}</b>
            <span class="block text-sm italic [@media(max-height:700px)]:hidden">{{ t(`${k}.taunt`) }}</span>
            <span v-if="rule !== 'none'" class="mt-1 block text-xs font-bold">{{ t(`${k}.rules.${rule}`) }}</span>
          </div>
        </header>

        <div class="flex justify-center gap-2" :aria-label="t(`${k}.foes`)">
          <div v-for="foe in foes" :key="foe.id" class="foe w-16 [@media(max-height:700px)]:w-14">
            <div class="slot mx-auto [@media(max-height:700px)]:w-12">
              <ShlagemonCollectorCard :mon="foe" :flipped="rule === 'fog'" compact show-level />
            </div>
            <AppeauCardStats :mon="foe" :class="rule === 'fog' ? 'invisible' : ''" />
          </div>
        </div>

        <div class="flex justify-between text-sm font-bold">
          <span>{{ t(`${k}.pickCards`) }}</span>
          <span class="tabular-nums">{{ picked.length }}/{{ TEAM_SIZE }}</span>
        </div>
        <div class="grid grid-cols-5 gap-x-1.5 gap-y-2">
          <div v-for="card in deck" :key="card.mon.id" class="min-w-0">
            <div
              class="slot relative rounded-md"
              :class="picked.includes(card.mon.id) ? 'picked' : ''"
              @pointerdown="pressStart(card)"
              @pointerup="pressEnd"
              @pointerleave="pressEnd"
              @pointercancel="pressEnd"
              @contextmenu.prevent
            >
              <ShlagemonCollectorCard :mon="card.mon" :flipped="card.down" compact show-level @press="touch(card)" />
              <span v-if="picked.includes(card.mon.id)" class="rank">{{ picked.indexOf(card.mon.id) + 1 }}</span>
            </div>
            <!-- La place est réservée : la grille ne bouge pas quand une carte se retourne. -->
            <AppeauCardStats :mon="card.mon" :class="card.down ? 'invisible' : ''" />
          </div>
        </div>
        <p v-if="deck.every(c => c.down)" class="m-0 text-center text-xs op-70 [@media(max-height:700px)]:hidden">
          {{ t(`${k}.cardHint`) }}
        </p>

        <div ref="items" class="flex shrink-0 flex-col gap-2">
          <!-- L'effet de l'objet touché remplace le titre : rien ne s'ajoute sous la rangée. -->
          <div class="flex justify-between gap-2 text-sm font-bold">
            <span v-if="hint" class="font-normal" role="status"><b>{{ t(`${k}.items.${hint}.name`) }}</b> : {{ t(`${k}.items.${hint}.effect`) }}</span>
            <span v-else>{{ t(`${k}.pickItems`) }}</span>
            <span class="tabular-nums">{{ bag.length }}/{{ itemLimit }}</span>
          </div>
          <div class="grid grid-cols-6 gap-1.5">
            <UiButton
              v-for="item in DUEL_ITEMS"
              :key="item.id"
              v-tooltip.bottom="t(`${k}.items.${item.id}.name`)"
              native-type="button"
              :variant="bag.includes(item.id) ? 'plain' : 'outline'"
              :tone="bag.includes(item.id) ? 'brand' : 'neutral'"
              :aria-label="t(`${k}.items.${item.id}.name`)"
              :aria-pressed="bag.includes(item.id)"
              @click="toggleItem(item.id)"
            >
              <span class="text-2xl" :class="item.icon" aria-hidden="true" />
            </UiButton>
          </div>
        </div>
      </div>
      <UiButton variant="plain" native-type="button" block size="lg" :disabled="!ready" @click="fight">
        {{ goLabel }}
      </UiButton>
    </div>

    <div v-else-if="stage === 'fight' && player && enemy" class="h-full min-h-0 w-full flex flex-col gap-2 p-1">
      <!-- La scène reste montée d'une carte à l'autre : seul le camp tombé change. -->
      <BattleRound
        :player="player"
        :enemy="enemy"
        :tick-delay="800"
        :click-attack="false"
        :capture-enabled="false"
        :show-xp-bar="false"
        :show-effects="false"
        :trainer="zemmerde"
        :last-enemy="theirs >= foes.length - 1"
        untracked
        @end="onEnd"
      >
        <template #header>
          <div class="flex items-center justify-between gap-2 p-2 text-xs font-bold">
            <span class="duel-pill">{{ t(`${k}.you`, { n: team.length - mine }) }}</span>
            <span class="duel-pill">{{ t(`${k}.him`, { n: foes.length - theirs }) }}</span>
            <UiButton type="icon" size="sm" native-type="button" :aria-label="t(`${k}.quit`)" @click="quitting = true">
              <span class="i-carbon-close" aria-hidden="true" />
            </UiButton>
          </div>
        </template>
      </BattleRound>
      <div class="grid shrink-0 gap-1.5" :style="{ gridTemplateColumns: `repeat(${bag.length}, minmax(0, 1fr))` }">
        <UiButton
          v-for="item in DUEL_ITEMS.filter(i => bag.includes(i.id))"
          :key="item.id"
          native-type="button"
          variant="tonal"
          :disabled="!!blocked(item.id)"
          @click="useItem(item.id)"
        >
          <span class="flex flex-col items-center gap-0.5 py-1">
            <span class="text-xl" :class="item.icon" aria-hidden="true" />
            <span class="text-xs">{{ used.includes(item.id) ? t(`${k}.used`) : t(`${k}.items.${item.id}.name`) }}</span>
          </span>
        </UiButton>
      </div>
    </div>

    <div v-else class="mx-auto h-full max-w-md min-h-0 w-full flex flex-col items-center justify-center gap-3 overflow-y-auto p-4 text-center">
      <img src="/characters/eric-zemmerde/eric-zemmerde-w512.webp" :alt="zemmerde.name" class="max-h-64 min-h-0 w-64 object-contain">
      <p class="m-0 text-sm italic">
        {{ t(`${k}.${stage}.line`) }}
      </p>
      <h2 class="m-0 text-xl font-800">
        {{ stage === 'won' ? t(`data.appeaux.${entry.id}.name`) : t(`${k}.lost.title`) }}
      </h2>
      <template v-if="stage === 'won'">
        <AppeauIcon :index="index" class="h-24 w-24" />
        <p class="m-0 text-sm">
          {{ t(`${k}.won.levels`, { min: entry.min, max: entry.max }) }}
        </p>
        <UiButton variant="plain" native-type="button" block @click="emit('close')">
          {{ t(`${k}.won.ok`) }}
        </UiButton>
      </template>
      <template v-else>
        <UiButton variant="plain" native-type="button" block @click="retry">
          {{ t(`${k}.lost.retry`) }}
        </UiButton>
        <UiButton variant="ghost" tone="neutral" native-type="button" block @click="emit('close')">
          {{ t(`${k}.lost.back`) }}
        </UiButton>
      </template>
    </div>

    <ShlagemonCardModal v-if="zoomed && zoomOpen" v-model="zoomOpen" :mon="zoomed" />
    <UiModal v-model="quitting" size="sm" :title="t(`${k}.quitTitle`)">
      <div class="flex flex-col gap-3">
        <p class="text-sm">
          {{ t(`${k}.quitText`) }}
        </p>
        <div class="flex justify-end gap-2">
          <UiButton variant="outline" tone="neutral" native-type="button" @click="quitting = false">
            {{ t(`${k}.stay`) }}
          </UiButton>
          <UiButton tone="danger" native-type="button" @click="giveUp">
            {{ t(`${k}.quit`) }}
          </UiButton>
        </div>
      </div>
    </UiModal>
  </LayoutTitledPanel>
</template>

<style scoped>
/* La carte prend la taille de sa case : elle se mesure à son conteneur. */
.slot {
  container-type: size;
  display: grid;
  place-items: center;
  aspect-ratio: 5 / 7;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  perspective: 700px;
}
/* Petit écran : les cartes se tassent pour que les objets restent visibles. */
@media (max-height: 700px) {
  .slot {
    aspect-ratio: 5 / 6;
  }
}
/* Grand écran : les cartes suivent la hauteur disponible, pour tout montrer sans défiler. */
.boss {
  width: 5.5rem;
  height: 5.5rem;
}
@media (min-width: 768px) {
  .prep {
    max-width: clamp(22rem, 110dvh - 26rem, 32rem);
  }
  .boss {
    width: clamp(5rem, 30dvh - 9rem, 9rem);
    height: clamp(5rem, 30dvh - 9rem, 9rem);
  }
  .foe {
    width: clamp(4rem, 20dvh - 5.5rem, 6rem);
  }
}
.picked {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 1px;
}
.rank {
  position: absolute;
  z-index: 2;
  top: -6px;
  right: -4px;
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border-radius: 50%;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  font-size: 13px;
  font-weight: 800;
}
.duel-pill {
  padding: 4px 10px;
  border-radius: 99px;
  background: var(--sc-glass);
  color: var(--sc-fg);
  box-shadow: var(--sc-shadow);
}
</style>
