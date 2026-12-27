<script setup lang="ts">
import type { Item } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import { storeToRefs } from 'pinia'
import UiButton from '~/components/ui/Button.vue'
import UiKbd from '~/components/ui/Kbd.vue'
import UiListItem from '~/components/ui/ListItem.vue'
import UiModal from '~/components/ui/Modal.vue'
import { badgeBox, eggBox, fabulousPotion, mysteriousPotion, specialPotion } from '~/data/items'
import { isThrowable } from '~/data/items/throwables'
import { wearableEffect } from '~/utils/itemEffect'

const props = withDefaults(defineProps<{
  /** Item to display. */
  item: Item
  /** Quantity owned for this item. */
  qty: number
  /** Whether the entire card is disabled. */
  disabled?: boolean
  /** Whether the action button is disabled. */
  actionDisabled?: boolean
  /** Présentation : ligne ou tuile (comme le Shlagédex). */
  layout?: 'list' | 'grid'
  /** Porteur de cet exemplaire : la carte montre sa bouille et propose le transfert. */
  holder?: DexShlagemon
}>(), { layout: 'list' })
const emit = defineEmits<{
  (e: 'use'): void
  (e: 'sell'): void
  (e: 'unequip'): void
}>()
const { t } = useI18n()

const usage = useItemUsageStore()
const shortcutStore = useShortcutsStore()
const shortcutModal = useItemShortcutModalStore()
const { shortcuts } = storeToRefs(shortcutStore)
const { isMobile } = storeToRefs(useUIStore())
const battleCooldown = useBattleItemCooldownStore()

// Animation / états
const showInfo = ref(false)
const zoom = ref(false)

// Types / catégories spéciales
const kingPotionIds = [fabulousPotion.id, mysteriousPotion.id, specialPotion.id] as const
const isEgg = computed(() => props.item.id.startsWith('oeuf-'))
const isBox = computed(() => props.item.id === eggBox.id || props.item.id === badgeBox.id)
const isKingPotion = computed(() => kingPotionIds.includes(props.item.id))
const isUnused = computed(() => !usage.used[props.item.id])
const isBattleItem = computed(() => props.item.category === 'battle')
const showCooldown = computed(() => isBattleItem.value && battleCooldown.isActive)

// Effet visuel si ball (teinte)

// Description courte sous le nom (ligne de la liste)
const blurb = computed(() => props.holder
  ? t('components.inventory.ItemCard.wornBy', {
      name: t(props.holder.base.name),
    })
  : props.item.wearable
    ? wearableEffect(props.item, t)
    : t(props.item.description, props.item.descriptionParams),
)

// Infos pour la modale détaillée
const details = computed(() =>
  t(
    props.item.details ?? props.item.description,
    props.item.details ? props.item.detailsParams : props.item.descriptionParams,
  ),
)

/** Bonus chiffré du matos porté, quand l'explication ne le donne pas. */
const stat = computed(() => props.item.wearable && !details.value.includes('%') && 'effectType' in props.item
  ? wearableEffect(props.item, t)
  : '')

// Libellé du bouton d'action selon le type d'item
const actionLabel = computed(() => {
  if (props.holder)
    return t('components.inventory.ItemCard.action.transfer')
  if (isBox.value)
    return t('components.inventory.ItemCard.action.open')
  if ('catchBonus' in props.item || props.item.wearable || isKingPotion.value || isThrowable(props.item.id)) {
    return props.actionDisabled
      ? t('components.inventory.ItemCard.action.equipped')
      : t('components.inventory.ItemCard.action.equip')
  }
  return t('components.inventory.ItemCard.action.use')
})

// Touche de raccourci associée
const shortcutKey = computed(() => {
  const entry = shortcuts.value.find(s => s.action.type === 'use-item' && s.action.itemId === props.item.id)
  return entry?.key || '?'
})

// Ouvre la modale d'affectation de raccourci
function openShortcutModal() {
  shortcutModal.open(props.item)
}

// Utilise l'item depuis la modale d'info
function useFromModal() {
  showInfo.value = false
  emit('use')
}

function unequipFromModal() {
  showInfo.value = false
  emit('unequip')
}

// Affiche la modale d'info, marque comme "vu"
function onCardClick() {
  showInfo.value = true
  usage.markUsed(props.item.id)
}

// Animation zoom rapide sur ouverture
watch(showInfo, (val) => {
  if (val) {
    zoom.value = true
    useTimeoutFn(() => (zoom.value = false), 200)
  }
})
</script>

<template>
  <!-- LISTE : une ligne par objet (mêmes proportions que le Shlagédex) -->
  <UiListItem
    v-if="props.layout === 'list'"
    class="inv-item gap-1 border-gray-300 dark:border-gray-700 !px-2.5 !py-2"
    :active="showInfo"
    :highlight="isUnused"
    role="button"
    :aria-label="t(props.item.name)"
    :color="showCooldown ? 'locked' : undefined"
    :disabled="props.disabled || showCooldown"
    @click="onCardClick"
  >
    <template #left>
      <div class="relative mr-1 h-12 w-12 flex flex-shrink-0 items-center justify-center rounded-lg bg-slate-100 p-1.5 dark:bg-white/5">
        <ItemVisual :item="props.item" :alt="t(props.item.name)" class="h-full w-full" />
        <InventoryHolderBadge v-if="props.holder" :mon="props.holder" />
      </div>
    </template>

    <div class="min-w-0 flex flex-col gap-0.5 leading-tight">
      <span class="truncate text-[15px] font-semibold">{{ t(props.item.name) }}</span>
      <span class="line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{{ blurb }}</span>
    </div>

    <template #right>
      <div class="ml-1 min-w-8 w-20 flex flex-col items-end justify-center gap-1">
        <div v-if="qty > 1 || !isMobile" class="w-full flex items-center justify-end gap-1">
          <span
            v-if="qty > 1"
            class="flex-1 text-right text-[17px] font-extrabold leading-none tabular-nums"
          ><span class="mr-0.5 text-[10px] text-gray-500 font-bold dark:text-gray-400">×</span><UiNum :value="qty" /></span>
          <UiKbd
            v-if="!isMobile"
            v-tooltip="t('components.inventory.ItemCard.shortcutTooltip')"
            clickable
            size="sm"
            :key-name="shortcutKey"
            @click.stop="openShortcutModal"
          />
        </div>
        <UiButton
          v-if="!isEgg"
          :disabled="props.actionDisabled || showCooldown"
          size="xs"
          class="flex items-center justify-center gap-1 !w-full"
          :aria-label="actionLabel"
          @click.stop="emit('use')"
        >
          <div i-carbon-play />
          <span class="text-xs font-medium">{{ actionLabel }}</span>
        </UiButton>
      </div>
    </template>

    <div
      v-if="showCooldown"
      class="absolute inset-0 flex items-center justify-center text-lg font-bold"
      aria-live="polite"
    >
      {{ battleCooldown.remaining }}s
    </div>
  </UiListItem>

  <!-- GRILLE : une tuile par objet -->
  <div
    v-else
    role="button"
    :aria-label="t(props.item.name)"
    :aria-disabled="props.disabled || showCooldown || undefined"
    :tabindex="props.disabled || showCooldown ? -1 : 0"
    class="inv-item relative min-w-0 flex flex-col items-stretch gap-1 border border-gray-300 rounded-lg bg-white px-2 py-2 text-center shadow-sm outline-none transition-all duration-150 active:scale-100 hover:scale-[1.02] dark:border-gray-700 dark:bg-gray-900/70 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-brand-400"
    :class="[
      props.disabled || showCooldown ? 'pointer-events-none opacity-50 saturate-0' : '',
      showInfo ? 'border-brand-400 bg-brand-100 ring-2 ring-brand-300 dark:border-brand-500 dark:bg-brand-900/50 dark:ring-brand-700' : '',
      isUnused ? 'animate-highlight' : '',
    ]"
    @click="onCardClick"
    @keydown.enter.space.prevent="onCardClick"
  >
    <div class="relative aspect-square w-full flex items-center justify-center rounded-lg bg-slate-100 p-3 dark:bg-white/5">
      <ItemVisual :item="props.item" :alt="t(props.item.name)" class="h-full w-full" />
      <span
        v-if="qty > 1"
        class="pointer-events-none absolute left-1 top-1 border border-gray-300 rounded-md bg-white px-1.5 text-[11px] font-extrabold leading-4 tabular-nums dark:border-gray-700 dark:bg-gray-900"
      >×<UiNum :value="qty" /></span>
      <InventoryHolderBadge v-if="props.holder" :mon="props.holder" />
    </div>
    <span class="truncate text-sm font-semibold leading-tight">{{ t(props.item.name) }}</span>
    <UiButton
      v-if="!isEgg"
      :disabled="props.actionDisabled || showCooldown"
      size="xs"
      class="flex items-center justify-center gap-1 !w-full"
      :aria-label="actionLabel"
      @click.stop="emit('use')"
    >
      <div i-carbon-play />
      <span class="text-xs font-medium">{{ actionLabel }}</span>
    </UiButton>
    <div
      v-if="showCooldown"
      class="absolute inset-0 flex items-center justify-center text-lg font-bold"
      aria-live="polite"
    >
      {{ battleCooldown.remaining }}s
    </div>
  </div>

  <UiModal v-model="showInfo">
    <div class="flex flex-col items-center gap-2">
      <ItemVisual :item="props.item" :alt="t(props.item.name)" class="h-16 w-16" />
      <h3 class="text-lg font-bold">
        {{ t(props.item.name) }}
      </h3>
      <p class="text-center text-sm">
        {{ details }}
      </p>
      <p v-if="stat" class="text-center text-sm font-semibold">
        {{ stat }}
      </p>
      <p v-if="props.holder" class="text-center text-xs font-semibold">
        {{ blurb }}
      </p>
      <UiButton
        v-if="!isEgg"
        class="flex items-center gap-1 text-xs"
        :disabled="props.actionDisabled || showCooldown"
        size="sm"
        @click.stop="useFromModal"
      >
        <div i-carbon-play inline-block />
        {{ actionLabel }}
      </UiButton>
      <UiButton v-if="props.holder" variant="outline" tone="neutral" size="sm" class="text-xs" @click.stop="unequipFromModal">
        {{ t('components.inventory.ItemCard.action.unequip') }}
      </UiButton>
    </div>
  </UiModal>
</template>
