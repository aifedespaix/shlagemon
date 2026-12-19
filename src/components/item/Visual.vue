<script setup lang="ts">
import type { BallId } from '~/data/items/shlageball'
import type { Item } from '~/type/item'
import { isBallId } from '~/utils/ball'

/**
 * Visuel d'un objet : la SEULE façon d'afficher un objet dans l'interface
 * (boutiques, inventaire, boîtes, raccourcis, balles du labo…).
 *
 * Les balls passent toujours par `BallIcon`, colorée par la table unique
 * `ballColors` (utils/ball.ts) : une ball n'a donc jamais deux apparences
 * selon l'écran. Les autres objets utilisent leur icône vectorielle ou leur image.
 * La taille et le reste du style viennent des classes du parent.
 */
const props = defineProps<{
  item: Pick<Item, 'id' | 'icon' | 'iconClass' | 'image'>
  /** Texte alternatif ; sans lui, le visuel est décoratif. */
  alt?: string
}>()
</script>

<template>
  <BallIcon v-if="isBallId(props.item.id)" :ball="props.item.id as BallId" :label="props.alt" />
  <span
    v-else-if="props.item.icon"
    :class="[props.item.icon, props.item.iconClass]"
    :role="props.alt ? 'img' : undefined"
    :aria-label="props.alt"
    :aria-hidden="props.alt ? undefined : true"
  />
  <img
    v-else-if="props.item.image"
    loading="lazy"
    decoding="async"
    :src="props.item.image"
    :alt="props.alt ?? ''"
    class="object-contain"
  >
</template>
