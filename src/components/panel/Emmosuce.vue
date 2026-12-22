<script setup lang="ts">
import type { TicketLine } from '~/components/emmosuce/Ticket.vue'
import type { DialogNode } from '~/type/dialog'
import type { ShelfSlot, UselessReason } from '~/utils/emmosuce'
import { labbeBiere } from '~/data/characters/labbe-biere'
import { emmosuceSpecials } from '~/data/emmosuceSpecials'
import { allItems } from '~/data/items'
import {
  isTradable,
  secondsToRestock,
  secondsToWantedChange,
} from '~/utils/emmosuce'

/**
 * Émmosüce, la ressourcerie de l'abbé Bière. On donne l'inutile, la cagnotte
 * monte, l'étal de l'heure s'ouvre et les remises grandissent.
 */
const audio = useAudioStore()
const panel = useMainPanelStore()
const emmosuce = useEmmosuceStore()
const inventory = useInventoryStore()
const game = useGameStore()
const { reasonOf } = useUselessItems()
const { t } = useI18n()

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})
onBeforeUnmount(() => {
  if (timer)
    clearInterval(timer)
})

const quip = ref('')
const QUIPS = {
  welcome: 3,
  donate: 3,
  buy: 3,
  nothing: 1,
} as const
type QuipKind = keyof typeof QUIPS
function say(kind: QuipKind, params: Record<string, string | number> = {}) {
  const n = 1 + Math.floor(Math.random() * QUIPS[kind])
  quip.value = t(`components.panel.Emmosuce.quips.${kind}.${n}`, params)
}
say('welcome')

const level = computed(() => emmosuce.level)
const shelf = computed<ShelfSlot[]>(() => {
  void now.value
  return emmosuce.shelf(now.value)
})
const countdown = computed(() => {
  const s = secondsToRestock(now.value)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
})

/** Tous les rayons ouverts sont vides. */
const allSoldOut = computed(() => shelf.value.filter(s => s.lockedUntil === null).every(s => emmosuce.remaining(s, now.value) < 1))

const itemOf = (id: string) => allItems.find(i => i.id === id)

/** Ce que « Tout donner l'inutile » prend : seulement l'inutile certain, jamais les surplus. */
const quickList = computed(() => {
  const list: { id: string, qty: number, name: string, reason: UselessReason, points: number }[] = []
  for (const { item, qty } of inventory.list) {
    if (!isTradable(item) || qty <= 0)
      continue
    const reason = reasonOf(item)
    if (!reason)
      continue
    list.push({
      id: item.id,
      qty,
      name: item.name,
      reason,
      points: emmosuce.quote([
        { id: item.id, qty },
      ], now.value).points,
    })
  }
  const q = emmosuce.quote(list, now.value)
  return {
    list,
    points: q.points,
    lost: q.lost,
    count: list.reduce((s, e) => s + e.qty, 0),
  }
})

function reasonText(r: UselessReason) {
  return r.kind === 'evolution'
    ? t('components.panel.Emmosuce.reason.evolution')
    : t('components.panel.Emmosuce.reason.tier', {
        better: t(itemOf(r.betterId)?.name ?? r.betterId),
      })
}
const wanted = computed(() => emmosuce.wanted(now.value))
const wantedLeft = computed(() => {
  const s = secondsToWantedChange(now.value)
  return `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`
})
const haveOf = (id: string) => inventory.items[id as keyof typeof inventory.items] ?? 0
function giveWanted(w: { itemId: string, qty: number }) {
  const gained = emmosuce.donate([
    { id: w.itemId, qty: w.qty },
  ], now.value)
  if (gained > 0)
    audio.playSynthSfx('emDonate')
  say('donate', { pts: gained })
}

/** Mobile : le ticket s'ouvre en feuille depuis la barre du bas. */
const recapOpen = ref(false)
function giveUseless() {
  if (!quickList.value.count) {
    say('nothing')
    return
  }
  const gained = emmosuce.donate(quickList.value.list.map(e => ({ id: e.id, qty: e.qty })))
  recapOpen.value = false
  if (gained > 0)
    audio.playSynthSfx('emDonate')
  say('donate', { pts: gained })
}
const modal = ref(false)
const ticketLines = computed<TicketLine[]>(() => quickList.value.list.map(e => ({
  id: e.id,
  qty: e.qty,
  name: e.name,
  reason: e.reason,
  reasonText: reasonText(e.reason),
  points: e.points,
})))
function onDonated(pts: number) {
  if (pts > 0) {
    audio.playSynthSfx('emDonate')
    say('donate', { pts })
  }
}

function canAfford(slot: ShelfSlot, qty: number) {
  const item = itemOf(slot.itemId)
  const cost = slot.price * qty
  const game = useGameStore()
  if (item?.currency === 'shlagidiamond')
    return game.shlagidiamond >= cost
  if (item?.currency === 'shlagpur')
    return game.shlagpur >= cost
  return game.shlagidolar >= cost
}
/** Arrivages (niveaux 1 à 4) : prix du moment, ouverture et exemplaires du jour. */
const specials = computed(() => {
  void now.value
  const offers = emmosuce.specials(now.value)
  return emmosuceSpecials.map(def => ({
    def,
    offer: offers.find(o => o.id === def.id)!,
  }))
})
function buySpecial(id: string) {
  if (emmosuce.buySpecial(id, now.value)) {
    audio.playSynthSfx('emRare')
    say('buy')
  }
  else {
    audio.playSynthSfx('shDeny')
  }
}

function buy(slot: ShelfSlot, qty: number) {
  if (emmosuce.buy(slot, qty, now.value)) {
    audio.playSynthSfx('emBuy')
    say('buy')
  }
  else {
    audio.playSynthSfx('shDeny')
  }
}

function createIntro(next: () => void): DialogNode[] {
  const first = !emmosuce.introSeen
  return [
    {
      id: 'intro',
      text: t(first ? 'components.panel.Emmosuce.intro.first' : 'components.panel.Emmosuce.intro.again'),
      responses: [
        {
          label: t('components.panel.Emmosuce.intro.cta'),
          type: 'primary',
          action: () => {
            emmosuce.markIntroSeen()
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
      text: t('components.panel.Emmosuce.outro'),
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
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Emmosuce.title')"
    :exit-text="t('components.panel.Emmosuce.exit')"
    :character="labbeBiere"
    :create-intro="createIntro"
    :create-outro="createOutro"
    @exit="panel.showVillage()"
  >
    <template #default>
      <div class="emm min-h-0 w-full flex flex-1 flex-col gap-3 overflow-y-auto p-1 [&>*]:shrink-0" md="p-2">
        <!-- Enseigne et abbé -->
        <header class="banner flex flex-col items-center gap-3 rounded-2xl px-3.5 pb-3.5 pt-4 text-white">
          <div class="esign" role="img" :aria-label="t('components.panel.Emmosuce.signAria')">
            <b>ÉMMOSÜCE</b>
            <small>{{ t('components.panel.Emmosuce.signSub') }}</small>
            <i />
          </div>
          <div class="w-full flex items-end gap-2.5">
            <div class="h-14 w-14 shrink-0 overflow-hidden border-2 border-[#ffd23f] rounded-full bg-white">
              <CharacterImage :id="labbeBiere.id" :alt="labbeBiere.name" class="object-cover object-top" />
            </div>
            <p class="m-0 flex-1 rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm text-[#1a211d]" role="status" aria-live="polite">
              <span class="block text-xs text-[#14573f] font-extrabold">{{ labbeBiere.name }}</span>
              {{ quip }}
            </p>
          </div>
        </header>

        <div class="split">
          <!-- Carte de fidélité et ticket de don -->
          <aside class="flex flex-col gap-3">
            <EmmosuceLoyaltyCard :points="emmosuce.points" :level="level" />
            <div class="ticket-col">
              <EmmosuceTicket :lines="ticketLines" :points="quickList.points" :lost="quickList.lost" @give="giveUseless" @choose="modal = true" />
            </div>
          </aside>

          <div class="min-w-0 flex flex-col gap-4">
            <!-- Recherchés -->
            <section>
              <div class="mb-2 flex items-baseline justify-between gap-2">
                <h3 class="font-bold">
                  {{ t('components.panel.Emmosuce.wanted.title') }}
                </h3>
                <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.panel.Emmosuce.wanted.left', { time: wantedLeft }) }}</span>
              </div>
              <p class="mb-2 text-xs text-gray-600 dark:text-gray-300">
                {{ t('components.panel.Emmosuce.wanted.intro') }}
              </p>
              <ul class="wanted grid m-0 gap-2.5 p-0">
                <EmmosuceWantedNote
                  v-for="w in wanted"
                  :key="w.index"
                  :wanted="w"
                  :item="itemOf(w.itemId)"
                  :have="haveOf(w.itemId)"
                  @give="giveWanted(w)"
                />
              </ul>
            </section>

            <!-- Rayons -->
            <section>
              <div class="mb-2 flex items-baseline justify-between gap-2">
                <h3 class="font-bold">
                  {{ t('components.panel.Emmosuce.shelf.title') }}
                </h3>
                <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.panel.Emmosuce.shelf.restock', { t: countdown }) }}</span>
              </div>
              <div v-if="allSoldOut" class="mb-2.5 border border-gray-300 rounded-xl border-dashed p-4 text-center text-sm text-gray-600 dark:border-gray-600 dark:text-gray-300">
                <b class="block text-gray-900 dark:text-gray-100">{{ t('components.panel.Emmosuce.shelf.emptyTitle') }}</b>
                {{ t('components.panel.Emmosuce.shelf.emptyText', { t: countdown }) }}
              </div>
              <ul class="shelf grid m-0 gap-2.5 p-0">
                <EmmosuceShelfItem
                  v-for="slot in shelf"
                  :key="slot.index"
                  :shelf-slot="slot"
                  :item="itemOf(slot.itemId)"
                  :remaining="slot.lockedUntil === null ? emmosuce.remaining(slot, now) : 0"
                  :afford-one="canAfford(slot, 1)"
                  :afford-all="canAfford(slot, Math.max(1, emmosuce.remaining(slot, now)))"
                  @buy="qty => buy(slot, qty)"
                />
              </ul>
            </section>

            <!-- Arrivages -->
            <section>
              <div class="mb-2 flex items-baseline justify-between gap-2">
                <h3 class="font-bold">
                  {{ t('components.panel.Emmosuce.specials.title') }}
                </h3>
                <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.panel.Emmosuce.specials.daily') }}</span>
              </div>
              <p class="mb-2 text-xs text-gray-600 dark:text-gray-300">
                {{ t('components.panel.Emmosuce.specials.intro') }}
              </p>
              <ul class="shelf grid m-0 gap-2.5 p-0">
                <EmmosuceSpecialItem
                  v-for="s in specials"
                  :key="s.def.id"
                  :def="s.def"
                  :open="s.offer.open"
                  :price="s.offer.price"
                  :left="s.offer.left"
                  :afford="game.shlagidolar >= s.offer.price"
                  @buy="buySpecial(s.def.id)"
                />
              </ul>
            </section>
          </div>
        </div>

        <details class="text-xs text-gray-600 dark:text-gray-300">
          <summary class="min-h-11 flex cursor-pointer items-center">
            {{ t('components.panel.Emmosuce.details.title') }}
          </summary>
          <p>{{ t('components.panel.Emmosuce.details.body') }}</p>
        </details>
        <p class="text-center text-[11px] text-gray-500 dark:text-gray-400">
          {{ t('components.panel.Emmosuce.footer') }}
        </p>

        <!-- Mobile : le don du moment, collé en bas -->
        <div class="sticky-bar items-center gap-2.5 border border-gray-200 rounded-2xl bg-white py-2 pl-3.5 pr-2 shadow-lg dark:border-gray-700 dark:bg-gray-800">
          <div class="min-w-0 flex-1 text-sm">
            <b class="block text-base">{{ quickList.count ? t('components.panel.Emmosuce.sticky.points', { pts: quickList.points }) : t('components.panel.Emmosuce.sticky.none') }}</b>
            {{ t('components.panel.Emmosuce.sticky.count', { n: quickList.count }, quickList.count) }}
          </div>
          <UiButton size="lg" variant="plain" :disabled="!quickList.count" @click="recapOpen = true">
            {{ t('components.panel.Emmosuce.sticky.view') }}
          </UiButton>
        </div>
      </div>
      <EmmosuceDonationModal v-model="modal" @donated="onDonated" />
      <UiModal v-model="recapOpen" :title="t('components.panel.Emmosuce.ticket.title')" size="md">
        <EmmosuceTicket :lines="ticketLines" :points="quickList.points" :lost="quickList.lost" @give="giveUseless" @choose="recapOpen = false; modal = true" />
      </UiModal>
    </template>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.emm {
  container-type: inline-size;
}
.banner {
  position: relative;
  overflow: hidden;
  background: repeating-linear-gradient(-45deg, transparent 0 14px, rgb(255 255 255 / 0.045) 14px 28px), #14573f;
}
.banner > * {
  position: relative;
}
.esign {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding: 0.6rem 1.4rem 0.7rem;
  border-radius: 10px;
  background: #14573f;
  border: 3px solid #fff;
  outline: 3px solid #14573f;
  text-align: center;
}
.esign b {
  font-size: clamp(1.4rem, 6cqw, 2.4rem);
  font-weight: 900;
  letter-spacing: 0.04em;
  line-height: 1;
}
.esign small {
  margin-top: 0.25rem;
  font-size: 0.72rem;
  font-weight: 600;
  opacity: 0.92;
}
.esign i {
  display: block;
  height: 4px;
  width: 70%;
  margin-top: 0.3rem;
  border-radius: 9px;
  background: #ff6a1a;
}
.split {
  display: grid;
  grid-template-columns: 21rem minmax(0, 1fr);
  gap: 0.9rem;
  align-items: start;
}
.wanted {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.shelf {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.sticky-bar {
  display: none;
}
@container (max-width: 1050px) {
  .shelf {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@container (max-width: 860px) {
  .split {
    grid-template-columns: 1fr;
  }
  .ticket-col {
    display: none;
  }
  .wanted {
    grid-template-columns: 1fr;
  }
  .shelf {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }
  .sticky-bar {
    display: flex;
    position: sticky;
    bottom: 0.5rem;
    z-index: 10;
  }
}
</style>
