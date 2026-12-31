<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_BOTTLE_WINS, VF_CAPTURES_NEEDED, VF_MISSIONS, VF_WINS_NEEDED, vfGuards, vfWildZone } from '~/data/villageF'
import { zonesData } from '~/data/zones'

/**
 * « Village F » : le QG de la Résistance Shlag. Chaque zone tenue par les fachos
 * a sa carte : capter l'émission, gagner le terrain, puis infiltrer.
 */
const panel = useMainPanelStore()
const vf = useVillageFStore()
const quests = useQuests()
const { t } = useI18n()

/** Fenêtre trop basse pour les deux cartes : on n'en montre qu'une. */
const shown = ref<VfMissionId>(VF_MISSIONS[0].id)
type View = { name: 'hub' | 'room' | 'signal' | 'landing' } | { name: 'radio' | 'raid' | 'douane' | 'tags', mission: VfMissionId }
// Avant le QG : capter le signal des résistants, puis débarquer (une seule fois).
const view = ref<View>({
  name: !vf.found
    ? 'signal'
    : !vf.arrived
        ? 'landing'
        : 'hub',
})
const layout = useLayoutStore()
function seeMap() {
  panel.reset()
  layout.openMap()
}
const back = () => (view.value = { name: 'hub' })
useBackLayer(back, () => !['hub', 'signal', 'landing'].includes(view.value.name))

const missions = computed(() => VF_MISSIONS.map(({ id, village }) => {
  const zone = vfWildZone(id, zonesData)
  return {
    id,
    zone,
    village: t(zonesData.find(z => z.id === village)!.name),
    heard: !!vf.radio[id],
    wins: vf.wins[id] ?? 0,
    captures: vf.captures[id] ?? 0,
    ready: vf.ready(id),
    guards: vfGuards(id),
    guardsNow: vfGuards(id, vf.customs[id] ?? 0),
    stars: vf.raid[id] ?? 0,
  }
}))

/** Au-dessus du QG, « Quitter » ferme le panneau ; dans un jeu, il y ramène. */
const top = computed(() => ['hub', 'signal', 'landing'].includes(view.value.name))
const title = computed(() => {
  if (view.value.name === 'room')
    return t('components.room.View.title')
  if (view.value.name === 'signal')
    return t('components.panel.VillageF.radio')
  return t(`components.panel.VillageF.${top.value ? 'title' : view.value.name}`)
})

function exit() {
  if (top.value)
    panel.reset()
  else
    back()
}
</script>

<template>
  <LayoutTitledPanel
    :title="title"
    :exit-text="t(top ? 'components.panel.VillageF.leave' : 'components.panel.VillageF.back')"
    :exit-label="t(top ? 'components.panel.VillageF.leave' : 'components.panel.VillageF.back')"
    :show-footer="false"
    @exit="exit"
  >
    <RoomView v-if="view.name === 'room'" />
    <template v-else-if="view.name === 'signal'">
      <VillageFRadio v-if="vf.bottle >= VF_BOTTLE_WINS" mission="signal" @back="seeMap" />
      <p v-else class="m-auto max-w-sm text-center">
        {{ t('components.panel.VillageF.silence') }}
      </p>
    </template>
    <VillageFLanding v-else-if="view.name === 'landing'" @done="vf.landed = true; back()" />
    <VillageFRadio v-else-if="view.name === 'radio'" :mission="view.mission" @back="back" />
    <VillageFDouane v-else-if="view.name === 'douane'" :mission="view.mission" @back="back" />
    <VillageFTags v-else-if="view.name === 'tags'" :mission="view.mission" />
    <VillageFRaid v-else-if="view.name === 'raid'" :mission="view.mission" @back="back" />
    <div v-else class="hq">
      <!-- Sur une seule ligne : aux petites hauteurs, le hub n'a pas un pixel à perdre. -->
      <div class="flex items-center justify-between gap-2">
        <p class="m-0 text-sm text-gray-600 dark:text-gray-300">
          {{ t('components.panel.VillageF.freed', { n: vf.freedCount, total: missions.length }) }}
        </p>
        <UiButton class="shrink-0" variant="tonal" tone="neutral" size="sm" native-type="button" data-test="vf-room" @click="view = { name: 'room' }">
          <span class="i-mdi:bed" aria-hidden="true" />
          {{ t('components.room.View.open') }}
        </UiButton>
      </div>
      <div class="hq__tabs">
        <UiButton v-for="m in missions" :key="m.id" size="sm" :variant="shown === m.id ? 'tonal' : 'ghost'" native-type="button" :aria-pressed="shown === m.id" @click="shown = m.id">
          {{ t(`components.panel.VillageF.tab.${m.id}`) }}
        </UiButton>
      </div>
      <div class="hq__zones">
        <article v-for="m in missions" :key="m.id" class="zone" :class="{ 'zone--free': m.stars, 'zone--off': shown !== m.id }">
          <h3 class="m-0 flex items-baseline justify-between gap-2 text-sm">
            <span class="truncate">{{ m.village }}</span>
            <span v-if="m.stars" class="shrink-0 text-sm text-amber-600 dark:text-amber-400" :aria-label="t('components.panel.VillageF.stars', { n: m.stars })">
              {{ '★'.repeat(m.stars) }}{{ '☆'.repeat(3 - m.stars) }}
            </span>
            <span v-else class="shrink-0 text-xs text-rose-700 font-bold dark:text-rose-300">{{ t('components.panel.VillageF.held') }}</span>
          </h3>
          <div class="step">
            <span :class="m.heard ? 'i-carbon:checkmark-filled text-green-600' : 'i-mdi:radio'" aria-hidden="true" />
            <span class="step__label">{{ t('components.panel.VillageF.stepRadio') }}</span>
            <UiButton size="sm" :variant="m.heard ? 'ghost' : 'plain'" native-type="button" :data-test="`vf-radio-${m.id}`" @click="view = { name: 'radio', mission: m.id }">
              {{ t(m.heard ? 'components.panel.VillageF.again' : 'components.panel.VillageF.listen') }}
            </UiButton>
          </div>
          <div v-if="!m.stars" class="step">
            <span :class="m.wins >= VF_WINS_NEEDED && m.captures >= VF_CAPTURES_NEEDED ? 'i-carbon:checkmark-filled text-green-600' : 'i-mdi:sword-cross'" aria-hidden="true" />
            <span class="step__label">
              <span class="block">{{ t('components.panel.VillageF.wins', { n: m.wins, max: VF_WINS_NEEDED }) }}</span>
              <span class="block">{{ t('components.panel.VillageF.caps', { n: m.captures, max: VF_CAPTURES_NEEDED }) }}</span>
            </span>
            <UiButton size="sm" variant="tonal" native-type="button" :disabled="!m.heard" @click="quests.go({ kind: 'zone', zone: m.zone })">
              {{ t('components.panel.VillageF.go') }}
            </UiButton>
          </div>
          <div v-if="!m.stars" class="step step--prep">
            <span class="i-mdi:card-account-details-outline" aria-hidden="true" />
            <span class="step__label">
              <span class="block truncate">{{ t('components.panel.VillageF.prepare') }}</span>
              <span class="block" :class="m.guardsNow < m.guards ? 'text-green-700 dark:text-green-400' : m.guardsNow > m.guards ? 'text-rose-700 dark:text-rose-300' : 'opacity-70'">
                {{ m.guardsNow === m.guards ? t('components.panel.VillageF.guards', { n: m.guards }) : t('components.panel.VillageF.guardsChange', { before: m.guards, after: m.guardsNow }) }}
              </span>
            </span>
            <UiButton size="sm" variant="tonal" native-type="button" :disabled="!m.heard" :data-test="`vf-douane-${m.id}`" @click="view = { name: 'douane', mission: m.id }">
              {{ t('components.panel.VillageF.douane') }}
            </UiButton>
            <UiButton size="sm" variant="tonal" native-type="button" :disabled="!m.heard" :data-test="`vf-tags-${m.id}`" @click="view = { name: 'tags', mission: m.id }">
              {{ t('components.panel.VillageF.tags') }}
            </UiButton>
          </div>
          <div class="step">
            <span :class="m.stars ? 'i-carbon:checkmark-filled text-green-600' : 'i-mdi:run-fast'" aria-hidden="true" />
            <span class="step__label">{{ t(m.stars ? 'components.panel.VillageF.stepFreed' : 'components.panel.VillageF.stepRaid') }}</span>
            <UiButton size="sm" :variant="m.stars ? 'ghost' : m.ready ? 'plain' : 'tonal'" :tone="m.ready && !m.stars ? 'boss' : 'brand'" native-type="button" :disabled="!m.ready && !m.stars" :data-test="`vf-raid-${m.id}`" @click="view = { name: 'raid', mission: m.id }">
              {{ t(m.stars ? 'components.panel.VillageF.again' : 'components.panel.VillageF.infiltrate') }}
            </UiButton>
          </div>
        </article>
      </div>
    </div>
  </LayoutTitledPanel>
</template>

<style scoped>
.hq {
  container-type: size;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-height: 0;
  flex: 1;
  justify-content: safe center;
  padding: 0 0.25rem;
  width: 100%;
  max-width: 56rem;
  margin: 0 auto;
}
.hq__zones {
  display: grid;
  gap: 0.5rem;
}
@container (min-width: 36rem) {
  .hq__zones {
    grid-template-columns: 1fr 1fr;
  }
}
.hq__tabs {
  display: none;
  justify-content: center;
  gap: 0.5rem;
}
@container (max-width: 35.99rem) and (max-height: 31rem) {
  .hq__tabs {
    display: flex;
  }
  .zone.zone--off {
    display: none;
  }
}
.zone {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  padding: 0.375rem 0.625rem;
  border: 2px solid rgb(225 29 72 / 0.45);
  border-radius: 0.75rem;
}
.zone--free {
  border-color: rgb(22 163 74 / 0.55);
}
.step {
  display: grid;
  grid-template-columns: 1.25rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.5rem;
  font-size: 0.8125rem;
}
.step--prep {
  grid-template-columns: 1.25rem minmax(0, 1fr) auto auto;
  gap: 0.375rem;
}
.step__label {
  min-width: 0;
  line-height: 1.2;
}
</style>
