<script setup lang="ts">
// Types explicites pour la sécurité + lisibilité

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
const zoneDisabled = menuDisabled
const dexDisabled = computed(() => menuDisabled.value || shlagedex.shlagemons.length === 0)
const achievementsDisabled = computed(() => menuDisabled.value || !achievements.hasAny)
const hasNewAchievements = computed(() => achievements.hasNewUnlocked)
const inventoryDisabled = computed(() =>
  menuDisabled.value || inventory.list.length === 0 || arena.inBattle || lockStore.isInventoryLocked,
)

function toggleInventory() {
  mobile.toggle('inventory')
}

function onZones() {
  mobile.toggle('zones')
}

function onGame() {
  layout.toggleGameVisibility((tab) => {
    if (tab === 'dex')
      return !dexDisabled.value
    if (tab === 'inventory')
      return !inventoryDisabled.value
    if (tab === 'zones')
      return !zoneDisabled.value
    if (tab === 'achievements')
      return !achievementsDisabled.value
    return true
  })
}

// Pour focus-ring personnalisés UnoCSS only
const focusRing = 'outline-none focus-visible:ring-2 focus-visible:ring-teal-400 dark:focus-visible:ring-teal-300'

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

const { t } = useI18n()

/**
 * État de la manette, qui dit si le jeu est visible :
 * - `game` : jeu seul, aucun outil ouvert (manette pleine) ;
 * - `split` : un outil est ouvert sous le jeu, qui reste visible au-dessus (manette cerclée) ;
 * - `hidden` : l'outil couvre tout l'écran, le jeu est masqué (manette grisée).
 */
const gameState = computed<'game' | 'split' | 'hidden'>(() => {
  if (mobile.current === 'game')
    return 'game'
  return layout.expanded ? 'hidden' : 'split'
})

type NavItem = {
  id: 'mode'
} | {
  id: 'achievements' | 'dex' | 'inventory' | 'zones'
  tab: 'achievements' | 'dex' | 'inventory' | 'zones'
  label: string
  short: string
  icon: string
  disabled: boolean
  count: number
  dot: boolean
  badgeColor: 'info' | 'danger'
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
    count: 0,
    dot: hasNewAchievements.value,
    badgeColor: 'info',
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
    badgeColor: 'info',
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
    badgeColor: 'info',
    markSeen: usage.markAllUsed,
    onClick: toggleInventory,
  },
  {
    id: 'zones',
    tab: 'zones',
    label: t('components.layout.MobileMenu.zones'),
    short: t('components.layout.MobileMenu.short.zones'),
    icon: 'i-carbon-map',
    disabled: zoneDisabled.value,
    count: newZoneCount.value,
    dot: false,
    badgeColor: 'danger',
    markSeen: visit.markAllAccessibleVisited,
    onClick: onZones,
  },
])
</script>

<template>
  <nav
    class="relative h-14 w-full flex items-stretch gap-0.5 border-t border-gray-200/70 bg-gray-50/90 px-1 backdrop-blur md:hidden sm:h-16 dark:border-gray-800 dark:bg-gray-900/95"
    role="navigation"
    :aria-label="t('components.layout.MobileMenu.nav')"
  >
    <template v-for="item in items" :key="item.id">
      <!-- Manette : met en avant le jeu, au centre de la barre -->
      <button
        v-if="item.id === 'mode'"
        type="button"
        :aria-label="t(`components.layout.MobileMenu.mode.aria.${gameState}`)"
        :aria-pressed="gameState !== 'hidden'"
        :tabindex="menuDisabled ? -1 : 0"
        :disabled="menuDisabled"
        class="group relative min-w-11 flex flex-1 flex-col items-center justify-end gap-0.5 pb-1 transition-colors"
        :class="[focusRing, menuDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer']"
        @click="onGame"
      >
        <span
          class="mode-glyph relative h-12 w-12 flex items-center justify-center border-2 rounded-full shadow-md transition-all duration-200 -mt-5 group-active:scale-95"
          :class="{
            'border-teal-500 bg-teal-500 text-white shadow-teal-500/40 dark:border-teal-300 dark:bg-teal-300 dark:text-gray-900': gameState === 'game',
            'border-teal-500 bg-gray-50 text-teal-600 dark:border-teal-300 dark:bg-gray-900 dark:text-teal-300': gameState === 'split',
            'border-gray-300 bg-gray-100 text-gray-400 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-500': gameState === 'hidden',
          }"
          aria-hidden="true"
        >
          <div class="i-carbon-game-console text-2xl" />
          <!-- Barre oblique : le gameplay est masqué par l'outil -->
          <span
            v-if="gameState === 'hidden'"
            class="absolute h-0.5 w-8 rotate-45 rounded-full bg-gray-400 dark:bg-gray-500"
          />
        </span>
        <span
          class="text-[10px] font-semibold leading-none transition-colors"
          :class="gameState === 'hidden' ? 'text-gray-500 dark:text-gray-400' : 'text-teal-600 dark:text-teal-300'"
          aria-hidden="true"
        >{{ t(`components.layout.MobileMenu.mode.${gameState}`) }}</span>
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
        @contextmenu.prevent="handleContextMenu(item.count > 0, item.markSeen)"
        @touchstart.passive="startLongPress(() => handleContextMenu(item.count > 0, item.markSeen))"
        @touchend="cancelLongPress"
        @touchmove.passive="cancelLongPress"
        @touchcancel="cancelLongPress"
      >
        <!-- Trait de l'onglet actif, collé au bord haut de la barre -->
        <span
          class="absolute left-1/2 top-0 h-0.5 rounded-full bg-teal-500 transition-all duration-200 -translate-x-1/2 dark:bg-teal-300"
          :class="mobile.current === item.tab ? 'w-8 opacity-100' : 'w-0 opacity-0'"
          aria-hidden="true"
        />
        <span
          class="relative h-7 w-12 flex items-center justify-center rounded-full transition-colors duration-200"
          :class="mobile.current === item.tab
            ? 'bg-teal-500/15 text-teal-600 dark:bg-teal-300/15 dark:text-teal-300'
            : 'text-gray-500 dark:text-gray-400 group-active:bg-gray-200/70 dark:group-active:bg-gray-700/60'"
        >
          <IconShlagedex v-if="item.id === 'dex'" class="h-5 w-5" aria-hidden="true" />
          <div v-else :class="item.icon" class="text-xl" aria-hidden="true" />
          <UiBadge
            v-if="item.count > 0 || item.dot"
            :color="item.badgeColor"
            size="xs"
            class="-right-0.5 -top-1"
          >{{ item.count > 0 ? item.count : '' }}</UiBadge>
        </span>
        <span
          class="text-[10px] leading-none transition-colors"
          :class="mobile.current === item.tab ? 'font-semibold text-teal-600 dark:text-teal-300' : 'font-medium text-gray-500 dark:text-gray-400'"
          aria-hidden="true"
        >{{ item.short }}</span>
      </button>
    </template>
  </nav>
</template>
