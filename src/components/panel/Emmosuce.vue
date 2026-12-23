<script setup lang="ts">
import type { TicketLine } from '~/components/emmosuce/Ticket.vue'
import type { DialogNode } from '~/type/dialog'
import type { ShelfSlot, UselessReason } from '~/utils/emmosuce'
import { labbeBiere } from '~/data/characters/labbe-biere'
import { emmosuceSpecials } from '~/data/emmosuceSpecials'
import { allItems } from '~/data/items'
import {
  BUY_HOURLY_CAP,
  dayOf,
  hourKey,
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

function giveUseless() {
  if (!quickList.value.count) {
    say('nothing')
    return
  }
  const gained = emmosuce.donate(quickList.value.list.map(e => ({ id: e.id, qty: e.qty })))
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
/** Trois volets sur téléphone ; sur PC le don reste affiché à gauche. */
const tab = ref<'don' | 'shelf' | 'specials'>('don')
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const wide = computed(() => width.value >= 760)
const tabs = computed(() => wide.value
  ? ['shelf', 'specials'] as const
  : ['don', 'shelf', 'specials'] as const)
const pane = computed(() => wide.value && tab.value === 'don'
  ? 'shelf'
  : tab.value)
/** Les rayons fermés tiennent dans une seule tuile. */
const openShelf = computed(() => shelf.value.filter(s => s.lockedUntil === null))
const lockedShelf = computed(() => shelf.value.filter(s => s.lockedUntil !== null))
const openSpecials = computed(() => specials.value.filter(s => s.offer.open))
const lockedSpecials = computed(() => specials.value.filter(s => !s.offer.open))

/* Nouveautés : l'onglet appelle tant que l'étal de l'heure ou les arrivages du jour n'ont pas été vus. */
const newShelf = computed(() => emmosuce.seenShelfHour !== hourKey(now.value))
const newSpecials = computed(() => openSpecials.value.length > 0 && emmosuce.seenSpecialDay !== dayOf(hourKey(now.value)))
const isNewTab = (id: string) => (id === 'shelf' && newShelf.value) || (id === 'specials' && newSpecials.value)
/** Étiquettes « Nouveau » : gardées le temps de la visite. */
const freshShelf = ref(new Set<string>())
const freshSpecials = ref(new Set<string>())
const viewed = computed(() => {
  if (!width.value || (!wide.value && tab.value === 'don'))
    return null
  const ids = pane.value === 'shelf'
    ? openShelf.value.map(s => s.itemId)
    : openSpecials.value.map(s => s.def.id)
  return `${pane.value}:${ids.join(',')}:${hourKey(now.value)}`
})
watch(viewed, (key) => {
  if (!key)
    return
  const [kind, list] = key.split(':') as ['shelf' | 'specials', string]
  const ids = list
    ? list.split(',')
    : []
  // Toute première visite : tout serait « nouveau », on ne marque rien.
  const first = !emmosuce.seenIds.length
  const news = emmosuce.markSeen(kind, ids, now.value)
  if (first)
    return
  const set = kind === 'shelf'
    ? freshShelf
    : freshSpecials
  set.value = new Set([
    ...set.value,
    ...news,
  ])
})
const card = ref(false)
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
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Emmosuce.title')"
    :character="labbeBiere"
    :create-intro="createIntro"
    @exit="panel.showVillage()"
  >
    <template #default>
      <div ref="root" class="min-h-0 w-full flex flex-1 flex-col gap-2 overflow-hidden p-1" md="p-2">
        <!-- L'abbé et la cagnotte, sur une ligne -->
        <header class="banner flex shrink-0 items-center gap-2.5 rounded-2xl px-2.5 py-2 text-white">
          <div class="h-11 w-11 shrink-0 overflow-hidden border-2 border-[#ffd23f] rounded-full bg-white">
            <CharacterImage :id="labbeBiere.id" :alt="labbeBiere.name" class="object-cover object-top" />
          </div>
          <p class="m-0 min-w-0 flex-1 text-xs" md="text-sm" role="status" aria-live="polite">
            <span class="sr-only">{{ labbeBiere.name }} :</span>
            {{ quip }}
          </p>
          <button type="button" class="shrink-0 rounded-xl px-2 py-1 text-right hover:bg-white/10" :aria-label="t('components.panel.Emmosuce.loyalty.title')" data-testid="emm-card" @click="card = true">
            <b class="block text-sm leading-tight">{{ t(`components.panel.Emmosuce.level.${level}`) }}</b>
            <span class="block text-[11px] opacity-90">{{ t('components.panel.Emmosuce.loyalty.points', { pts: emmosuce.points }) }}</span>
            <span class="mt-0.5 flex justify-end gap-0.5" aria-hidden="true">
              <i v-for="n in 5" :key="n" class="dot" :class="{ on: n - 1 <= level }" />
            </span>
          </button>
        </header>

        <div class="min-h-0 flex flex-1 gap-3">
          <!-- Le don : l'inutile et les objets recherchés -->
          <div
            v-if="wide || pane === 'don'"
            class="tiny-scrollbar min-h-0 flex flex-col gap-2 overflow-y-auto"
            :class="wide ? 'w-[22rem] shrink-0' : 'flex-1'"
          >
            <nav v-if="!wide" class="tabs shrink-0" role="tablist">
              <button v-for="id in tabs" :key="id" type="button" role="tab" :aria-selected="pane === id" :class="{ fresh: isNewTab(id) && pane !== id }" :data-testid="`emm-tab-${id}`" @click="tab = id">
                {{ t(`components.panel.Emmosuce.tabs.${id}`) }}
                <span v-if="id === 'don' && quickList.count" class="badge">+{{ quickList.points }}</span>
                <span v-if="isNewTab(id) && pane !== id" class="new-dot"><span class="sr-only">{{ t('components.panel.Emmosuce.news.tab') }}</span></span>
              </button>
            </nav>
            <EmmosuceTicket class="min-h-44 flex-1" :lines="ticketLines" :count="quickList.count" :points="quickList.points" :lost="quickList.lost" @give="giveUseless" @choose="modal = true" />
            <section class="shrink-0">
              <div class="mb-1 flex items-baseline justify-between gap-2">
                <h3 class="text-sm font-bold">
                  {{ t('components.panel.Emmosuce.wanted.title') }}
                </h3>
                <span class="text-[11px] text-gray-600 dark:text-gray-300">{{ t('components.panel.Emmosuce.wanted.left', { time: wantedLeft }) }}</span>
              </div>
              <ul class="m-0 flex flex-col gap-1.5 p-0">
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
          </div>

          <!-- Rayons de l'heure et arrivages -->
          <div v-if="wide || pane !== 'don'" class="min-h-0 min-w-0 flex flex-1 flex-col gap-2">
            <nav class="tabs shrink-0" role="tablist">
              <button v-for="id in tabs" :key="id" type="button" role="tab" :aria-selected="pane === id" :class="{ fresh: isNewTab(id) && pane !== id }" :data-testid="`emm-tab-${id}`" @click="tab = id">
                {{ t(`components.panel.Emmosuce.tabs.${id}`) }}
                <span v-if="id === 'don' && quickList.count" class="badge">+{{ quickList.points }}</span>
                <span v-if="isNewTab(id) && pane !== id" class="new-dot"><span class="sr-only">{{ t('components.panel.Emmosuce.news.tab') }}</span></span>
              </button>
            </nav>
            <p class="shrink-0 text-right text-[11px] text-gray-600 dark:text-gray-300">
              {{ pane === 'shelf' ? t('components.panel.Emmosuce.shelf.restock', { t: countdown }) : t('components.panel.Emmosuce.specials.daily') }}
            </p>
            <div v-if="pane === 'shelf' && allSoldOut" class="shrink-0 border border-gray-300 rounded-xl border-dashed p-2 text-center text-sm text-gray-600 dark:border-gray-600 dark:text-gray-300">
              <b class="block text-gray-900 dark:text-gray-100">{{ t('components.panel.Emmosuce.shelf.emptyTitle') }}</b>
              {{ t('components.panel.Emmosuce.shelf.emptyText', { t: countdown }) }}
            </div>
            <ul class="goods tiny-scrollbar" :class="{ wide }">
              <template v-if="pane === 'shelf'">
                <EmmosuceShelfItem
                  v-for="slot in openShelf"
                  :key="slot.index"
                  :shelf-slot="slot"
                  :item="itemOf(slot.itemId)"
                  :remaining="emmosuce.remaining(slot, now)"
                  :afford-one="canAfford(slot, 1)"
                  :afford-all="canAfford(slot, Math.max(1, emmosuce.remaining(slot, now)))"
                  :points-one="emmosuce.shelfPoints(slot, 1, now)"
                  :points-all="emmosuce.shelfPoints(slot, emmosuce.remaining(slot, now), now)"
                  :fresh="freshShelf.has(slot.itemId)"
                  @buy="qty => buy(slot, qty)"
                />
                <li v-if="lockedShelf.length" class="locked">
                  <span class="i-mdi:lock h-5 w-5" aria-hidden="true" />
                  <b>{{ t('components.panel.Emmosuce.shelf.closed', { n: lockedShelf.length }, lockedShelf.length) }}</b>
                  <span>{{ t('components.panel.Emmosuce.shelf.opensAt', { name: t(`components.panel.Emmosuce.level.${lockedShelf[0].lockedUntil}`) }) }}</span>
                </li>
              </template>
              <template v-else>
                <EmmosuceSpecialItem
                  v-for="sp in openSpecials"
                  :key="sp.def.id"
                  :def="sp.def"
                  :price="sp.offer.price"
                  :left="sp.offer.left"
                  :afford="game.shlagidolar >= sp.offer.price"
                  :points="emmosuce.specialPoints(sp.offer.price, now)"
                  :fresh="freshSpecials.has(sp.def.id)"
                  @buy="buySpecial(sp.def.id)"
                />
                <li v-if="lockedSpecials.length" class="locked">
                  <span class="i-mdi:lock h-5 w-5" aria-hidden="true" />
                  <b>{{ t('components.panel.Emmosuce.specials.closed', { n: lockedSpecials.length }, lockedSpecials.length) }}</b>
                  <span>{{ t('components.panel.Emmosuce.shelf.opensAt', { name: t(`components.panel.Emmosuce.level.${Math.min(...lockedSpecials.map(x => x.def.level))}`) }) }}</span>
                </li>
              </template>
            </ul>
          </div>
        </div>
      </div>
      <EmmosuceDonationModal v-model="modal" @donated="onDonated" />
      <UiModal v-model="card" :title="t('components.panel.Emmosuce.loyalty.title')" size="md">
        <div class="flex flex-col gap-2 text-xs text-gray-600 dark:text-gray-300">
          <EmmosuceLoyaltyCard :points="emmosuce.points" :level="level" />
          <p>{{ t('components.panel.Emmosuce.donate.hint') }}</p>
          <p>{{ t('components.panel.Emmosuce.news.buyHint', { cap: BUY_HOURLY_CAP }) }}</p>
          <p>{{ t('components.panel.Emmosuce.wanted.intro') }}</p>
          <p>{{ t('components.panel.Emmosuce.specials.intro') }}</p>
          <p>{{ t('components.panel.Emmosuce.details.body') }}</p>
          <p class="text-center text-[11px]">
            {{ t('components.panel.Emmosuce.footer') }}
          </p>
        </div>
      </UiModal>
    </template>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.banner {
  background: repeating-linear-gradient(-45deg, transparent 0 14px, rgb(255 255 255 / 0.045) 14px 28px), #14573f;
}
.dot {
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 50%;
  border: 1.5px dashed rgb(255 255 255 / 0.6);
}
.dot.on {
  border: 0;
  background: #ffd23f;
}
.tabs {
  display: flex;
  gap: 0.25rem;
  border-radius: 0.75rem;
  background: rgb(148 163 184 / 0.18);
  padding: 0.25rem;
}
.tabs button {
  flex: 1;
  min-height: 2.5rem;
  border-radius: 0.55rem;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}
.tabs button[aria-selected='true'] {
  background: #14573f;
  color: #fde68a;
}
.badge {
  margin-left: 0.25rem;
  border-radius: 9999px;
  background: #ff6a1a;
  padding: 0.05rem 0.35rem;
  font-size: 0.65rem;
  color: #1a0d00;
}
.new-dot {
  display: inline-block;
  width: 0.65rem;
  height: 0.65rem;
  margin-left: 0.35rem;
  border-radius: 9999px;
  background: #ffb800;
}
.tabs button.fresh {
  box-shadow: inset 0 0 0 2px #ffd23f;
}
@media (prefers-reduced-motion: no-preference) {
  .new-dot {
    animation: news-bounce 1.6s ease-in-out infinite;
  }
}
@keyframes news-bounce {
  0%,
  60%,
  100% {
    transform: none;
  }
  70% {
    transform: translateY(-3px) scale(1.08);
  }
  80% {
    transform: none;
  }
  88% {
    transform: translateY(-1px);
  }
}
.goods {
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(min-content, 1fr);
  align-content: start;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  overflow-y: auto;
}
.goods.wide {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: minmax(min-content, 14rem);
}
.locked {
  display: flex;
  min-height: 6rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  border: 1px dashed rgb(148 163 184 / 0.7);
  border-radius: 1rem;
  padding: 0.5rem;
  text-align: center;
  font-size: 0.75rem;
  opacity: 0.8;
  list-style: none;
}
</style>
