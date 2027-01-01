<script setup lang="ts">
import type { SavageZoneId } from '~/type'
import { getArenaByZoneId } from '~/data/arenas'
import { getMiniGame } from '~/data/minigames'
import { OCCUPATION_POSTERS } from '~/data/villageOccupation'
import { miniGameEgg } from '~/utils/villagePlaces'

const zone = useZoneStore()
const panel = useMainPanelStore()
const mini = useMiniGameStore()
const progress = useZoneProgressStore()
const trainerBattle = useTrainerBattleStore()
const arena = useArenaStore()
const dialog = useDialogStore()
const player = usePlayerStore()
const { t } = useI18n()
const { occupation } = useVillageOccupation()

const hasKing = computed(() =>
  zone.current.type === 'sauvage'
    ? zone.current.hasKing !== false
    : !!zone.current.pois.king,
)
const arenaPoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.arena
    : undefined,
)
const hasArena = computed(() => !!arenaPoi.value)
const shopPoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.shop
    : undefined,
)
const miniGamePoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.minigame
    : undefined,
)
const miniGameDef = computed(() =>
  miniGamePoi.value?.miniGame
    ? getMiniGame(miniGamePoi.value.miniGame)
    : undefined,
)
const miniGameEggInfo = computed(() => miniGameEgg(miniGamePoi.value?.miniGame))
const eggMonsModal = useEggMonsModalStore()
const dojoPoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.dojo
    : undefined,
)
const hasDojo = computed(() => !!dojoPoi.value)
const hasFactory = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.factory,
)
const hasCasino = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.casino,
)
const hasRestHome = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.restHome,
)
const hasCouch = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.couch,
)
const hasPalombiere = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.palombiere,
)
const hasNightclub = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.nightclub,
)
const hasWorkbench = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.workbench,
)
const hasEmmosuce = computed(() =>
  zone.current.type === 'village' && !!zone.current.pois.emmosuce,
)

const breedingPoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.breeding
    : undefined,
)
const hasBreeding = computed(() => !!breedingPoi.value)

const poulaillerPoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.poulailler
    : undefined,
)
const hasPoulailler = computed(() => !!poulaillerPoi.value)
const laboratoryPoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.laboratory
    : undefined,
)
const hasLaboratory = computed(() => !!laboratoryPoi.value)
const bar = useBarStore()
const barPoi = computed(() =>
  zone.current.type === 'village'
    ? zone.current.pois.bar
    : undefined,
)
/** Chats and mails not read yet on the cybercafé computer. */
const barNews = computed(() => barPoi.value ? bar.unreadCount : 0)
const arenaCompleted = computed(() => progress.isArenaCompleted(zone.current.id))
const currentArenaData = computed(() =>
  zone.current.type === 'village'
    ? getArenaByZoneId(zone.current.id)
    : undefined,
)
const canOpenArena = computed(() => {
  if (!currentArenaData.value)
    return false
  const required = currentArenaData.value.requiredBadgeId
  return !required || player.hasBadge(required)
})
const currentKing = computed(() =>
  hasKing.value
    ? zone.getKing(zone.current.id as SavageZoneId)
    : undefined,
)
const kingLabel = computed(() =>
  currentKing.value?.character.gender === 'female'
    ? 'reine'
    : 'roi',
)

function openPalombiere() {
  if (arena.inBattle)
    return
  panel.showPalombiere()
}

function openMinigame() {
  if (arena.inBattle)
    return
  if (miniGamePoi.value?.miniGame)
    mini.select(miniGamePoi.value.miniGame)
  panel.showMiniGame()
}

function openArena() {
  if (arena.inBattle || !currentArenaData.value)
    return
  if (currentArenaData.value.requiredBadgeId && !player.hasBadge(currentArenaData.value.requiredBadgeId))
    return
  arena.open(currentArenaData.value, zone.current.id)
  dialog.resetArenaDialogs()
  panel.showArena()
}

function fightKing() {
  if (arena.inBattle)
    return
  const trainer = currentKing.value
  if (!trainer)
    return
  trainerBattle.setQueue([trainer])
  panel.showTrainerBattle()
}

function openPoulailler() {
  if (arena.inBattle)
    return
  panel.showPoulailler()
}

function openDojo() {
  if (arena.inBattle)
    return
  panel.showDojo()
}

function openFactory() {
  if (arena.inBattle)
    return
  panel.showFactory()
}

function openCasino() {
  if (arena.inBattle)
    return
  panel.showCasino()
}

function openRestHome() {
  if (arena.inBattle)
    return
  panel.showRestHome()
}

function openCouch() {
  if (arena.inBattle)
    return
  panel.showCouch()
}

function openNightclub() {
  if (arena.inBattle)
    return
  panel.showNightclub()
}

function openWorkbench() {
  if (arena.inBattle)
    return
  panel.showWorkbench()
}

function openEmmosuce() {
  if (arena.inBattle)
    return
  panel.showEmmosuce()
}

function openBreeding() {
  if (arena.inBattle)
    return
  panel.showBreeding()
}

function openBar() {
  if (arena.inBattle)
    return
  panel.showBar()
}

function openLaboratory() {
  if (arena.inBattle)
    return
  panel.showLaboratory()
}
</script>

<template>
  <div class="w-full flex flex-col gap-2 p-1" md="gap-3 p-2">
    <VillageProgress />
    <VillagePlaceCard
      v-if="hasKing && !progress.isKingDefeated(zone.current.id) && progress.canFightKing(zone.current.id)"
      hero
      tone="amber"
      icon="i-game-icons:crown"
      :label="t('components.village.ZoneActions.fightKing', { label: kingLabel })"
      :hint="t('components.village.ZoneActions.fightKingHint')"
      :disabled="arena.inBattle"
      @click="fightKing"
    />
    <VillagePlaceCard
      v-else-if="hasKing && progress.isKingDefeated(zone.current.id)"
      tone="amber"
      icon="i-game-icons:crown"
      :label="t('components.village.ZoneActions.rematch', { label: kingLabel })"
      :hint="t('components.village.ZoneActions.rematchHint')"
      :disabled="arena.inBattle"
      @click="fightKing"
    />
    <div class="grid gap-2" md="grid-cols-2 gap-3">
      <VillagePlaceCard
        v-if="shopPoi"
        tone="green"
        icon="i-carbon:shopping-bag"
        :label="t('components.village.ZoneActions.shop')"
        :hint="t('components.village.ZoneActions.shopHint')"
        :disabled="arena.inBattle"
        @click="panel.showShop()"
      />
      <VillagePlaceCard
        v-if="hasArena && canOpenArena"
        tone="red"
        icon="i-mdi:sword-cross"
        :label="arenaCompleted ? t('components.village.ZoneActions.challenge') : t('components.village.ZoneActions.arena')"
        :hint="occupation?.arena ? t('components.village.ZoneActions.arenaOccupiedHint', { name: occupation.chief.name }) : arenaCompleted ? t('components.village.ZoneActions.challengeHint', { n: Math.min(3, progress.getChallengeCleared(zone.current.id)) }) : t('components.village.ZoneActions.arenaHint')"
        :disabled="arena.inBattle"
        @click="openArena"
      />
      <VillagePlaceCard
        v-if="miniGamePoi"
        tone="violet"
        icon="i-carbon:game-console"
        :label="miniGameDef ? t(miniGameDef.name) : t('components.village.ZoneActions.minigame')"
        :hint="miniGameEggInfo ? t('components.village.ZoneActions.minigameEggHint', { egg: t(miniGameEggInfo.item.name) }) : t('components.village.ZoneActions.minigameHint')"
        :disabled="arena.inBattle"
        @click="openMinigame"
      >
        <template v-if="miniGameEggInfo" #aside>
          <button
            v-tooltip="t(miniGameEggInfo.item.name)"
            type="button"
            class="egg-btn"
            :aria-label="t('components.village.ZoneActions.eggSpecies', { egg: t(miniGameEggInfo.item.name) })"
            @click="eggMonsModal.open(miniGameEggInfo.itemId, miniGameEggInfo.item)"
          >
            <PoulaillerEggArt :type="miniGameEggInfo.type" idle class="h-9" />
          </button>
        </template>
      </VillagePlaceCard>
      <VillagePlaceCard
        v-if="hasDojo"
        tone="sky"
        icon="i-mdi:school"
        :label="t('components.village.ZoneActions.dojo')"
        :hint="t('components.village.ZoneActions.dojoHint')"
        :disabled="arena.inBattle"
        @click="openDojo"
      />
      <VillagePlaceCard
        v-if="hasFactory"
        tone="sky"
        icon="i-mdi:factory"
        :label="t('components.village.ZoneActions.factory')"
        :hint="t('components.village.ZoneActions.factoryHint')"
        :disabled="arena.inBattle"
        @click="openFactory"
      />
      <VillagePlaceCard
        v-if="hasCasino"
        tone="amber"
        icon="i-mdi:slot-machine"
        :label="t('components.village.ZoneActions.casino')"
        :hint="t('components.village.ZoneActions.casinoHint')"
        :disabled="arena.inBattle"
        @click="openCasino"
      />
      <VillagePlaceCard
        v-if="hasRestHome"
        tone="sky"
        icon="i-mdi:bed"
        :label="t('components.village.ZoneActions.restHome')"
        :hint="t('components.village.ZoneActions.restHomeHint')"
        :disabled="arena.inBattle"
        @click="openRestHome"
      />
      <VillagePlaceCard
        v-if="hasCouch"
        tone="violet"
        icon="i-mdi:sofa"
        :label="t('components.village.ZoneActions.couch')"
        :hint="t('components.village.ZoneActions.couchHint')"
        :disabled="arena.inBattle"
        @click="openCouch"
      />
      <VillagePlaceCard
        v-if="hasPalombiere"
        tone="green"
        icon="i-game-icons:whistle"
        :label="t('components.village.ZoneActions.palombiere')"
        :hint="t('components.village.ZoneActions.palombiereHint')"
        :disabled="arena.inBattle"
        @click="openPalombiere"
      />
      <VillagePlaceCard
        v-if="hasNightclub"
        tone="pink"
        icon="i-mdi:music"
        :label="t('components.village.ZoneActions.nightclub')"
        :hint="t('components.village.ZoneActions.nightclubHint')"
        :disabled="arena.inBattle"
        @click="openNightclub"
      />
      <VillagePlaceCard
        v-if="hasWorkbench"
        tone="green"
        icon="i-game-icons:anvil"
        :label="t('components.village.ZoneActions.workbench')"
        :hint="t('components.village.ZoneActions.workbenchHint')"
        :disabled="arena.inBattle"
        @click="openWorkbench"
      />
      <VillagePlaceCard
        v-if="hasEmmosuce"
        tone="amber"
        icon="i-mdi:recycle"
        :label="t('components.village.ZoneActions.emmosuce')"
        :hint="t('components.village.ZoneActions.emmosuceHint')"
        :disabled="arena.inBattle"
        @click="openEmmosuce"
      />
      <VillagePlaceCard
        v-if="hasPoulailler"
        tone="amber"
        icon="i-game-icons:bird-house"
        :label="t('components.village.ZoneActions.henhouse')"
        :hint="t('components.village.ZoneActions.henhouseHint')"
        :disabled="arena.inBattle"
        @click="openPoulailler"
      />
      <VillagePlaceCard
        v-if="hasBreeding"
        tone="pink"
        icon="i-mdi:heart-plus"
        :label="t('components.village.ZoneActions.breeding')"
        :hint="t('components.village.ZoneActions.breedingHint')"
        :disabled="arena.inBattle"
        @click="openBreeding"
      />
      <VillagePlaceCard
        v-if="barPoi"
        tone="amber"
        icon="i-mdi:desktop-classic"
        :label="t('components.village.ZoneActions.bar')"
        :hint="t('components.village.ZoneActions.barHint')"
        :badge="barNews ? t('components.village.ZoneActions.barNews', { n: barNews }, barNews) : undefined"
        :disabled="arena.inBattle"
        @click="openBar"
      />
      <VillagePlaceCard
        v-if="hasLaboratory"
        tone="violet"
        icon="i-mdi:flask"
        :label="t('components.village.ZoneActions.laboratory')"
        :hint="t('components.village.ZoneActions.laboratoryHint')"
        :disabled="arena.inBattle"
        @click="openLaboratory"
      />
    </div>
    <!-- Un mur d'affiches, collé sous les lieux du village occupé. -->
    <div v-if="occupation" class="grid grid-cols-3 gap-2 px-1 py-2" aria-hidden="true">
      <VillagePoster v-for="poster in OCCUPATION_POSTERS.slice(1)" :key="poster" :poster="poster" :town="t(`components.panel.VillageF.tab.${occupation.mission}`)" />
    </div>
    <EggMonsModal />
  </div>
</template>

<style scoped>
.egg-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.75rem;
  cursor: pointer;
  transition:
    background-color 0.15s,
    transform 0.15s;
}
.egg-btn:hover {
  background: rgb(128 128 150 / 0.15);
  transform: translateY(-1px);
}
.egg-btn:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
</style>
