import type { LatLngExpression, Map as LeafletMap, Marker } from 'leaflet'
import type { Zone, ZoneId } from '~/type'
import { DivIcon } from 'leaflet'
import { computed, watch } from 'vue'
import { useZoneCompletion } from '~/composables/useZoneCompletion'
import { i18n } from '~/modules/i18n'
import { useAnomalyStore } from '~/stores/anomaly'
import { useShlagedexStore } from '~/stores/shlagedex'
import { useZoneFavoriteStore } from '~/stores/zoneFavorite'
import { useZoneVisitStore } from '~/stores/zoneVisit'
import { GOLD_FILTER, GREY_FILTER } from '~/utils/iconStyles'
import { hasShiny } from '~/utils/shiny'
import { getVillagePlaces } from '~/utils/villagePlaces'
import { useLeafletMarker } from './useLeafletMarker'

export interface MarkerOptions {
  /** Open zone tapped. */
  onSelect?: (id: ZoneId) => void
  /** Closed zone tapped: tells why it is closed. */
  onLocked?: (zone: Zone) => void
  /**
   * A click only shows the zone (info card with a « go » button); double click / right click / long press travel at once.
   * Without it, a click travels at once.
   */
  onPreview?: (preview: { id: ZoneId, html: string, locked: boolean }) => void
  /** Why the zone is closed, shown in its tooltip (empty when open). */
  lockText?: (zone: Zone) => string
}

type Level = 'none' | 'some' | 'all'

function levelOf(count: number, total: number): Level {
  if (count <= 0)
    return 'none'
  return count >= total
    ? 'all'
    : 'some'
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  })[c] as string)
}

/** One thin segment per species of the zone, filled up to `count`. */
function segments(count: number, total: number, kind: 'c' | 's' | 'g' | 'u' | 'x'): string {
  let html = '<span class="zt-segs">'
  for (let i = 0; i < total; i++) {
    html += `<i class="${i < count
      ? `on ${kind}`
      : ''}"></i>`
  }
  return `${html}</span>`
}

/** Round badges shown at most per zone: 3 columns × 2 rows, the last one becomes « +N » when there are more. */
const MAX_BUBBLES = 6

export function useMapMarkers(map: LeafletMap) {
  const markers = new Map<ZoneId, {
    marker: Marker
    setState: (locked: boolean, busy: boolean) => void
    /** What the zone card shows for this zone, as if its marker had been clicked. */
    preview: () => { id: ZoneId, html: string, locked: boolean }
  }>()
  let active: ZoneId | undefined
  let quests: { counts: Record<string, number>, main?: string } = { counts: {} }

  /**
   * Flag on every zone with quests, stronger on the one of the main quest, with
   * their number from two up (classes and text only, no icon rebuild).
   */
  function setQuests(next: typeof quests) {
    quests = next
    markers.forEach((entry, zoneId) => {
      const inner = entry.marker.getElement()?.firstElementChild as HTMLElement | null
      if (!inner)
        return
      const n = quests.counts[zoneId] ?? 0
      inner.classList.toggle('zm-has-quest', n > 0 || zoneId === quests.main)
      inner.classList.toggle('zm-main-quest', zoneId === quests.main)
      const label = inner.querySelector('.zm-quest-n')
      if (label)
        label.textContent = questCount(zoneId)
    })
  }

  function questCount(zoneId: string): string {
    const n = quests.counts[zoneId] ?? 0
    return n > 1
      ? String(n)
      : ''
  }

  /** Marks the zone where the player stands (class on the inner node: no icon rebuild). */
  function highlightActive(id?: ZoneId) {
    if (id !== undefined)
      active = id
    markers.forEach((entry, zoneId) => {
      const inner = entry.marker.getElement()?.firstElementChild as HTMLElement | null
      inner?.classList.toggle('zm-act', zoneId === active)
    })
  }

  function iconPath(zone: Zone): string {
    if (zone.id === 'laboratory')
      return '/icons/village/laboratory.svg'
    return zone.type === 'village'
      ? `/map/main/icons/village-${zone.villageType}.webp`
      : `/map/main/icons/${zone.id}.webp`
  }

  function addMarker(
    zone: Zone,
    options: MarkerOptions = {},
    inactive = false,
  ) {
    const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {})
    const completion = useZoneCompletion(zone)
    const { total, capturedCount, shinyCount, maxRarityCount, ultraCount, rarity200Count, hasKing, kingDefeated, arenaCompleted } = completion
    const anomaly = useAnomalyStore()
    const visit = useZoneVisitStore()
    const visited = computed(() => !!visit.visited[zone.id])
    const wild = zone.type === 'sauvage'
    const favorites = useZoneFavoriteStore()
    const favorite = computed(() => favorites.favoriteOf(zone.id))
    let locked = inactive
    let busy = false

    const markerSize = 60
    const anchorY = 48

    function buildHtml() {
      const classes = ['zm']
      if (locked)
        classes.push('zm-locked')
      if (busy)
        classes.push('zm-busy')
      if (zone.id === active)
        classes.push('zm-act')
      if (quests.counts[zone.id] || zone.id === quests.main)
        classes.push('zm-has-quest')
      if (zone.id === quests.main)
        classes.push('zm-main-quest')

      let ring = ''
      let below = ''
      if (wild) {
        const all = total.value > 0 && capturedCount.value >= total.value
        const perfect = all && maxRarityCount.value >= total.value
        const fraction = total.value
          ? capturedCount.value / total.value
          : 0
        const tone = capturedCount.value === 0
          ? 'none'
          : perfect
            ? 'gold'
            : all
              ? 'full'
              : 'some'
        ring = `<span class="zm-disc"></span><span class="zm-ring zm-${tone}" style="--zm-f:${fraction > 0
          ? Math.max(fraction, 0.04)
          : 0}"></span>`
        const num = capturedCount.value === 0
          ? 'zero'
          : all
            ? 'full'
            : ''
        below = `<div class="zm-chip"><span class="zm-n ${num}">${capturedCount.value}/${total.value}</span>`
          + `<span class="zm-st ${levelOf(shinyCount.value, total.value)}">&#9733;</span>`
          + `<span class="zm-h ${levelOf(maxRarityCount.value, total.value)}">100</span>${
            anomaly.active
              ? `<span class="zm-u ${levelOf(ultraCount.value, total.value)}">&#10022;</span>`
              + `<span class="zm-h ${levelOf(rarity200Count.value, total.value)}">200</span>`
              : ''
          }</div>`
      }
      else if (zone.type === 'village' && zone.pois.arena) {
        const style = arenaCompleted.value
          ? GOLD_FILTER
          : GREY_FILTER
        below = `<div class="zm-arena"><div class="i-mdi:sword-cross h-3 w-3" style="${style}"></div></div>`
      }

      const fresh = !visited.value
        ? 'zm-fresh'
        : ''
      return `<div class="${classes.join(' ')}">
    <div class="zm-ico">${ring}<img src="${iconPath(zone)}" alt="" class="zm-img ${fresh}" draggable="false" /><span class="zm-lock" aria-hidden="true"><span class="i-carbon:locked"></span></span>${favoriteHtml()}<span class="zm-quest" title="${escapeHtml(t('components.quest.Panel.flag'))}"><span class="i-carbon-flag-filled" aria-hidden="true"></span><span class="zm-quest-n">${questCount(zone.id)}</span></span></div>
    ${below}
  </div>`
    }

    /** Head of the zone's favorite Shlagémon, in a small bubble on the marker's corner. */
    function favoriteHtml(): string {
      const mon = favorite.value
      if (!mon)
        return ''
      const look = mon.isUltra
        ? ' shlagemon-image--ultra'
        : hasShiny(mon)
          ? ' shlagemon-image--shiny'
          : ''
      return `<span class="zm-fav" aria-hidden="true"><span class="zm-fav-img${look}"><img src="/shlagemons/${mon.base.id}/${mon.base.id}-w512.webp" alt="" decoding="async" draggable="false" /></span></span>`
    }

    /** Every place of the village: shop, arena, mini-game (with its name and egg), dojo... */
    function placesHtml(): string {
      const places = getVillagePlaces(zone)
      if (!places.length)
        return ''
      const rows = places.map(p => `<li><span class="${p.icon}" aria-hidden="true"></span><span>${escapeHtml(p.label)}${p.detail
        ? ` <em>· ${escapeHtml(p.detail)}</em>`
        : ''}</span></li>`).join('')
      return `<ul class="zt-places">${rows}</ul>`
    }

    /**
     * Species of the zone as small round badges (type color behind the sprite).
     * Never seen: neutral grey silhouette, so neither the type nor the look is spoiled.
     * Same classes as ShlagemonImage / ShlagemonSilhouette (HTML string, no component here).
     */
    function monsHtml(): string {
      const list = zone.shlagemons ?? []
      if (!list.length)
        return ''
      const dex = useShlagedexStore()
      // The tooltip keeps 6 round badges at most (the last one is « +N »); the zone card shows every species, so
      // the extra ones carry `zt-x` (hidden in the tooltip) and the « +N » carries `zt-more` (hidden in the card).
      const extra = list.length > MAX_BUBBLES
        ? list.length - (MAX_BUBBLES - 1)
        : 0
      const items = list.map((base, i) => {
        const hide = extra && i >= MAX_BUBBLES - 1
          ? ' zt-x'
          : ''
        const mon = dex.shlagemons.find(m => m.base.id === base.id)
        const src = `/shlagemons/${base.id}/${base.id}-w512.webp`
        if (!mon)
          return `<li class="zt-mon zt-mon--unknown${hide}"><span class="zt-img shlagemon-silhouette"><img src="${src}" alt="" loading="lazy" decoding="async" draggable="false" /></span><span class="zt-nm">???</span></li>`
        const color = escapeHtml(base.types[0]?.color ?? '#A8A878')
        const name = escapeHtml(t(base.name))
        // Fixed slots (✓, shiny ✦, ultra ✦, + one rarity pill): same place on every tile, missing = dashed. The 200 replaces the 100.
        const ultra = anomaly.active
        const rarity = ultra && mon.rarity >= 200
          ? 200
          : 100
        const rarityOn = mon.rarity >= (ultra && mon.rarity >= 200
          ? 200
          : 100)
        const badges = `<span class="zt-bd"><i class="ok">✓</i><i class="s${hasShiny(mon)
          ? ''
          : ' off'}">✦</i>${ultra
          ? `<i class="u${mon.ultraUnlocked ? '' : ' off'}">✦</i>`
          : ''}<i class="r${rarity === 200
          ? ' r2'
          : ''}${rarityOn ? '' : ' off'}">${rarity}</i></span>`
        return `<li class="zt-mon${hide}" style="--zt-c:${color}" title="${name}"><span class="zt-img ${hasShiny(mon)
          ? 'shlagemon-image--shiny'
          : ''}"><img src="${src}" alt="${name}" loading="lazy" decoding="async" draggable="false" /></span>${badges}<span class="zt-nm">${name}</span></li>`
      })
      if (extra)
        items.splice(MAX_BUBBLES - 1, 0, `<li class="zt-mon zt-mon--more zt-more" aria-label="+${extra}">+${extra}</li>`)
      return `<ul class="zt-mons" aria-label="${escapeHtml(t('components.leaflet.map.zoneMons'))}">${items.join('')}</ul>`
    }

    /** Zone card content: level, progress, king, or why it is closed. */
    function tipHtml(): string {
      const name = escapeHtml(t(zone.name))
      const sub = wild
        ? t('components.leaflet.map.tipWild', {
            min: zone.minLevel,
            max: zone.type === 'sauvage'
              ? zone.maxLevel
              : 0,
          })
        : t('components.leaflet.map.tipVillage', { min: zone.minLevel })
      const mons = wild && !locked
        ? monsHtml()
        : ''
      let html = `<div class="zt"><div class="zt-head"><div class="zt-title"><b>${name}</b><span class="zt-sub">${escapeHtml(sub)}</span></div>${mons}</div>`
      if (zone.type === 'village')
        html += placesHtml()
      if (locked) {
        const why = options.lockText?.(zone) ?? ''
        html += `<div class="zt-note zt-lock">${escapeHtml(t('components.leaflet.map.locked'))}${why
          ? ` ${escapeHtml(why)}`
          : ''}</div></div>`
        return html
      }
      if (wild && total.value > 0) {
        const rows: [string, number, 'c' | 's' | 'g' | 'u' | 'x'][] = [
          [
            t('components.leaflet.map.captured'),
            capturedCount.value,
            'c',
          ],
          [
            t('components.leaflet.map.shiny'),
            shinyCount.value,
            's',
          ],
          [
            t('components.leaflet.map.rarity'),
            maxRarityCount.value,
            'g',
          ],
        ]
        if (anomaly.active) {
          rows.push(
            [
              t('components.leaflet.map.ultra'),
              ultraCount.value,
              'u',
            ],
            [
              t('components.leaflet.map.rarity200'),
              rarity200Count.value,
              'x',
            ],
          )
        }
        rows.forEach(([label, count, kind]) => {
          html += `<div class="zt-row"><span>${escapeHtml(label)}</span><span>${count}/${total.value}</span></div>${segments(count, total.value, kind)}`
        })
        if (hasKing.value) {
          html += `<div class="zt-note">${escapeHtml(t(kingDefeated.value
            ? 'components.leaflet.map.kingDone'
            : 'components.leaflet.map.kingTodo'))}</div>`
        }
      }
      else if (zone.type === 'village' && zone.pois.arena) {
        html += `<div class="zt-note">${escapeHtml(t(arenaCompleted.value
          ? 'components.leaflet.map.arenaDone'
          : 'components.leaflet.map.arenaTodo'))}</div>`
      }
      return `${html}</div>`
    }

    function ariaLabel(): string {
      const label = zoneLabel()
      return favorite.value
        ? `${label}. ${t('components.leaflet.map.ariaFavorite', {
          name: t(favorite.value.base.name),
        })}`
        : label
    }

    function zoneLabel(): string {
      const name = t(zone.name)
      if (locked)
        return t('components.leaflet.map.ariaLocked', { name })
      if (wild && total.value > 0)
        return t('components.leaflet.map.ariaZone', { name, n: capturedCount.value, total: total.value })
      return name
    }

    const marker = useLeafletMarker({
      map,
      position: [zone.position.lat, zone.position.lng] as LatLngExpression,
      html: buildHtml(),
      size: markerSize,
      anchorY,
      interactive: true,
    })

    /** The marker element is replaced by `setIcon`: tooltip and ARIA must follow. */
    function decorate() {
      const el = marker.getElement() as HTMLElement | null
      if (!el)
        return
      el.setAttribute('aria-label', ariaLabel())
      el.setAttribute('aria-disabled', String(locked))
    }

    function rebuild() {
      marker.setIcon(new DivIcon({
        html: buildHtml(),
        iconSize: [markerSize, markerSize],
        iconAnchor: [markerSize / 2, anchorY],
      }))
      decorate()
    }

    watch([
      capturedCount,
      shinyCount,
      maxRarityCount,
      ultraCount,
      rarity200Count,
      () => anomaly.active,
      kingDefeated,
      arenaCompleted,
      visited,
      // A string: the bubble only changes with the favorite's look, not its XP.
      () => favorite.value
        ? `${favorite.value.base.id}|${hasShiny(favorite.value)}|${favorite.value.isUltra}`
        : '',
    ], rebuild)
    decorate()

    function setState(nextLocked: boolean, nextBusy: boolean) {
      if (nextLocked === locked && nextBusy === busy && marker.getElement())
        return
      const lockChanged = nextLocked !== locked
      locked = nextLocked
      busy = nextBusy
      // Toggle classes on the existing element: rebuilding the icon replaces
      // the DOM and reloads the images, which is costly for a dozen markers.
      const inner = marker.getElement()?.firstElementChild as HTMLElement | null
      if (!inner) {
        rebuild()
        return
      }
      inner.classList.toggle('zm-locked', locked)
      inner.classList.toggle('zm-busy', busy)
      if (lockChanged)
        decorate()
    }

    /** Direct trip (double click, right click, long press): no tooltip, no « go » button. */
    let lastGo = 0
    function goDirect() {
      const now = Date.now()
      if (now - lastGo < 600)
        return
      lastGo = now
      if (locked)
        options.onLocked?.(zone)
      else if (!busy)
        options.onSelect?.(zone.id)
    }

    function preview() {
      return {
        id: zone.id,
        html: tipHtml(),
        locked,
      }
    }

    // One click (or Enter on the focused marker, or a tap): shows the zone card, the same on mouse and touch.
    marker.on('click', () => {
      if (options.onPreview) {
        options.onPreview(preview())
        return
      }
      goDirect()
    })
    marker.on('dblclick', (e) => {
      e.originalEvent.preventDefault()
      goDirect()
    })
    // Right click; a long press on touch screens raises the same event.
    marker.on('contextmenu', (e) => {
      e.originalEvent.preventDefault()
      goDirect()
    })

    markers.set(zone.id, { marker, setState, preview })
    highlightActive()
    return marker
  }

  /** `locked`: the zone is closed. `busy`: a short pause after a move (taps are ignored). */
  function setState(id: ZoneId, locked: boolean, busy: boolean) {
    markers.get(id)?.setState(locked, busy)
  }

  /** The zone card content of any zone, to browse from one card to the next. */
  function previewOf(id: ZoneId) {
    return markers.get(id)?.preview() ?? null
  }

  return {
    addMarker,
    highlightActive,
    setState,
    previewOf,
    setQuests,
  }
}
