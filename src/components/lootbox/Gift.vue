<script setup lang="ts">
// @unocss-include
import type { LootGift } from '~/type/lootbox'
import IconShlagidiamond from '~/components/icon/Shlagidiamond.vue'
import IconShlagidolar from '~/components/icon/Shlagidolar.vue'
import IconShlagpur from '~/components/icon/Shlagpur.vue'
import { cosmetics } from '~/data/cosmetics'
import { allItems } from '~/data/items'
import { formatCompact } from '~/utils/formatCompact'

/**
 * Un cadeau tiré : icône, nom, quantité, rareté écrite en toutes lettres
 * (jamais la couleur seule). `row` donne la variante en ligne (animation C).
 */
const props = defineProps<{
  gift: LootGift
  row?: boolean
}>()

const { t, locale } = useI18n()

const item = computed(() => props.gift.kind === 'item'
  ? allItems.find(i => i.id === (props.gift as Extract<LootGift, { kind: 'item' }>).id)
  : undefined)

const cosmetic = computed(() => props.gift.kind === 'cosmetic'
  ? cosmetics.find(c => c.id === (props.gift as Extract<LootGift, { kind: 'cosmetic' }>).id)
  : undefined)

const name = computed(() => {
  if (props.gift.kind === 'currency')
    return t(`components.lootbox.Gift.currency.${props.gift.currency}`)
  if (props.gift.kind === 'cosmetic')
    return t(`data.cosmetics.${props.gift.id}`)
  return item.value
    ? t(item.value.name)
    : props.gift.id
})

const currencyIcon = computed(() => {
  if (props.gift.kind !== 'currency')
    return null
  return {
    shlagidolar: IconShlagidolar,
    shlagidiamond: IconShlagidiamond,
    shlagpur: IconShlagpur,
    chips: null,
    etron: null,
  }[props.gift.currency]
})

/** Jetons, Étron Coins et cosmétiques n'ont pas d'image : une icône. */
const glyph = computed(() => {
  if (props.gift.kind === 'cosmetic')
    return `${cosmetic.value?.icon} text-fuchsia-600 dark:text-fuchsia-400`
  if (props.gift.kind !== 'currency')
    return null
  if (props.gift.currency === 'chips')
    return 'i-mdi:poker-chip text-red-600 dark:text-red-400'
  if (props.gift.currency === 'etron')
    return 'i-mdi:emoticon-poop text-amber-800 dark:text-amber-500'
  return null
})
</script>

<template>
  <li class="gift" :class="[`loot-r${props.gift.rarity}`, { 'is-row': props.row }]">
    <span class="icon" aria-hidden="true">
      <component :is="currencyIcon" v-if="currencyIcon" class="size-full" />
      <ItemVisual v-else-if="item" :item="item" class="block size-full" />
      <span v-else-if="glyph" class="block size-full" :class="glyph" />
    </span>
    <span class="name">{{ name }}</span>
    <span v-if="props.gift.kind !== 'cosmetic'" class="qty">×{{ formatCompact(props.gift.qty, locale) }}</span>
    <span class="rarity">{{ t(`components.lootbox.Gift.rarity.${props.gift.rarity}`) }}</span>
  </li>
</template>

<style scoped>
.gift {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 92px;
  min-height: 118px;
  padding: 10px 6px 6px;
  text-align: center;
  list-style: none;
  background: var(--ls);
  border: 2px solid var(--lc);
  border-top-width: 7px;
}
/* Épique et légendaire : une onde de la couleur de rareté à l'arrivée, puis un reflet. */
.gift.loot-r2,
.gift.loot-r3 {
  position: relative;
  overflow: hidden;
}
.gift.loot-r2::after,
.gift.loot-r3::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: -40%;
  width: 28%;
  background: #fff;
  opacity: 0;
  transform: skewX(-20deg) translateX(0);
  pointer-events: none;
  animation: glint 0.9s ease-in-out 0.45s;
}
.gift.loot-r3::after {
  animation-iteration-count: 3;
  animation-duration: 1.2s;
}
@keyframes glint {
  0% {
    opacity: 0.7;
    transform: skewX(-20deg) translateX(0);
  }
  100% {
    opacity: 0;
    transform: skewX(-20deg) translateX(520%);
  }
}
.icon {
  width: 32px;
  height: 32px;
  font-size: 32px;
}
.name {
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
}
.qty {
  font-size: 12px;
  font-weight: 800;
}
.rarity {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lc);
}
.gift.is-row {
  flex-direction: row;
  width: 100%;
  min-height: 44px;
  flex: none;
  gap: 10px;
  padding: 6px 10px;
  border-width: 2px;
  border-left-width: 8px;
  text-align: left;
}
.is-row .icon {
  width: 24px;
  height: 24px;
  font-size: 24px;
  flex: none;
}
.is-row .name {
  flex: 1;
  font-size: 13px;
}
</style>
