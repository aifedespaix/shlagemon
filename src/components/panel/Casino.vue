<script setup lang="ts">
import type { BernardPose } from '~/data/characters/bernard-tapi-vert'
import type { DialogNode } from '~/type/dialog'
import type { CasinoRoom } from '~/utils/casino/rooms'
import { BERNARD_POSES, bernardTapiVert } from '~/data/characters/bernard-tapi-vert'
import { formatCompact } from '~/utils/formatCompact'

/**
 * Casino de Paume, tenu par Bernard Tapi-Vert : un guichet de change (jetons),
 * des boîtes, et trois jeux de pur hasard. Un seul jeton, des chiffres affichés.
 */
const panel = useMainPanelStore()
const casino = useCasinoStore()
const { t, locale } = useI18n()

const sfx = usePcSfx()
const room = ref<CasinoRoom>('hall')
function go(r: CasinoRoom) {
  if (r === room.value)
    return
  sfx.play(r === 'hall'
    ? 'czTab'
    : 'czStep')
  room.value = r
  if (r === 'hall')
    say('welcome')
}

const atCounter = computed(() => room.value === 'counter')
/**
 * Sur PC, patron et jeu forment un bloc centré dans le panneau, à la largeur du jeu :
 * rien ne reste collé en haut et les boutons de sortie sont moins loin.
 */
const ROOM_WIDTHS: Partial<Record<CasinoRoom, string>> = {
  boxes: 'lg:max-w-5xl',
  roulette: 'lg:max-w-5xl',
  slots: 'lg:max-w-4xl',
  blackjack: 'lg:max-w-5xl',
  tarot: 'lg:max-w-3xl',
  poker: 'lg:max-w-3xl',
}
const roomWidth = computed(() => ROOM_WIDTHS[room.value])

/** Parties laissées en cours : le hall propose de les reprendre. */
const live = computed(() => {
  const out: { room: CasinoRoom, label: string }[] = []
  if (casino.tarotLive) {
    out.push({
      room: 'tarot',
      label: t('components.panel.Casino.live.tarot', { n: casino.tarot?.deposit ?? 0 }),
    })
  }
  if (casino.pokerLive) {
    out.push({
      room: 'poker',
      label: t('components.panel.Casino.live.poker', { n: casino.poker?.stacks[0] ?? 0 }),
    })
  }
  if (casino.bj?.phase === 'player') {
    out.push({
      room: 'blackjack',
      label: t('components.panel.Casino.live.blackjack', { n: casino.bj.stake }),
    })
  }
  return out
})

/** Retour (geste mobile, bouton, Échap) : d'une salle vers le hall, puis du hall hors du casino. */
const tarotRef = ref<{ canForfeit: boolean, requestLeave: () => void } | null>(null)
const pokerRef = ref<{ canForfeit: boolean, requestLeave: () => void } | null>(null)
/** Une partie à abandonner (tarot, poker) change le bouton de sortie : confirmation, pas de sortie sèche. */
const forfeitRef = computed(() => room.value === 'tarot'
  ? tarotRef.value
  : room.value === 'poker'
    ? pokerRef.value
    : null)
const forfeit = computed(() => !!forfeitRef.value?.canForfeit)
useBackLayer(() => go('hall'), () => room.value !== 'hall')
const quip = ref('')
const mood = ref<BernardPose>('welcome')
const MOODS: Record<string, BernardPose> = {
  welcome: 'welcome',
  win: 'win',
  big: 'win',
  lose: 'lose',
  broke: 'lose',
  exchange: 'wink',
}

const QUIPS = {
  welcome: 3,
  win: 3,
  lose: 4,
  big: 2,
  broke: 2,
  exchange: 3,
} as const
type QuipKind = keyof typeof QUIPS

function say(kind: QuipKind) {
  const n = 1 + Math.floor(Math.random() * QUIPS[kind])
  quip.value = t(`components.panel.Casino.quips.${kind}.${n}`)
  mood.value = MOODS[kind]
}

/** Résultat d'un jeu : la réplique du patron suit le gain. */
function onResult(payload: { bet: number, payout: number }) {
  if (payload.payout >= payload.bet * 10)
    say('big')
  else if (payload.payout > payload.bet)
    say('win')
  else if (payload.payout === 0 && casino.chips < 5)
    say('broke')
  else
    say('lose')
}

function createIntro(next: () => void): DialogNode[] {
  const first = !casino.introSeen
  return [
    {
      id: 'intro',
      text: t(first ? 'components.panel.Casino.intro.first' : 'components.panel.Casino.intro.again'),
      responses: [
        {
          label: t('components.panel.Casino.intro.cta'),
          type: 'primary',
          action: () => {
            casino.markIntroSeen()
            say('welcome')
            sfx.play('czEnter')
            next()
          },
        },
      ],
    },
  ]
}

casino.rollDay()
say('welcome')

/** Précharge les poses : un changement d'humeur ne doit jamais faire clignoter le portrait. */
onMounted(() => {
  Object.values(BERNARD_POSES).forEach((pose) => {
    const img = new Image()
    img.src = `/characters/${bernardTapiVert.id}/${pose}.webp`
  })
})
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Casino.title')"
    :character="bernardTapiVert"
    :create-intro="createIntro"
    @exit="panel.showVillage()"
  >
    <template #default>
      <div
        class="casino min-h-0 w-full flex flex-1 flex-col gap-2 p-1"
        style="container-type: inline-size"
        md="p-2 gap-3"
        :class="roomWidth ? [roomWidth, '[@container(min-width:860px)]:mx-auto [@container(min-width:860px)]:justify-center'] : ''"
      >
        <!-- Le patron et le solde de jetons -->
        <!-- Le bandeau s'efface au guichet sur PC (patron en grand), et sur petit écran au guichet et à la roulette, qui affichent le solde. -->
        <div v-if="room !== 'tarot' && room !== 'poker'" class="flex shrink-0 items-center gap-2" :class="[atCounter ? '[@container(min-width:860px)]:hidden' : '', atCounter || room === 'roulette' ? '[@media(max-height:700px)]:hidden' : '']">
          <div class="h-12 w-12 shrink-0 overflow-hidden border-2 border-amber-400 rounded-full bg-emerald-900">
            <CharacterImage
              :id="bernardTapiVert.id"
              :alt="bernardTapiVert.name"
              :pose="BERNARD_POSES[mood]"
              class="object-cover object-top"
            />
          </div>
          <p
            class="min-w-0 flex-1 rounded-2xl rounded-tl-none bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950/60"
            role="status"
            aria-live="polite"
          >
            <span class="sr-only">{{ bernardTapiVert.name }} :</span>
            {{ quip }}
          </p>
          <div
            class="shrink-0 border border-amber-400 rounded-xl bg-emerald-900 px-3 py-1.5 text-center text-amber-200"
            :aria-label="t('components.panel.Casino.chipsAria', { n: casino.chips })"
          >
            <span class="block text-lg font-bold leading-none tabular-nums">{{ formatCompact(casino.chips, locale) }}</span>
            <span class="text-[10px] tracking-wide uppercase">{{ t('components.panel.Casino.chips') }}</span>
          </div>
        </div>

        <div class="min-h-0 flex flex-1 flex-col gap-2 overflow-y-auto" :class="roomWidth ? '[@container(min-width:860px)]:flex-initial' : ''">
          <section
            :id="`casino-room-${room}`"
            :class="atCounter ? 'flex flex-1 shrink-0 flex-col [@container(min-width:860px)]:flex-row [@container(min-width:860px)]:items-center [@container(min-width:860px)]:justify-center [@container(min-width:860px)]:gap-10' : 'shrink-0'"
          >
            <!-- PC : le patron en grand à côté de son comptoir -->
            <aside v-if="atCounter" class="hidden w-60 shrink-0 flex-col items-center gap-3 [@container(min-width:860px)]:flex">
              <div class="h-64 w-52 overflow-hidden border-2 border-amber-400 rounded-2xl bg-emerald-900">
                <CharacterImage
                  :id="bernardTapiVert.id"
                  :alt="bernardTapiVert.name"
                  :pose="BERNARD_POSES[mood]"
                  class="h-full w-full object-cover object-top"
                />
              </div>
              <p class="rounded-2xl bg-emerald-50 px-3 py-2 text-center text-sm dark:bg-emerald-950/60" role="status" aria-live="polite">
                <span class="sr-only">{{ bernardTapiVert.name }} :</span>
                {{ quip }}
              </p>
            </aside>
            <CasinoHall v-if="room === 'hall'" :chips="casino.chips" :live="live" @enter="go" />
            <CasinoExchange v-else-if="atCounter" @exchanged="say('exchange')" @play="go('hall')" />
            <CasinoBoxes v-else-if="room === 'boxes'" @go-counter="go('counter')" />
            <CasinoRoulette v-else-if="room === 'roulette'" @result="onResult" @go-counter="go('counter')" />
            <CasinoSlots v-else-if="room === 'slots'" @result="onResult" @go-counter="go('counter')" />
            <CasinoTarot v-else-if="room === 'tarot'" ref="tarotRef" @result="onResult" @go-counter="go('counter')" />
            <CasinoPoker v-else-if="room === 'poker'" ref="pokerRef" @result="onResult" @go-counter="go('counter')" />
            <CasinoBlackjack v-else @result="onResult" @go-counter="go('counter')" />
          </section>
        </div>
      </div>
    </template>
    <!-- Actions de la salle, à droite du bouton « Village » : abandon (rouge), retour au hall -->
    <template v-if="room !== 'hall'" #actions>
      <nav class="min-w-0 flex flex-1 items-stretch justify-end gap-2" :aria-label="t('components.panel.Casino.exits')">
        <button
          v-if="forfeit"
          type="button"
          class="min-h-12 flex items-center justify-center gap-1 border border-red-500 rounded-xl bg-red-700 px-3 text-sm text-white font-semibold transition hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-red-500"
          :aria-label="t(`components.panel.Casino.forfeit${room === 'tarot' ? 'Tarot' : 'Poker'}`)"
          @click="forfeitRef?.requestLeave()"
        >
          <span class="i-mdi:flag-outline h-5 w-5" aria-hidden="true" />
          <!-- Sur les plus petits téléphones, le drapeau seul : le libellé chevauchait « Village ». -->
          <span class="max-[389px]:sr-only">{{ t(`components.panel.Casino.forfeit${room === 'tarot' ? 'Tarot' : 'Poker'}`) }}</span>
        </button>
        <button
          type="button"
          class="min-h-12 flex flex-1 items-center justify-center gap-1.5 border border-amber-400 rounded-xl bg-emerald-900 px-3 text-sm text-amber-100 font-semibold transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-amber-500"
          md="max-w-xs"
          @click="go('hall')"
        >
          <span class="i-mdi:arrow-left h-5 w-5" aria-hidden="true" />
          {{ t('components.panel.Casino.hall') }}
        </button>
      </nav>
    </template>
  </PanelPoiDialogFlow>
</template>
