<script setup lang="ts">
import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import type { Zone } from '~/type/zone'
import type { ObtainWay } from '~/utils/obtainGuide'
import { eggTypeMap } from '~/constants/egg'
import { allItems } from '~/data/items'
import { zonesData } from '~/data/zones'
import { travelToZoneAction } from '~/utils/notificationActions'
import { unlockStep, villagesSelling } from '~/utils/obtainGuide'
import { miniGameEgg } from '~/utils/villagePlaces'

/** « How do I get this one? »: the ways to a missing species, the handiest first. */
const props = defineProps<{ mon: BaseShlagemon, ways: ObtainWay[] }>()
const emit = defineEmits<{
  /** Show the guide of another species (a pre-evolution to fetch first). */
  (e: 'show', mon: BaseShlagemon): void
  /** Leave the modal (trip, Shlagémon sheet). */
  (e: 'leave'): void
}>()

const { t } = useI18n()
const dex = useShlagedexStore()
const inventory = useInventoryStore()
const eggBox = useEggBoxStore()
const shortcut = useKingShortcutStore()
const detail = useDexDetailModalStore()
const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))

const k = 'components.shlagemon.ObtainGuide'

/** Open places first. */
function openFirst<T extends Zone>(list: T[]): T[] {
  return [...list].sort((a, b) => Number(canAccess(b)) - Number(canAccess(a)))
}

function itemName(id: string): string {
  const item = allItems.find(i => i.id === id)
  return item
    ? t(item.name)
    : id
}

/** Egg items of a type, and the villages whose mini-game gives one. */
function eggInfo(type: string) {
  const itemId = (Object.keys(eggTypeMap) as (keyof typeof eggTypeMap)[]).find(id => eggTypeMap[id] === type)
  if (!itemId)
    return null
  const villages = openFirst(zonesData.filter(z =>
    z.type === 'village' && miniGameEgg(z.pois.minigame?.miniGame)?.itemId === itemId,
  ))
  const stock = (inventory.items[itemId] ?? 0) + (eggBox.eggs[itemId] ?? 0)
  return {
    name: itemName(itemId),
    villages,
    stock,
  }
}

function villageWith(poi: 'breeding' | 'poulailler') {
  return zonesData.find(z => z.type === 'village' && !!z.pois[poi])
}

interface Card {
  key: string
  icon: string
  title: string
  lines: string[]
  places: Zone[]
  sheet?: DexShlagemon
  first?: BaseShlagemon
}

function toCard(way: ObtainWay): Card | null {
  const name = t(props.mon.name)
  if (way.kind === 'zone') {
    return {
      key: `zone-${way.zone.id}`,
      icon: 'i-carbon:location',
      title: t(`${k}.zone.title`, {
        zone: t(way.zone.name),
      }),
      lines: [
        t(way.open
          ? `${k}.zone.open`
          : `${k}.zone.closed`, { min: way.zone.minLevel, max: way.zone.maxLevel }),
      ],
      places: [way.zone],
    }
  }
  if (way.kind === 'evolve') {
    const from = t(way.from.name)
    const lines: string[] = []
    if (way.level)
      lines.push(t(`${k}.evolve.level`, { from, level: way.level }))
    const shops = way.itemId
      ? openFirst(villagesSelling(way.itemId, zonesData))
      : []
    if (way.itemId) {
      lines.push(t(`${k}.evolve.item`, {
        from,
        item: itemName(way.itemId),
      }))
      if (inventory.items[way.itemId])
        lines.push(t(`${k}.evolve.haveItem`))
    }
    if (way.owned) {
      if (way.level)
        lines.push(t(`${k}.evolve.current`, { from, level: way.owned.lvl }))
      if (!way.owned.allowEvolution)
        lines.push(t(`${k}.evolve.disabled`, { from }))
      else if (way.level && way.owned.xpLocked)
        lines.push(t(`${k}.evolve.xpLocked`, { from }))
      lines.push(t(`${k}.evolve.keep`, { from }))
    }
    else {
      lines.push(t(`${k}.evolve.missing`, { from }))
    }
    return {
      key: `evolve-${way.from.id}-${way.itemId ?? way.level}`,
      icon: 'i-carbon:upgrade',
      title: t(`${k}.evolve.title`, { from, name }),
      lines,
      places: way.itemId && !inventory.items[way.itemId]
        ? shops.slice(0, 1)
        : [],
      sheet: way.owned,
      first: way.owned ? undefined : way.from,
    }
  }
  if (way.kind === 'breed') {
    const parent = t(way.parent.base.name)
    const centre = villageWith('breeding')
    const henhouse = villageWith('poulailler')
    return {
      key: 'breed',
      icon: 'i-mdi:heart-plus',
      title: t(`${k}.breed.title`, { parent }),
      lines: [
        t(`${k}.breed.text`, {
          parent,
          name,
          centre: centre
            ? t(centre.name)
            : '',
          henhouse: henhouse
            ? t(henhouse.name)
            : '',
        }),
      ],
      places: centre
        ? [centre]
        : [],
      sheet: way.parent,
    }
  }
  const info = eggInfo(way.type)
  if (!info)
    return null
  const lines = [
    t(info.villages.length
      ? `${k}.egg.text`
      : `${k}.egg.noGame`, { egg: info.name, name }),
  ]
  if (info.stock)
    lines.push(t(`${k}.egg.stock`, { n: info.stock }))
  if (props.mon.id === 'wem')
    lines.push(t(`${k}.egg.pity`))
  const henhouse = info.stock
    ? villageWith('poulailler')
    : undefined
  return {
    key: `egg-${way.type}`,
    icon: 'i-game-icons:egg-eye',
    title: t(`${k}.egg.title`, { egg: info.name }),
    lines,
    places: [
      ...new Set([
        ...(henhouse
          ? [henhouse]
          : []),
        ...info.villages.slice(0, 2),
      ]),
    ],
  }
}

const progress = useZoneProgressStore()
const laboratory = useLaboratoryStore()

/** Lieu fermé : ce qu'il faut faire d'abord, avec le trajet vers le roi à battre. */
function lockOf(places: Zone[]) {
  const target = places.find(z => !canAccess(z))
  // Un autre lieu de la carte suffit : pas d'avertissement.
  if (!target || places.some(z => canAccess(z)))
    return null
  const step = unlockStep(target, {
    zones: zonesData,
    canAccess,
    isKingDefeated: progress.isKingDefeated,
    labUnlocked: !!unref(laboratory.unlocked),
  })
  if (!step)
    return null
  const zone = t(target.name)
  if (step.kind === 'king') {
    return {
      text: t(`${k}.lock.king`, {
        zone,
        king: t(step.zone.name),
      }),
      go: step.zone,
    }
  }
  return {
    text: step.kind === 'level'
      ? t(`${k}.lock.level`, { zone, level: step.level })
      : t(`${k}.lock.lab`, { zone }),
    go: undefined,
  }
}

const cards = computed(() => props.ways
  .map(toCard)
  .filter((c): c is Card => !!c)
  .map(card => ({
    ...card,
    lock: lockOf(card.places),
  })))

function goLabel(zone: Zone): string {
  return t(`${k}.go`, {
    zone: t(zone.name),
  })
}

function go(zone: Zone) {
  if (shortcut.goTo(zone.id))
    emit('leave')
}

function openSheet(mon: DexShlagemon) {
  emit('leave')
  detail.open(mon)
}
</script>

<template>
  <ol class="flex flex-col gap-2" data-test="obtain-guide">
    <li
      v-for="(card, i) in cards"
      :key="card.key"
      class="flex flex-col gap-1.5 border rounded-lg p-2.5"
      :class="i === 0 ? 'border-brand-500 bg-brand-500/10' : 'border-gray-300 dark:border-gray-700'"
    >
      <span v-if="i === 0 && cards.length > 1" class="text-[11px] text-brand-600 font-bold uppercase dark:text-brand-300">
        {{ t(`${k}.best`) }}
      </span>
      <h4 class="flex items-center gap-2 text-sm font-bold">
        <span :class="card.icon" class="shrink-0" aria-hidden="true" />
        {{ card.title }}
      </h4>
      <p v-for="line in card.lines" :key="line" class="text-xs opacity-80">
        {{ line }}
      </p>
      <div v-if="card.lock" class="flex flex-col items-start gap-0.5 border border-amber-500/60 rounded-md bg-amber-500/10 px-2 py-1.5 text-xs" data-test="obtain-lock">
        <p class="flex items-start gap-1.5">
          <span class="i-carbon:locked mt-0.5 shrink-0" aria-hidden="true" />
          {{ card.lock.text }}
        </p>
        <NotificationActionButton
          v-if="card.lock.go"
          :action="{ ...travelToZoneAction(card.lock.go.id)!, label: goLabel(card.lock.go) }"
          style="--c: rgb(var(--brand-600))"
          @run="go(card.lock.go)"
        />
      </div>
      <div class="flex flex-wrap items-start gap-2">
        <NotificationActionButton
          v-for="place in card.places"
          :key="place.id"
          :action="{ ...travelToZoneAction(place.id)!, label: goLabel(place) }"
          style="--c: rgb(var(--brand-600))"
          @run="go(place)"
        />
        <UiButton v-if="card.sheet" size="sm" variant="outline" class="mt-1.5" @click="openSheet(card.sheet)">
          {{ t(`${k}.sheet`, { name: t(card.sheet.base.name) }) }}
        </UiButton>
        <UiButton v-if="card.first" size="sm" variant="outline" class="mt-1.5" @click="emit('show', card.first)">
          {{ t(`${k}.first`, { name: t(card.first.name) }) }}
        </UiButton>
      </div>
    </li>
  </ol>
</template>
