<script setup lang="ts">
import type { ShlagemonType, TypeName } from '~/type'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { typeIcons } from '~/utils/typeIcons'

/**
 * Type affiché en simple pastille ronde (icône + couleur). Le détail complet
 * (nom, faiblesses, résistances, types contre lesquels il est efficace) est
 * dans une infobulle : survol, focus clavier ou tap sur mobile.
 */
const props = defineProps<{
  value: Readonly<ShlagemonType>
}>()

const { t } = useI18n()

const name = computed(() => t(props.value.name))
const icon = computed(() => typeIcons[props.value.id])

/** Types qui subissent des dégâts accrus de ce type. */
const strongAgainst = computed<TypeName[]>(() =>
  (Object.values(shlagemonTypes) as ShlagemonType[])
    .filter(type => type.weakness.includes(props.value.id))
    .map(type => type.id),
)

function escape(text: string) {
  return text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
}

function dots(ids: readonly TypeName[]) {
  if (!ids.length)
    return `<i>${escape(t('components.shlagemon.TypeIcon.none'))}</i>`
  return [
    ...new Set(ids),
  ].map((id) => {
    const type = shlagemonTypes[id]
    return `<span style="display:inline-flex;align-items:center;gap:3px;margin-right:6px;white-space:nowrap"><span style="width:8px;height:8px;border-radius:50%;background:${type.color}"></span>${escape(t(type.name))}</span>`
  }).join('')
}

function line(label: string, ids: readonly TypeName[]) {
  return `<div style="margin-top:3px"><b>${escape(label)}</b> ${dots(ids)}</div>`
}

const tooltip = computed(() => ({
  html: true,
  content: `<div style="max-width:230px;text-align:left"><div style="font-weight:800">${escape(name.value)}</div>${
    line(t('components.shlagemon.TypeIcon.weakTo'), props.value.weakness)
  }${line(t('components.shlagemon.TypeIcon.resists'), props.value.resistance)
  }${line(t('components.shlagemon.TypeIcon.strongAgainst'), strongAgainst.value)
  }</div>`,
}))
</script>

<template>
  <button
    v-tooltip="tooltip"
    type="button"
    class="type-icon"
    :style="{ '--c': value.color }"
    :aria-label="t('components.shlagemon.TypeIcon.hint', { name })"
    @click.stop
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
  cursor: help;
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
