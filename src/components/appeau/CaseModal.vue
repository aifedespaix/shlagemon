<script setup lang="ts">
import { APPEAU_CHARGES, appeaux, SPACE_APPEAU, SPACE_APPEAU_CHARGES, WINS_PER_CHARGE } from '~/data/appeaux'

/** L'étui à appeaux : choisir lequel sonne, régler l'Appeau de l'espace, ou tout ranger. */
const modal = useAppeauModalStore()
const appeau = useAppeauStore()
const dex = useShlagedexStore()
const panel = useMainPanelStore()
const zone = useZoneStore()
const { t } = useI18n()

const rows = computed(() => appeaux.map((a, index) => ({
  ...a,
  index,
  owned: index < appeau.tier,
  // Gagné mais muet : sa tranche n'est pas encore ouverte.
  locked: index < appeau.tier && !appeau.canUse(index),
  empty: index < appeau.tier && !appeau.charges[index],
  left: appeau.charges[index],
  active: appeau.active === index,
})))
const grandActive = computed(() => appeau.active === SPACE_APPEAU)
const mine = computed(() => dex.activeShlagemon?.lvl ?? 1)

function level(value: number) {
  appeau.setGrandLevel(value)
  appeau.use(SPACE_APPEAU)
}

/** Vers la Palombière, pour les quêtes des appeaux qui manquent. */
function goQuest() {
  modal.close()
  if (zone.currentId === 'village-boule')
    panel.showPalombiere()
  else
    useQuests().go({ kind: 'poi', poi: 'palombiere' })
}
</script>

<template>
  <UiModal v-model="modal.isVisible" :title="t('components.appeau.CaseModal.title')" size="sm">
    <div class="flex flex-col gap-2">
      <p class="m-0 text-xs op-70">
        {{ t('components.appeau.CaseModal.help', { wins: WINS_PER_CHARGE }) }}
      </p>

      <div
        v-if="appeau.hasGrand"
        class="flex flex-col gap-2 border-2 rounded-lg p-2.5"
        :class="grandActive ? 'border-amber-500' : 'border-gray-500/30'"
      >
        <div class="flex items-center gap-2">
          <AppeauIcon :index="SPACE_APPEAU" class="h-12 w-12" />
          <b class="min-w-0 flex-1 text-sm">{{ t('components.appeau.CaseModal.grand') }}<span class="block text-xs font-normal op-70">{{ t('components.appeau.CaseModal.charges', { n: appeau.charges[SPACE_APPEAU], max: SPACE_APPEAU_CHARGES }) }}</span></b>
          <output class="text-3xl font-800 tabular-nums">{{ Math.min(appeau.grandLevel, appeau.levelCap) }}</output>
        </div>
        <input
          type="range"
          min="1"
          :max="appeau.levelCap"
          :value="Math.min(appeau.grandLevel, appeau.levelCap)"
          class="h-8 w-full accent-amber-500"
          :aria-label="t('components.appeau.CaseModal.dial')"
          @input="level(Number(($event.target as HTMLInputElement).value))"
        >
        <div class="grid grid-cols-4 gap-1.5">
          <UiButton v-for="d in [-10, -1, 1, 10]" :key="d" variant="tonal" tone="neutral" size="sm" native-type="button" @click="level(appeau.grandLevel + d)">
            {{ d > 0 ? `+${d}` : d }}
          </UiButton>
        </div>
        <UiButton variant="tonal" tone="neutral" size="sm" native-type="button" block @click="level(mine)">
          {{ t('components.appeau.CaseModal.mine', { n: mine }) }}
        </UiButton>
      </div>

      <ul class="m-0 flex flex-col list-none gap-1.5 p-0">
        <li v-for="row in rows" :key="row.id">
          <button
            type="button"
            class="min-h-14 w-full flex items-center gap-2 border-2 rounded-lg bg-transparent px-2 py-1 text-left"
            :class="[row.active ? '' : 'border-gray-500/30', row.owned && !row.locked ? 'cursor-pointer' : 'op-55']"
            :style="row.active ? { borderColor: row.color } : undefined"
            :aria-pressed="row.owned ? row.active : undefined"
            :disabled="row.locked"
            @click="row.owned ? appeau.use(row.index) : goQuest()"
          >
            <AppeauIcon :index="row.index" class="h-10 w-10" />
            <span class="min-w-0 flex flex-1 flex-col leading-tight">
              <b class="text-sm">{{ t(`data.appeaux.${row.id}.name`) }}</b>
              <span class="text-xs op-70">{{ t('components.appeau.CaseModal.levels', { min: row.min, max: row.max }) }}<template v-if="row.owned"> · {{ t('components.appeau.CaseModal.charges', { n: row.left, max: APPEAU_CHARGES }) }}</template></span>
            </span>
            <span v-if="row.active" class="rounded px-2 py-0.5 text-xs text-white font-bold" :style="{ background: row.color }">{{ t('components.appeau.CaseModal.active') }}</span>
            <span v-else class="text-xs font-semibold">{{ row.empty ? t('components.appeau.CaseModal.empty') : row.locked ? t('components.appeau.CaseModal.locked') : row.owned ? t('components.appeau.CaseModal.use') : t('components.appeau.CaseModal.quest') }}</span>
          </button>
        </li>
      </ul>
    </div>
    <template #footer>
      <UiButton variant="outline" tone="neutral" native-type="button" block :disabled="appeau.active === null" @click="appeau.use(null)">
        {{ t('components.appeau.CaseModal.putAway') }}
      </UiButton>
    </template>
  </UiModal>
</template>
