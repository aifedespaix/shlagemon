<script setup lang="ts">
import type { BernardPose } from '~/data/characters/bernard-tapi-vert'
import type { DialogNode } from '~/type/dialog'
import { BERNARD_POSES, bernardTapiVert } from '~/data/characters/bernard-tapi-vert'
import { formatCompact } from '~/utils/formatCompact'

/**
 * Casino de Paume, tenu par Bernard Tapi-Vert : un guichet de change (jetons),
 * des boîtes, et trois jeux de pur hasard. Un seul jeton, des chiffres affichés.
 */
const panel = useMainPanelStore()
const casino = useCasinoStore()
const { t, locale } = useI18n()

type Room = 'counter' | 'boxes' | 'roulette' | 'slots' | 'blackjack'
const ROOMS: { id: Room, icon: string }[] = [
  { id: 'counter', icon: 'i-mdi:swap-horizontal-bold' },
  { id: 'boxes', icon: 'i-mdi:gift' },
  { id: 'roulette', icon: 'i-mdi:circle-slice-8' },
  { id: 'slots', icon: 'i-mdi:slot-machine' },
  { id: 'blackjack', icon: 'i-mdi:cards-playing-spade' },
]
const sfx = usePcSfx()
const room = ref<Room>('counter')
function go(r: Room) {
  if (r !== room.value)
    sfx.play('czTab')
  room.value = r
}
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
            next()
          },
        },
      ],
    },
  ]
}

function createOutro(_: string | undefined, exit: () => void): DialogNode[] {
  return [
    {
      id: 'outro',
      text: t('components.panel.Casino.outro'),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'valid',
          action: exit,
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
    :exit-text="t('components.panel.Casino.exit')"
    :character="bernardTapiVert"
    :create-intro="createIntro"
    :create-outro="createOutro"
    @exit="panel.showVillage()"
  >
    <template #default>
      <div class="casino min-h-0 w-full flex flex-1 flex-col gap-2 p-1" md="p-2 gap-3">
        <!-- Le patron et le solde de jetons -->
        <div class="flex shrink-0 items-center gap-2">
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

        <!-- Les salles -->
        <div class="flex shrink-0 gap-1 overflow-x-auto" role="tablist" :aria-label="t('components.panel.Casino.rooms')">
          <button
            v-for="r in ROOMS"
            :id="`casino-tab-${r.id}`"
            :key="r.id"
            type="button"
            role="tab"
            :aria-selected="room === r.id"
            :aria-controls="`casino-room-${r.id}`"
            class="min-h-11 flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border rounded-xl px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-amber-500"
            :class="room === r.id
              ? 'border-amber-500 bg-emerald-800 text-amber-100'
              : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 hover:border-amber-400'"
            @click="go(r.id)"
          >
            <span :class="r.icon" class="h-5 w-5" aria-hidden="true" />
            {{ t(`components.panel.Casino.room.${r.id}`) }}
          </button>
        </div>

        <div class="min-h-0 flex flex-1 flex-col gap-2 overflow-y-auto">
          <section
            :id="`casino-room-${room}`"
            role="tabpanel"
            :aria-labelledby="`casino-tab-${room}`"
            class="shrink-0"
          >
            <CasinoExchange v-if="room === 'counter'" @exchanged="say('exchange')" @go-boxes="go('boxes')" />
            <CasinoBoxes v-else-if="room === 'boxes'" @go-counter="go('counter')" />
            <CasinoRoulette v-else-if="room === 'roulette'" @result="onResult" @go-counter="go('counter')" />
            <CasinoSlots v-else-if="room === 'slots'" @result="onResult" @go-counter="go('counter')" />
            <CasinoBlackjack v-else @result="onResult" @go-counter="go('counter')" />
          </section>

          <p class="text-center text-[11px] text-gray-500 leading-snug dark:text-gray-400">
            {{ t('components.panel.Casino.disclaimer') }}
          </p>
        </div>
      </div>
    </template>
  </PanelPoiDialogFlow>
</template>
