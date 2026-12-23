<script setup lang="ts">
import { toast } from '~/modules/toast'
import { HAPTIC, vibrate } from '~/utils/haptics'

const { t } = useI18n()
// Stores (doivent être typés côté projet)
const mobile = useMobileTabStore()
const layout = useLayoutStore()
const dialog = useDialogStore()
const inventory = useInventoryStore()
const usage = useItemUsageStore()
const arena = useArenaStore()
const achievements = useAchievementsStore()
const shlagedex = useShlagedexStore()
const panel = useMainPanelStore()
const lockStore = useFeatureLockStore()
const visit = useZoneVisitStore()

// Etats calculés réactifs pour le highlight + désactivation
const newZoneCount = computed(() => visit.newZoneCount)
const newItemCount = computed(() => usage.unusedItemCount)
const newDexCount = computed(() => shlagedex.newCount)

const menuDisabled = computed(() => dialog.isDialogVisible || panel.current === 'arena')
const dexDisabled = computed(() => menuDisabled.value || shlagedex.shlagemons.length === 0)
const achievementsDisabled = computed(() => menuDisabled.value || (!achievements.hasAny && shlagedex.shlagemons.length === 0))
const quests = useQuests()
const hasNewAchievements = computed(() => achievements.hasNewUnlocked && !quests.rewardCount.value)
const inventoryDisabled = computed(() =>
  menuDisabled.value || inventory.list.length === 0 || arena.inBattle || lockStore.isInventoryLocked,
)

function toggleInventory() {
  mobile.toggle('inventory')
}

// Pour focus-ring personnalisés UnoCSS only
const focusRing = 'outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300'

/**
 * Handles the context menu interaction on a navigation button.
 * When the button displays a badge (meaning there are new elements),
 * a right click should clear the badge without changing the current tab.
 *
 * @param hasBadge - Whether the button currently shows a badge.
 * @param handler - Callback invoked to mark associated items as seen.
 */
function handleContextMenu(hasBadge: boolean, handler?: () => void) {
  if (hasBadge && handler)
    handler()
}

/**
 * Long press (touch) clears a badge, like a right click on desktop: iOS never
 * fires `contextmenu` on touch, so the gesture is detected by hand.
 */
const LONG_PRESS_MS = 500
let longPressTimer: ReturnType<typeof setTimeout> | null = null

function startLongPress(action: () => void) {
  cancelLongPress()
  longPressTimer = setTimeout(() => {
    longPressTimer = null
    action()
  }, LONG_PRESS_MS)
}

function cancelLongPress() {
  if (longPressTimer) {
    clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

onBeforeUnmount(cancelLongPress)

/**
 * Bouton central : bascule carte / zone.
 * - carte ouverte : rond plein, l'icône et le nom sont ceux de la scène, un appui referme la carte ;
 * - outil ouvert : même rond plein, un appui revient au jeu ;
 * - jeu seul : rond cerclé « Carte », un appui ouvre la carte (refusé pendant un combat de dresseur).
 */
const scene = computed<'combat' | 'village' | 'laboratory' | 'game'>(() => {
  if (panel.isBattle)
    return 'combat'
  if (panel.current === 'village' || panel.current === 'laboratory')
    return panel.current
  return 'game'
})
const SCENE_ICONS = {
  combat: 'i-game-icons:crossed-swords',
  village: 'i-carbon:home',
  laboratory: 'i-carbon:chemistry',
  game: 'i-carbon-game-console',
} as const
/** The map is shut during a trainer fight: the button says why instead of doing nothing. */
const zoneBlocked = computed(() => layout.mapBlocker === 'fight')

const isOpen = computed(() => mobile.current !== 'game')
const mapIsOpen = computed(() => mobile.current === 'zones')
const modeIcon = computed(() => isOpen.value ? SCENE_ICONS[scene.value] : 'i-carbon-map')
const modeLabel = computed(() => isOpen.value
  ? t(`components.layout.MobileMenu.mode.${scene.value}`)
  : t('components.layout.MobileMenu.short.zones'))
const modeAria = computed(() => {
  if (isOpen.value)
    return t(`components.layout.MobileMenu.mode.aria.back.${scene.value}`)
  return zoneBlocked.value
    ? t('components.layout.MobileMenu.mapBlocked')
    : t('components.layout.MobileMenu.mode.aria.openMap')
})

function onGame() {
  if (isOpen.value) {
    layout.backToGame()
    return
  }
  if (zoneBlocked.value) {
    vibrate(HAPTIC.tick)
    toast.info(t('components.layout.MobileMenu.mapBlocked'), { category: 'system', level: 0, pop: true })
    return
  }
  layout.openMap()
}

const notifications = useNotificationsStore()

/** Toucher la pastille d'un onglet : marque comme vu et ouvre son menu, sans le refermer. */
function onBadge(item: Extract<NavItem, { tab: string }>) {
  if (item.disabled)
    return
  item.markSeen()
  if (mobile.current !== item.tab)
    item.onClick()
}

/** Même chose pour la pastille « nouvelles zones » : elle ouvre la carte. */
function onZoneBadge() {
  visit.markAllAccessibleVisited()
  onGame()
}

type NavItem = {
  id: 'mode'
} | {
  id: 'achievements' | 'dex' | 'inventory' | 'notifications'
  tab: 'achievements' | 'dex' | 'inventory' | 'notifications'
  label: string
  short: string
  icon: string
  disabled: boolean
  count: number
  dot: boolean
  /** La pastille ne s'efface pas d'un appui long. */
  persistent?: boolean
  badgeColor: 'primary' | 'danger'
  markSeen: () => void
  onClick: () => void
}

const items = computed<NavItem[]>(() => [
  {
    id: 'achievements',
    tab: 'achievements',
    label: t('components.layout.MobileMenu.achievements'),
    short: t('components.layout.MobileMenu.short.achievements'),
    icon: 'i-carbon-trophy',
    disabled: achievementsDisabled.value,
    count: quests.rewardCount.value,
    // Des récompenses à prendre : la pastille reste tant qu'elles attendent.
    persistent: true,
    dot: hasNewAchievements.value,
    badgeColor: 'primary',
    markSeen: achievements.markAllSeen,
    onClick: () => mobile.toggle('achievements'),
  },
  {
    id: 'dex',
    tab: 'dex',
    label: t('components.layout.MobileMenu.dex'),
    short: t('components.layout.MobileMenu.short.dex'),
    icon: '',
    disabled: dexDisabled.value,
    count: newDexCount.value,
    dot: false,
    badgeColor: 'primary',
    markSeen: shlagedex.markAllSeen,
    onClick: () => mobile.toggle('dex'),
  },
  { id: 'mode' },
  {
    id: 'inventory',
    tab: 'inventory',
    label: t('components.layout.MobileMenu.inventory'),
    short: t('components.layout.MobileMenu.short.inventory'),
    icon: 'i-carbon-inventory-management',
    disabled: inventoryDisabled.value,
    count: newItemCount.value,
    dot: false,
    badgeColor: 'primary',
    markSeen: usage.markAllUsed,
    onClick: toggleInventory,
  },
  {
    id: 'notifications',
    tab: 'notifications',
    label: t('components.layout.MobileMenu.notifications'),
    short: t('components.layout.MobileMenu.short.notifications'),
    icon: '',
    disabled: false,
    count: notifications.unreadCount,
    dot: false,
    badgeColor: 'primary',
    markSeen: notifications.markAllRead,
    onClick: () => mobile.toggle('notifications'),
  },
])
</script>

<template>
  <nav
    class="relative z-30 h-14 w-full flex items-stretch gap-0.5 border-t border-gray-200/70 bg-gray-50/90 px-1 backdrop-blur md:hidden sm:h-16 dark:border-gray-800 dark:bg-gray-900/95"
    role="navigation"
    :aria-label="t('components.layout.MobileMenu.nav')"
  >
    <template v-for="item in items" :key="item.id">
      <!-- Bouton central : retour au jeu (même action que l'ancien bouton du récap) -->
      <button
        v-if="item.id === 'mode'"
        type="button"
        :aria-label="modeAria"
        :aria-pressed="mapIsOpen"
        :tabindex="menuDisabled ? -1 : 0"
        :disabled="menuDisabled"
        class="mode-btn group relative z-10 min-w-11 flex flex-1 flex-col items-center justify-end gap-0.5 pb-1 transition-colors"
        :class="[focusRing, menuDisabled ? 'opacity-40 cursor-not-allowed' : zoneBlocked && !isOpen ? 'opacity-60 cursor-pointer' : 'cursor-pointer']"
        @click="onGame"
      >
        <span
          class="mode-glyph relative h-12 w-12 flex items-center justify-center border-2 rounded-full shadow-md transition-all duration-200 -mt-5 group-active:scale-95"
          :class="isOpen
            ? 'border-brand bg-brand text-brand-on shadow-brand/40'
            : 'border-brand bg-gray-50 text-brand-ink dark:bg-gray-900'"
          aria-hidden="true"
        >
          <Transition name="mode-icon" mode="out-in">
            <div :key="modeIcon" :class="modeIcon" class="text-2xl" />
          </Transition>
          <span
            v-if="!isOpen && zoneBlocked"
            class="i-carbon-locked absolute bottom-0 right-0 rounded-full bg-gray-50 text-xs text-gray-500 dark:bg-gray-900 dark:text-gray-400"
            aria-hidden="true"
          />
          <UiBadge
            v-if="!isOpen && newZoneCount > 0"
            color="primary"
            size="xs"
            class="-right-1 -top-1"
            clearable
            @clear="onZoneBadge"
          >{{ newZoneCount }}</UiBadge>
        </span>
        <span
          class="text-[10px] text-brand-ink font-semibold leading-none transition-colors"
          aria-hidden="true"
        >{{ modeLabel }}</span>
      </button>

      <!-- Onglets d'outils -->
      <button
        v-else
        type="button"
        :aria-label="item.label"
        :aria-pressed="mobile.current === item.tab"
        :tabindex="item.disabled ? -1 : 0"
        :disabled="item.disabled"
        class="group relative min-h-11 min-w-11 flex flex-1 flex-col items-center justify-center gap-0.5 transition-colors"
        :class="[focusRing, item.disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer']"
        @click="item.onClick"
        @contextmenu="item.count > 0 && !item.persistent && ($event.preventDefault(), handleContextMenu(true, item.markSeen))"
        @touchstart.passive="startLongPress(() => handleContextMenu(item.count > 0 && !item.persistent, item.markSeen))"
        @touchend="cancelLongPress"
        @touchmove.passive="cancelLongPress"
        @touchcancel="cancelLongPress"
      >
        <!-- Trait de l'onglet actif, collé au bord haut de la barre -->
        <span
          class="absolute left-1/2 top-0 h-0.5 rounded-full bg-brand transition-all duration-200 -translate-x-1/2"
          :class="mobile.current === item.tab ? 'w-8 opacity-100' : 'w-0 opacity-0'"
          aria-hidden="true"
        />
        <span
          class="relative h-7 w-12 flex items-center justify-center rounded-full transition-colors duration-200"
          :class="mobile.current === item.tab
            ? 'bg-brand/15 text-brand-ink'
            : 'text-gray-500 dark:text-gray-400 group-active:bg-gray-200/70 dark:group-active:bg-gray-700/60'"
        >
          <IconShlagedex v-if="item.id === 'dex'" class="h-5 w-5" aria-hidden="true" />
          <NotificationBell v-else-if="item.id === 'notifications'" class="text-xl" />
          <div v-else :class="item.icon" class="text-xl" aria-hidden="true" />
          <UiBadge
            v-if="item.count > 0 || item.dot"
            :color="item.badgeColor"
            size="xs"
            class="-right-0.5 -top-1"
            :clearable="item.count > 0 && !item.persistent"
            @clear="onBadge(item)"
          >{{ item.count > 99 ? '99+' : item.count > 0 ? item.count : '' }}</UiBadge>
        </span>
        <span
          class="text-[10px] leading-none transition-colors"
          :class="mobile.current === item.tab ? 'font-semibold text-brand-ink' : 'font-medium text-gray-500 dark:text-gray-400'"
          aria-hidden="true"
        >{{ item.short }}</span>
      </button>
    </template>
  </nav>
</template>

<style scoped>
/* Icon swap: short crossfade with a quarter-turn and a scale, never longer than 220 ms. */
.mode-icon-enter-active,
.mode-icon-leave-active {
  transition:
    opacity 0.11s ease,
    transform 0.11s ease;
}
.mode-icon-enter-from {
  opacity: 0;
  transform: rotate(-45deg) scale(0.5);
}
.mode-icon-leave-to {
  opacity: 0;
  transform: rotate(45deg) scale(0.5);
}
@media (prefers-reduced-motion: reduce) {
  .mode-icon-enter-active,
  .mode-icon-leave-active {
    transition: none;
  }
}
</style>

<style>
html.reduce-motion .mode-glyph .mode-icon-enter-active,
html.reduce-motion .mode-glyph .mode-icon-leave-active {
  transition: none;
}
</style>
