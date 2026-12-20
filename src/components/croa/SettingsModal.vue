<script setup lang="ts">
/**
 * Réglages du Croa de l'espace (capture automatique), ouverts depuis le bouton
 * du header. Feuille du bas sur mobile (gabarit UiModal). De haut en bas :
 * l'état du Croa (interrupteur + équipé ou non), le tri des ennemis (deux
 * filtres, une rareté minimale) et une phrase qui résume ce qui sera capturé.
 */
import { DEFAULT_FINISH_THRESHOLD } from '~/constants/progression'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t } = useI18n()
const croa = useSpaceCroaStore()
const k = 'components.croa.SettingsModal'
const panel = useMainPanelStore()

const open = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v),
})

/** Noms des balles à racheter, séparés par « , ». */
const needed = computed(() => croa.adaptedBalls.map(b => t(b.name)).join(', '))
function goShop() {
  open.value = false
  panel.showShop()
}

/** Rareté minimale : paliers rapides. */
const presets = [1, 50, 100, 150, 200]
const isDefault = computed(() => croa.enabled && !croa.shinyOnly && !croa.skipOwnedShiny && !croa.upgradeOnly && croa.minRarity === 1
  && croa.finishEnabled && croa.finishThreshold === DEFAULT_FINISH_THRESHOLD)

const anomalyMax = computed(() => useAnomalyStore().maxRarity)

/** Finition : seuil en curseur, de 100 à 199 (200 = rien à finir). */
const finishPresets = [150, 180, 190, 195, 199]
const finishCost = computed(() => croa.finishCost(croa.finishThreshold))
/** Aperçu en une phrase : « 10 captures au plus, 2 niveaux perdus au plus ». */
const finishPreview = computed(() => t(`${k}.finish.preview`, {
  n: finishCost.value.captures,
  from: croa.finishThreshold,
  max: anomalyMax.value,
}, finishCost.value.captures))

const status = computed<'off' | 'on'>(() => croa.enabled ? 'on' : 'off')

/** « Capturera … » : lit les filtres à voix haute. */
const summary = computed(() => {
  const parts: string[] = []
  parts.push(croa.shinyOnly
    ? t(`${k}.sum.shiny`)
    : t(`${k}.sum.any`))
  if (croa.minRarity > 1)
    parts.push(t(`${k}.sum.rarity`, { n: croa.minRarity }))
  if (croa.upgradeOnly)
    parts.push(t(`${k}.sum.upgrade`))
  const sentence = `${parts.join(' ')}.`
  const finish = croa.finishEnabled
    ? ` ${t(`${k}.sum.finish`, { n: croa.finishThreshold })}`
    : ''
  return croa.skipOwnedShiny
    ? `${sentence}${finish} ${t(`${k}.sum.skipOwned`)}`
    : `${sentence}${finish}`
})
</script>

<template>
  <UiModal v-model="open" :title="t(`${k}.title`)" size="md">
    <div class="croa flex flex-col gap-4">
      <!-- Alerte : plus de balle utilisable -->
      <section v-if="croa.needsBalls" class="alert" role="alert">
        <span class="i-carbon-warning-filled mt-0.5 flex-none text-xl text-orange-500" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <b class="block text-sm">{{ t(`${k}.alert.title`) }}</b>
          <p class="mt-0.5 text-xs">
            {{ t(croa.refLevel > 150 ? `${k}.alert.textMaster` : `${k}.alert.text`, { lvl: croa.refLevel, balls: needed }) }}
          </p>
          <UiButton class="mt-2" size="sm" variant="outline" @click="goShop">
            {{ t(`${k}.alert.shop`) }}
          </UiButton>
        </div>
      </section>

      <!-- Carte d'état : l'interrupteur général et ce que fait le Croa en ce moment -->
      <section class="hero" :class="`is-${status}`">
        <span class="hero-orb" aria-hidden="true">
          <span class="i-game-icons:galaxy" />
        </span>
        <div class="min-w-0 flex-1">
          <b class="block text-base leading-tight">{{ t(`${k}.status.${status}.title`) }}</b>
          <span class="mt-0.5 block text-xs opacity-80">
            {{ t(`${k}.status.${status}.text`) }}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          class="switch"
          :aria-checked="croa.enabled"
          :aria-label="t(`${k}.enabled`)"
          @click="croa.enabled = !croa.enabled"
        >
          <span class="switch-knob" />
        </button>
      </section>

      <div class="flex flex-col gap-4 transition-opacity" :class="{ 'opacity-45 pointer-events-none': !croa.enabled }" :aria-disabled="!croa.enabled">
        <!-- Deux filtres, en cartes à cocher -->
        <section class="flex flex-col gap-2">
          <h3 class="eyebrow">
            {{ t(`${k}.filters`) }}
          </h3>
          <button
            type="button"
            role="switch"
            class="opt"
            :class="{ 'is-on': croa.shinyOnly }"
            :aria-checked="croa.shinyOnly"
            :disabled="!croa.enabled"
            @click="croa.shinyOnly = !croa.shinyOnly"
          >
            <span class="opt-ico i-carbon-star-filled text-amber-500" aria-hidden="true" />
            <span class="min-w-0 flex-1 text-left">
              <b class="block text-sm">{{ t(`${k}.shinyOnly.title`) }}</b>
              <span class="block text-xs opacity-70">{{ t(`${k}.shinyOnly.text`) }}</span>
            </span>
            <span class="tick" aria-hidden="true"><span class="i-carbon-checkmark" /></span>
          </button>
          <button
            type="button"
            role="switch"
            class="opt"
            :class="{ 'is-on': croa.skipOwnedShiny }"
            :aria-checked="croa.skipOwnedShiny"
            :disabled="!croa.enabled"
            @click="croa.skipOwnedShiny = !croa.skipOwnedShiny"
          >
            <span class="opt-ico i-carbon-star-review text-amber-500" aria-hidden="true" />
            <span class="min-w-0 flex-1 text-left">
              <b class="block text-sm">{{ t(`${k}.skipOwned.title`) }}</b>
              <span class="block text-xs opacity-70">{{ t(`${k}.skipOwned.text`) }}</span>
            </span>
            <span class="tick" aria-hidden="true"><span class="i-carbon-checkmark" /></span>
          </button>
          <button
            type="button"
            role="switch"
            class="opt"
            :class="{ 'is-on': croa.upgradeOnly }"
            :aria-checked="croa.upgradeOnly"
            :disabled="!croa.enabled"
            @click="croa.upgradeOnly = !croa.upgradeOnly"
          >
            <span class="opt-ico i-carbon-book text-brand-ink" aria-hidden="true" />
            <span class="min-w-0 flex-1 text-left">
              <b class="block text-sm">{{ t(`${k}.upgradeOnly.title`) }}</b>
              <span class="block text-xs opacity-70">{{ t(`${k}.upgradeOnly.text`) }}</span>
            </span>
            <span class="tick" aria-hidden="true"><span class="i-carbon-checkmark" /></span>
          </button>
        </section>

        <!-- Rareté minimale -->
        <section class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="eyebrow">
              {{ t(`${k}.rarity.title`) }}
            </h3>
            <span class="text-sm font-bold tabular-nums">
              {{ croa.minRarity <= 1 ? t(`${k}.rarity.all`) : t(`${k}.rarity.value`, { n: croa.minRarity }) }}
            </span>
          </div>
          <UiRange
            v-model="croa.minRarity"
            :min="1"
            :max="200"
            :step="1"
            :disabled="!croa.enabled"
            :aria-label="t(`${k}.rarity.title`)"
          />
          <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t(`${k}.rarity.presets`)">
            <button
              v-for="p in presets"
              :key="p"
              type="button"
              class="chip"
              :class="{ 'is-on': croa.minRarity === p }"
              :disabled="!croa.enabled"
              @click="croa.minRarity = p"
            >
              {{ p === 1 ? t(`${k}.rarity.all`) : p }}
            </button>
          </div>
        </section>

        <!-- Finition : boucler la rareté max sans rareté minimale -->
        <section class="flex flex-col gap-2">
          <h3 class="eyebrow">
            {{ t(`${k}.finish.title`) }}
          </h3>
          <button
            type="button"
            role="switch"
            class="opt"
            :class="{ 'is-on': croa.finishEnabled }"
            :aria-checked="croa.finishEnabled"
            :disabled="!croa.enabled"
            @click="croa.finishEnabled = !croa.finishEnabled"
          >
            <span class="opt-ico i-carbon-flag-filled text-brand-ink" aria-hidden="true" />
            <span class="min-w-0 flex-1 text-left">
              <b class="block text-sm">{{ t(`${k}.finish.toggle`) }}</b>
              <span class="block text-xs opacity-70">{{ t(`${k}.finish.text`) }}</span>
            </span>
            <span class="tick" aria-hidden="true"><span class="i-carbon-checkmark" /></span>
          </button>
          <template v-if="croa.finishEnabled">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-xs opacity-70">{{ t(`${k}.finish.from`) }}</span>
              <span class="text-sm font-bold tabular-nums">{{ t(`${k}.rarity.value`, { n: croa.finishThreshold }) }}</span>
            </div>
            <UiRange
              v-model="croa.finishThreshold"
              :min="100"
              :max="anomalyMax - 1"
              :step="1"
              :disabled="!croa.enabled"
              :aria-label="t(`${k}.finish.title`)"
            />
            <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t(`${k}.rarity.presets`)">
              <button
                v-for="p in finishPresets"
                :key="p"
                type="button"
                class="chip"
                :class="{ 'is-on': croa.finishThreshold === p }"
                :disabled="!croa.enabled"
                @click="croa.finishThreshold = p"
              >
                {{ p }}
              </button>
            </div>
            <p class="finish-cost text-xs">
              <span class="i-carbon-time flex-none" aria-hidden="true" />
              <span>
                {{ finishPreview }}
                {{ t(`${k}.finish.loss`, { l: finishCost.levelLoss }, finishCost.levelLoss) }}
                <b v-if="croa.finishingCount > 0">{{ t(`${k}.finish.now`, { n: croa.finishingCount }, croa.finishingCount) }}</b>
              </span>
            </p>
          </template>
        </section>

        <!-- Ce que le Croa va réellement faire -->
        <section class="summary">
          <span class="i-carbon-information mt-0.5 flex-none text-brand-ink" aria-hidden="true" />
          <p class="text-sm" aria-live="polite">
            <b>{{ t(`${k}.sum.lead`) }}</b> {{ summary }}
          </p>
        </section>
      </div>

      <p class="note">
        <span class="i-carbon-flash flex-none" aria-hidden="true" />
        <span>{{ t(`${k}.ultra`) }}</span>
      </p>
      <p class="note">
        <span class="i-carbon-circle-dash flex-none" aria-hidden="true" />
        <span>{{ t(`${k}.balls`) }}</span>
      </p>
    </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2">
        <UiButton variant="ghost" tone="neutral" size="sm" :disabled="isDefault" @click="croa.reset()">
          {{ t(`${k}.reset`) }}
        </UiButton>
        <UiButton variant="plain" size="sm" @click="open = false">
          {{ t(`${k}.done`) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>

<style scoped>
.alert {
  display: flex;
  gap: 0.625rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(249 115 22 / 0.7);
  background: rgb(249 115 22 / 0.12);
}
.eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.6;
}
/* Carte d'état : fond cosmique plat, la couleur dit l'état */
.hero {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding: 0.875rem;
  border-radius: 0.875rem;
  color: #f1f0ff;
  background: linear-gradient(135deg, #1e1b3a, #2b2358);
  border: 1px solid rgb(139 92 246 / 0.45);
  transition:
    filter 0.2s,
    border-color 0.2s;
}
.hero.is-off {
  filter: grayscale(1);
  border-color: rgb(148 163 184 / 0.4);
}
.hero-orb {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 3rem;
  height: 3rem;
  border-radius: 999px;
  font-size: 1.75rem;
  color: #c4b5fd;
  background: rgb(139 92 246 / 0.18);
}
.hero.is-on .hero-orb::after {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 999px;
  border: 1px solid rgb(167 139 250 / 0.6);
  animation: orb 2.4s ease-out infinite;
}
@keyframes orb {
  from {
    transform: scale(0.9);
    opacity: 0.9;
  }
  to {
    transform: scale(1.25);
    opacity: 0;
  }
}
.switch {
  position: relative;
  flex: none;
  width: 3rem;
  height: 1.75rem;
  border-radius: 999px;
  background: rgb(148 163 184 / 0.5);
  transition: background 0.15s;
}
.switch[aria-checked='true'] {
  background: rgb(var(--brand-500));
}
.switch-knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 1.375rem;
  height: 1.375rem;
  border-radius: 999px;
  background: #fff;
  transition: transform 0.15s;
}
.switch[aria-checked='true'] .switch-knob {
  transform: translateX(1.25rem);
}
.switch:focus-visible,
.opt:focus-visible,
.chip:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 2px;
}
/* Cartes à cocher : toute la ligne est cliquable (≥ 56 px) */
.opt {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(148 163 184 / 0.4);
  transition:
    border-color 0.15s,
    background 0.15s;
}
.opt:hover:not(:disabled) {
  background: rgb(148 163 184 / 0.1);
}
.opt.is-on {
  border-color: rgb(var(--brand-500));
  background: rgb(var(--brand-500) / 0.1);
}
.opt-ico {
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
}
.tick {
  display: grid;
  place-items: center;
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 999px;
  border: 2px solid rgb(148 163 184 / 0.6);
  color: transparent;
  font-size: 0.875rem;
  transition: all 0.15s;
}
.opt.is-on .tick {
  border-color: rgb(var(--brand-500));
  background: rgb(var(--brand-500));
  color: #fff;
}
.chip {
  min-width: 3rem;
  min-height: 2.25rem;
  padding: 0 0.75rem;
  border-radius: 999px;
  border: 1px solid rgb(148 163 184 / 0.5);
  font-size: 0.8125rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.chip.is-on {
  border-color: rgb(var(--brand-500));
  background: rgb(var(--brand-500));
  color: #fff;
}
.summary {
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  background: rgb(148 163 184 / 0.12);
}
.finish-cost {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  opacity: 0.8;
}
.note {
  display: flex;
  gap: 0.5rem;
  font-size: 0.75rem;
  opacity: 0.7;
}
@media (prefers-reduced-motion: reduce) {
  .hero.is-on .hero-orb::after {
    animation: none;
  }
}
</style>

<style>
html.reduce-motion .hero-orb::after {
  animation: none !important;
}
</style>
