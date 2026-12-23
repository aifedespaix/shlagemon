<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Barre d'équipe du mode Multi-EXP : places, XP obtenue, principal conseillé,
 * membres qui ne gagnent rien, annulation.
 */
const { t } = useI18n()
const dex = useShlagedexStore()
const store = useMultiExpStore()
const auto = useMultiExpAutoStore()
const mode = useMultiExpModalStore()
const principalChange = usePrincipalChangeStore()
const zoneFavorite = useZoneFavoriteStore()
const zone = useZoneStore()
const team = useMultiExpTeam()

const freeSlots = computed(() => Math.max(0, store.slots - store.members.length))
const share = computed(() => team.percent(store.sharePercent))
const keep = computed(() => Math.round(store.activeKeepRatio * 100))
const coach = computed(() => auto.coach)
const enabled = computed({
  get: () => !store.paused,
  set: (on: boolean) => store.setPaused(!on),
})
const favorite = computed(() => zoneFavorite.favoriteOf(zone.currentId))
/** Les « trop bas » ont leur propre message quand un principal est conseillé. */
const coached = computed(() => !principalChange.queued && !auto.offer && !!coach.value)
const stuck = computed(() => store.ineligible.filter(i => !coached.value || i.reason !== 'tooLow').length)

function idle(mon: DexShlagemon) {
  return !['gains', 'principal'].includes(store.status(mon))
}

/** La question se pose hors du mode : on le quitte pour l'afficher. */
function ask() {
  auto.asking = true
  mode.close()
}

function takeCoach(mon: DexShlagemon) {
  principalChange.requestAfterFight(mon)
}
</script>

<template>
  <section class="bar min-w-0 w-full flex flex-col gap-1.5 rounded-lg p-1.5" :class="{ 'is-paused': store.paused }" :aria-label="t('components.multiExp.Bar.title')">
    <label class="power">
      <strong class="min-w-0 flex-1">{{ t(`components.multiExp.Bar.${store.paused ? 'off' : 'on'}`) }}</strong>
      <input v-model="enabled" type="checkbox" role="switch" :aria-label="t('components.multiExp.Bar.power')">
    </label>
    <ul class="team flex flex-wrap gap-1 pt-1">
      <li v-if="dex.activeShlagemon" class="slot is-principal" :title="t('components.multiExp.Bar.principal')">
        <ShlagemonImage :id="dex.activeShlagemon.base.id" :alt="t(dex.activeShlagemon.base.name)" :shiny="dex.activeShlagemon.isShiny" :ultra="dex.activeShlagemon.isUltra" class="h-7 w-7 object-contain" />
        <span class="text-sky-700 dark:text-sky-300"><span class="i-carbon-checkmark inline-block align-middle" aria-hidden="true" /> {{ dex.activeShlagemon.lvl }}</span>
      </li>
      <li v-for="mon in store.members" :key="mon.id" class="flex">
        <button
          type="button"
          class="slot"
          :class="{ 'is-idle': idle(mon) }"
          :data-multi-slot="mon.id"
          :disabled="store.paused"
          :aria-label="t('components.multiExp.Bar.remove', { name: t(mon.base.name) })"
          @click="team.remove(mon)"
        >
          <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-7 w-7 object-contain" />
          <span>{{ mon.lvl }}</span>
          <span v-if="!store.paused" class="cross" aria-hidden="true"><span class="i-carbon:close" /></span>
        </button>
      </li>
      <li v-for="n in freeSlots" :key="`free-${n}`" class="slot is-free" :aria-label="t('components.multiExp.Bar.free')">
        <span class="i-carbon:add text-lg" aria-hidden="true" />
      </li>
      <li v-if="store.slots < store.maxSlots" class="flex">
        <button type="button" class="slot is-locked" :disabled="store.paused" :aria-label="t('components.multiExp.Bar.locked')" @click="mode.sheet = 'settings'">
          <span class="i-carbon:locked text-base" aria-hidden="true" />
        </button>
      </li>
    </ul>

    <div v-if="store.paused" class="note note-off" role="status">
      <span class="flex-1">{{ t('components.multiExp.Bar.offHint', { name: dex.activeShlagemon ? t(dex.activeShlagemon.base.name) : '' }) }}</span>
      <UiButton size="sm" class="shrink-0" @click="store.setPaused(false)">
        {{ t('components.multiExp.Bar.resume') }}
      </UiButton>
    </div>

    <template v-else>
      <div class="flex items-center gap-1">
        <p class="min-w-0 flex-1 text-xs" role="status">
          <strong v-if="store.receivers.length">{{ store.receivers.length }} × {{ share }} %</strong>
          <strong v-else>{{ t('components.multiExp.Bar.nobody') }}</strong>
          + {{ t('components.multiExp.Bar.keeps', { keep }) }}
          <span v-if="mode.change" class="sr-only">{{ mode.change.text }}</span>
        </p>
        <UiButton v-if="mode.change" size="sm" variant="ghost" class="shrink-0" :title="mode.change.text" @click="team.undo()">
          <span class="i-carbon:undo" aria-hidden="true" />
          {{ t('components.multiExp.Bar.undo') }}
        </UiButton>
        <UiButton size="sm" variant="outline" class="shrink-0" :aria-label="t('components.multiExp.Bar.settings')" :title="t('components.multiExp.Bar.settings')" @click="mode.sheet = 'settings'">
          <span class="i-carbon:settings-adjust" aria-hidden="true" />
          {{ t('components.multiExp.Bar.auto') }}
        </UiButton>
      </div>

      <div v-if="principalChange.queued" class="note note-info">
        <span class="flex-1">{{ t('components.multiExp.Bar.queued', { name: t(principalChange.queued.base.name) }) }}</span>
        <UiButton size="sm" variant="ghost" @click="principalChange.cancelQueued()">
          {{ t('components.multiExp.Bar.cancel') }}
        </UiButton>
      </div>
      <div v-else-if="auto.offer" class="note note-info">
        <span class="flex-1">{{ t('components.multiExp.Bar.waiting', { n: auto.offer.team.length }) }}</span>
        <UiButton size="sm" class="shrink-0" @click="ask()">
          {{ t('components.multiExp.Bar.see') }}
        </UiButton>
      </div>
      <div v-else-if="coach" class="note note-info">
        <span class="flex-1">
          {{ t('components.multiExp.Bar.tooLow', { n: coach.low.length }) }}
          <template v-if="coach.mon">
            {{ t('components.multiExp.Bar.coach', { name: t(coach.mon.base.name), lvl: coach.mon.lvl, now: dex.activeShlagemon?.lvl }) }}
            <template v-if="favorite && favorite.id !== coach.mon.id">
              {{ t('components.multiExp.Bar.favorite', { name: t(favorite.base.name) }) }}
            </template>
          </template>
          <template v-else>{{ t('components.multiExp.Bar.noCoach') }}</template>
        </span>
        <UiButton v-if="coach.mon" size="sm" class="shrink-0" @click="takeCoach(coach.mon)">
          {{ t('components.multiExp.Bar.take') }}
        </UiButton>
      </div>

      <div v-if="!auto.autoReplace && auto.done.length" class="note note-warn">
        <span class="flex-1">{{ t('components.multiExp.Bar.done', { n: auto.done.length }) }}</span>
        <UiButton size="sm" class="shrink-0" @click="team.replaceFinished()">
          {{ t('components.multiExp.Bar.replace') }}
        </UiButton>
      </div>

      <div v-if="stuck && !principalChange.queued && !(coached && coach?.mon)" class="note note-warn">
        <span class="flex-1">{{ t('components.multiExp.Bar.idle', { n: stuck }) }}</span>
        <UiButton size="sm" variant="tonal" tone="danger" class="shrink-0" @click="team.removeIneligible(coached)">
          {{ t('components.multiExp.Bar.clean') }}
        </UiButton>
      </div>
    </template>
  </section>
</template>

<style scoped>
.bar {
  background: rgb(219 39 119 / 0.07);
  border: 1px solid rgb(219 39 119 / 0.3);
}
.bar.is-paused {
  background: rgb(148 163 184 / 0.1);
  border-color: rgb(148 163 184 / 0.6);
  border-style: dashed;
}
.is-paused .team {
  filter: grayscale(1);
  opacity: 0.45;
}
.power {
  display: flex;
  min-height: 2rem;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0.25rem;
  font-size: 0.8rem;
  cursor: pointer;
}
.power input {
  position: relative;
  width: 2.75rem;
  height: 1.6rem;
  flex-shrink: 0;
  appearance: none;
  border-radius: 999px;
  background: rgb(148 163 184 / 0.6);
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.power input::after {
  content: '';
  position: absolute;
  top: 0.2rem;
  left: 0.2rem;
  width: 1.2rem;
  height: 1.2rem;
  border-radius: 999px;
  background: #fff;
  transition: transform 0.15s ease;
}
.power input:checked {
  background: rgb(219 39 119);
}
.power input:checked::after {
  transform: translateX(1.15rem);
}
.power input:focus-visible {
  outline: 2px solid rgb(14 165 233);
  outline-offset: 2px;
}
:global(html.reduce-motion .power input),
:global(html.reduce-motion .power input::after) {
  transition: none;
}
.note-off {
  background: rgb(148 163 184 / 0.18);
}
.slot {
  position: relative;
  display: flex;
  width: 2.75rem;
  height: 3rem;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 0.6rem;
  border: 1px solid rgb(148 163 184 / 0.5);
  font-size: 0.7rem;
  font-weight: 800;
  line-height: 1;
}
.slot.is-principal {
  border: 2px solid rgb(2 132 199);
}
.slot.is-idle {
  border-color: rgb(217 119 6);
  background: rgb(217 119 6 / 0.12);
}
.slot.is-free {
  border: 2px dashed rgb(219 39 119 / 0.5);
  color: rgb(219 39 119);
}
.slot.is-locked {
  border-style: dashed;
  opacity: 0.55;
}
.cross {
  position: absolute;
  top: -0.2rem;
  right: -0.2rem;
  display: grid;
  width: 0.95rem;
  height: 0.95rem;
  place-items: center;
  border-radius: 999px;
  background: rgb(51 65 85);
  color: #fff;
  font-size: 0.65rem;
}
.note {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.6rem;
  padding: 0.25rem 0.25rem 0.25rem 0.5rem;
  font-size: 0.75rem;
  line-height: 1.3;
}
.note-info {
  background: rgb(2 132 199 / 0.12);
}
.note-warn {
  background: rgb(217 119 6 / 0.15);
}
</style>
