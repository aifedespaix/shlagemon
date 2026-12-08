<script setup lang="ts">
import type { ShlagemonType } from '~/type'
import { typeIcons } from '~/utils/typeIcons'

/**
 * Type affiché en simple pastille ronde (icône + couleur). Toucher la pastille
 * ouvre la modale d'infos du type (forces, faiblesses, résistances).
 */
const props = withDefaults(defineProps<{
  value: Readonly<ShlagemonType>
  /** `md` (22 px, cartes de combat) ou `lg` (32 px, écrans où le type guide un choix). */
  size?: 'md' | 'lg'
}>(), { size: 'md' })

const { t } = useI18n()
const modal = useTypeInfoModalStore()

const name = computed(() => t(props.value.name))
const icon = computed(() => typeIcons[props.value.id])
</script>

<template>
  <button
    type="button"
    class="type-icon"
    :class="{ 'is-lg': size === 'lg' }"
    :style="{ '--c': value.color }"
    :aria-label="t('components.shlagemon.TypeIcon.hint', { name })"
    @click.stop="modal.open(value.id)"
  >
    <span :class="icon" aria-hidden="true" />
  </button>
</template>

<style scoped>
.type-icon {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--c);
  color: #fff;
  font-size: 13px;
  box-shadow: inset 0 0 0 1px var(--sc-type-edge, rgba(15, 23, 42, 0.12));
  cursor: pointer;
}
.type-icon.is-lg {
  width: 32px;
  height: 32px;
  font-size: 19px;
}
/* Zone tactile élargie (≥ 36 px) sans agrandir la pastille. */
.type-icon::after {
  content: '';
  position: absolute;
  inset: -7px;
}
.type-icon:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
</style>
