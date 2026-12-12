<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { getMultiExpHint } from '~/utils/multiExpHint'

/**
 * Pastilles de décision d'un membre du Multi-EXP, lisibles d'un coup d'œil :
 * formes manquantes de la lignée (ou coche si complète) et évolution à venir.
 * La couleur ne porte jamais seule l'information : chaque état a sa forme et son texte.
 * `legend` affiche une pastille de chaque sorte, pour la légende.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const lineage = useLineageStore()

const hint = computed(() => getMultiExpHint(props.mon, lineage.ownedIds, lineage.statusOf(props.mon.base.id)))
const evo = computed(() => hint.value.evolution)

const targetNames = computed(() => evo.value
  ? evo.value.targets.map(b => lineage.knownIds.has(b.id)
      ? t(b.name)
      : '?').join(', ')
  : '')

const evoLabel = computed(() => {
  const e = evo.value
  if (!e)
    return ''
  const key = e.state === 'new'
    ? 'newEvolution'
    : 'ownedEvolution'
  const when = e.kind === 'item'
    ? t('components.multiExp.Hints.byItem')
    : e.ready
      ? t('components.multiExp.Hints.ready', { target: e.target })
      : t('components.multiExp.Hints.remaining', { n: e.remaining, target: e.target }, e.remaining)
  const blocked = e.blocked
    ? ` ${t('components.multiExp.Hints.blocked')}`
    : ''
  return `${t(`components.multiExp.Hints.${key}`, { names: targetNames.value })} ${when}${blocked}`
})

const evoText = computed(() => {
  const e = evo.value
  if (!e)
    return ''
  if (e.kind === 'item')
    return t('components.multiExp.Hints.itemShort')
  return e.ready
    ? t('components.multiExp.Hints.readyShort')
    : t('components.multiExp.Hints.levelShort', { n: e.target })
})

const missingLabel = computed(() => t('components.multiExp.Hints.missing', { n: hint.value.missing }, hint.value.missing))
</script>

<template>
  <span class="hints" role="group" :aria-label="t('components.multiExp.Hints.group')">
    <span
      v-if="hint.missing > 0"
      v-tooltip="missingLabel"
      class="pill pill-missing"
      role="img"
      :aria-label="missingLabel"
    >
      <span class="i-carbon:catalog" aria-hidden="true" />{{ hint.missing }}
    </span>
    <span
      v-else-if="hint.complete"
      v-tooltip="t('components.multiExp.Hints.complete')"
      class="pill pill-complete"
      role="img"
      :aria-label="t('components.multiExp.Hints.complete')"
    >
      <span class="i-carbon:checkmark-filled" aria-hidden="true" />
    </span>
    <span
      v-if="evo"
      v-tooltip="evoLabel"
      class="pill"
      :class="[evo.state === 'new' ? 'pill-new' : 'pill-owned', evo.blocked ? 'is-blocked' : '']"
      role="img"
      :aria-label="evoLabel"
    >
      <span
        :class="evo.state === 'owned' ? 'i-carbon:copy' : evo.kind === 'item' ? 'i-carbon:flash' : evo.ready ? 'i-carbon:upgrade' : 'i-carbon:arrow-up'"
        aria-hidden="true"
      />{{ evoText }}
    </span>
  </span>
</template>

<style scoped>
.hints {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  height: 1.25rem;
  border-radius: 999px;
  padding: 0 0.4rem;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* Formes manquantes : orange, comme la pastille de lignée du Shlagédex. */
.pill-missing {
  background: rgb(217 119 6 / 0.16);
  color: rgb(180 83 9);
}
.pill-complete {
  background: rgb(5 150 105 / 0.16);
  color: rgb(4 120 87);
}
/* Évolution qui complète le Shlagédex : vert plein, à garder. */
.pill-new {
  background: rgb(5 150 105);
  color: #fff;
}
/* Évolution déjà possédée : gris en pointillés, à retirer. */
.pill-owned {
  border: 1px dashed rgb(107 114 128);
  color: rgb(75 85 99);
}
.is-blocked {
  opacity: 0.6;
}
.dark .pill-missing {
  background: rgb(217 119 6 / 0.25);
  color: rgb(252 211 77);
}
.dark .pill-complete {
  background: rgb(5 150 105 / 0.25);
  color: rgb(110 231 183);
}
.dark .pill-new {
  background: rgb(16 185 129);
  color: rgb(2 44 34);
}
.dark .pill-owned {
  border-color: rgb(156 163 175);
  color: rgb(209 213 219);
}
</style>
