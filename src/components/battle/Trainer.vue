<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import type { DialogNode } from '~/type/dialog'
import type { LootTierId } from '~/type/lootbox'
import type { ChampionProfile } from '~/utils/trainerRoster'
import { tierceTicket } from '~/data/items/wearables/tierceTicket'
import { toast } from '~/modules/toast'
import { useKingPotionStore } from '~/stores/kingPotion'
import { useWildLevelStore } from '~/stores/wildLevel'
import { KING_REMATCH_MAX } from '~/stores/zoneProgress'
import { AMBUSH_FIRST_BOX_TIER, ambushShlagpur, createAmbushRoster } from '~/utils/ambush'
import { shlagpurForTrainer } from '~/utils/anomalyReward'
import { BATTLE_PAUSE, battlePause, canPace } from '~/utils/battleIntro'
import { duoMinPartnerLevel, isDuoRequired } from '~/utils/duo'
import { isFachHour } from '~/utils/fachHour'
import { formatCompact } from '~/utils/formatCompact'
import { tierceFactor } from '~/utils/oddItems'
import { cloneForBattle, createTrainerRoster, mirrorChampion } from '~/utils/trainerRoster'
import DialogBox from '../dialog/Box.vue'

const dex = useShlagedexStore()
const audio = useAudioStore()
const multiExp = useMultiExpStore()
const trainerStore = useTrainerBattleStore()
const battleStats = useBattleStatsStore()
const zone = useZoneStore()
const progress = useZoneProgressStore()
const panel = useMainPanelStore()
const featureLock = useFeatureLockStore()
const game = useGameStore()
const layout = useLayoutStore()
const wildLevel = useWildLevelStore()
const anomaly = useAnomalyStore()
const ambush = useAmbushStore()
const resistance = useResistanceStore()
const kingPotion = useKingPotionStore()
const lootBox = useLootBoxStore()
const lootBoxModal = useLootBoxModalStore()
const duo = useDuoPartnerStore()
const battleCooldown = useBattleItemCooldownStore()
const { t, te } = useI18n()
const { fmt } = useNumberFormat()

const trainer = computed(() => trainerStore.current)
const isZoneKing = computed(() => trainer.value?.id.startsWith('king-'))
/** Attaque surprise d'un roi contaminé (anomalie) : dialogues propres, pas de récompense de roi. */
const isAmbush = computed(() => Boolean(trainer.value?.ambush))
/** Schlags purs gagnés par cette attaque (annoncés dans le dialogue de fin). */
const ambushPur = ref(0)
/** Schlags purs offerts par un dresseur ordinaire ou un roi battu en anomalie. */
const trainerPur = ref(0)
const kingLabel = computed(() =>
  trainer.value?.character.gender === 'female'
    ? t('components.battle.Trainer.queen')
    : t('components.battle.Trainer.king'),
)

/** Annonce en travers de la scène avant le premier coup. */
/** Déjà annoncé : une relève en duo ne rejoue pas le « VS » en plein combat. */
const announced = ref(false)
const versusTitle = computed(() => announced.value
  ? ''
  : isAmbush.value
    ? t('components.battle.Trainer.versusAmbush')
    : isZoneKing.value
      ? t('components.battle.Trainer.versusKing', { label: kingLabel.value })
      : t('components.battle.Trainer.versusTrainer'))

/**
 * Revanche contre un roi déjà vaincu : on se bat pour l'XP et les quêtes, sans
 * butin. Relevé à l'arrivée du dresseur, avant que la victoire ne s'enregistre.
 */
const rematch = ref(false)
/** Rang de cette revanche, et s'il reste du butin à ce rang (une fois chacun). */
const rematchRank = ref(0)
const rematchPays = ref(false)
const stage = ref<'before' | 'battle' | 'after'>('before')
// « Y aller » d'une quête confirme en plein combat, et attend la fin de l'écran de victoire.
const questUi = useQuestDetailStore()
watchEffect(() => {
  questUi.trainerStage = stage.value
})
const result = ref<'none' | 'win' | 'lose'>('none')
const enemyIndex = ref(0)
const enemy = ref(null as DexShlagemon | null)
/** Boîtes gagnées en battant ce roi (vide si déjà données lors d'une victoire précédente). */
const wonBoxes = ref<{ id: string, tier: LootTierId }[]>([])

/** « 2× boîte rare, 1× boîte épique » : ce que le roi laisse derrière lui. */
const wonBoxesText = computed(() => {
  const counts = new Map<LootTierId, number>()
  wonBoxes.value.forEach(b => counts.set(b.tier, (counts.get(b.tier) ?? 0) + 1))
  return [...counts].map(([tier, n]) => `${n}× ${t(`components.lootbox.tier.${tier}`).toLowerCase()}`).join(', ')
})

const beforeDialogTree = computed<DialogNode[]>(() => {
  if (!trainer.value)
    return []
  return [
    {
      id: 'start',
      text: t(trainer.value.dialogBefore),
      responses: isAmbush.value
        ? [
            {
              label: t('components.battle.Trainer.ambushFight'),
              type: 'primary',
              action: startFight,
            },
            {
              label: t('components.battle.Trainer.ambushFlee'),
              type: 'danger',
              action: fleeAmbush,
            },
          ]
        : isZoneKing.value
          ? [
              {
                label: t('components.battle.Trainer.quit'),
                type: 'danger',
                action: quitChallenge,
              },
              {
                label: t('components.battle.Trainer.startBattle'),
                type: 'primary',
                action: startFight,
              },
            ]
          : [
              {
                label: t('components.battle.Trainer.startBattle'),
                type: 'primary',
                action: startFight,
              },
              {
                label: t('components.battle.Trainer.quit'),
                type: 'danger',
                action: quitChallenge,
              },
            ],
    },
  ]
})

/**
 * Mot d'au revoir du joueur : réplique propre au dresseur (victoire ou défaite),
 * sinon formule générique. C'est l'unique issue du dialogue de fin.
 */
function byeLabel(outcome: 'win' | 'lose'): string {
  const key = `data.trainerLines.${trainer.value?.character.id}.bye.${outcome}.1`
  return te(key)
    ? t(key)
    : t(`components.battle.Trainer.bye.${outcome}`)
}

const afterDialogTree = computed<DialogNode[]>(() => {
  if (!trainer.value)
    return []
  if (result.value === 'win') {
    return [
      {
        id: 'start',
        text: t(trainer.value.dialogAfter),
        responses: [
          {
            label: t('components.battle.Trainer.continue'),
            nextId: 'reward',
            type: 'primary',
          },
        ],
      },
      {
        id: 'reward',
        text: isAmbush.value
          ? t('components.battle.Trainer.ambushReward', { n: ambushPur.value })
          : rematch.value && !rematchPays.value
            ? t('components.battle.Trainer.rematchReward')
            : t('components.battle.Trainer.reward', {
              amount: fmt(trainer.value.reward),
            }) + (trainerPur.value > 0
              ? ` ${t('components.battle.Trainer.trainerPur', {
                n: formatCompact(trainerPur.value),
              })}`
              : ''),
        responses: wonBoxes.value.length
          ? [
              {
                label: t('components.battle.Trainer.continue'),
                nextId: 'loot',
                type: 'primary',
              },
            ]
          : [
              {
                label: byeLabel('win'),
                type: 'valid',
                action: finish,
              },
            ],
      },
      ...(wonBoxes.value.length
        ? [
            {
              id: 'loot',
              text: t('components.battle.Trainer.lootWon', { boxes: wonBoxesText.value }, wonBoxes.value.length),
              responses: [
                {
                  label: t('components.battle.Trainer.lootOpen', wonBoxes.value.length),
                  type: 'primary' as const,
                  action: () => finish(true),
                },
                {
                  label: byeLabel('win'),
                  type: 'valid' as const,
                  action: () => finish(),
                },
              ],
            },
          ]
        : []),
    ]
  }
  else {
    const defeatText = trainer.value.dialogDefeat
      ? t(trainer.value.dialogDefeat)
      : t('components.battle.Trainer.defeat')
    return [
      {
        id: 'start',
        text: defeatText,
        responses: [
          {
            label: byeLabel('lose'),
            type: 'valid',
            action: cancelFight,
          },
        ],
      },
    ]
  }
})

/**
 * Whole opposing team, rolled once per challenge so the scouting report shows
 * exactly what will be fought. Retries replay the same team.
 */
const baseRoster = ref<DexShlagemon[]>([])
/** Tirages des potions du roi en revanche, un couple par Shlagémon. */
let kitRolls: number[][] = []
/** Niveau et rareté copiés en revanche, figés dès que le combat commence. */
const champion = ref<ChampionProfile | null>(null)

/** L'équipe telle qu'elle se battrait face à ce champion (copiée sur lui en revanche). */
function teamFor(mon: ChampionProfile): DexShlagemon[] {
  return rematch.value
    ? baseRoster.value.map((foe, i) => mirrorChampion(foe, mon, kitRolls[i] ?? []))
    : baseRoster.value
}

const roster = computed(() => champion.value
  ? teamFor(champion.value)
  : baseRoster.value)

function rollRoster() {
  const t = trainer.value
  rematch.value = Boolean(isZoneKing.value) && progress.isKingDefeated(zone.current.id)
  const won = progress.getRematches(zone.current.id)
  rematchRank.value = rematch.value
    ? Math.min(KING_REMATCH_MAX, won + 1)
    : 0
  rematchPays.value = rematch.value && won < KING_REMATCH_MAX
  baseRoster.value = t?.ambush
    ? createAmbushRoster(t, dex.highestLevel)
    : t
      ? createTrainerRoster(t, {
          zoneMaxLevel: zone.current.type === 'sauvage'
            ? zone.current.maxLevel
            : 1,
          highestWildLevel: wildLevel.highestWildLevel,
          isKing: Boolean(isZoneKing.value),
          playerLevel: dex.highestLevel,
          anomalyActive: anomaly.active,
          rematch: rematchRank.value,
        })
      : []
  kitRolls = baseRoster.value.map(() => [
    Math.random(),
    Math.random(),
  ])
}

function createEnemy(): DexShlagemon | null {
  if (!dex.activeShlagemon)
    return null
  const scouted = roster.value[enemyIndex.value]
  return scouted
    ? cloneForBattle(scouted)
    : null
}

/** Soin de niveau déjà rendu sur ce combat de dresseur (plafonné, voir utils/levelUpHeal). */
const levelHealBudget = { usedPercent: 0 }

/**
 * Les dresseurs ont aussi des objets, avec modération : les rois en ont
 * toujours un, les autres parfois, et jamais avant le niveau 20.
 */
const FOE_ITEM_FROM = 20
const FOE_ITEM_CHANCE = 0.3
const FOE_ITEMS = ['grenade', 'lid', 'kebab'] as const
const foeItem = ref<typeof FOE_ITEMS[number] | null>(null)
function rollFoeItem() {
  const armed = Math.max(0, ...roster.value.map(m => m.lvl)) >= FOE_ITEM_FROM
    && (isZoneKing.value || isAmbush.value || Math.random() < FOE_ITEM_CHANCE)
  foeItem.value = armed
    ? FOE_ITEMS[Math.floor(Math.random() * FOE_ITEMS.length)]
    : null
}

/** XP du Shlagémon vaincu : actif + Multi-XP, soin partiel au niveau gagné. */
async function rewardXp(defeated: DexShlagemon) {
  const active = dex.activeShlagemon
  if (!active)
    return
  const xp = dex.xpGainForLevel(defeated.lvl) * useThrowStore().xpFactor(defeated.id)
  const healed = await dex.gainXpPartialHeal(active, multiExp.keptXp(xp), levelHealBudget, defeated.lvl)
  if (healed > 0)
    toast.info(t('components.battle.Trainer.levelHeal', { n: healed }), { category: 'combat', level: 0 })
  await multiExp.distribute(xp, defeated.lvl, roster.value.length)
}

function startFight() {
  if (!trainer.value || !dex.activeShlagemon)
    return
  if (!duo.ready) {
    toast.warn(t('components.battle.Trainer.duoMissing', { lvl: duo.minLevel }))
    return
  }
  enemyIndex.value = 0
  announced.value = false
  levelHealBudget.usedPercent = 0
  duo.begin()
  // A king fight always starts at full health: entering the zone only healed
  // the Shlagémon active at that time, not one picked in the scouting report.
  if (isZoneKing.value || isAmbush.value || dex.activeShlagemon.hpCurrent <= 0)
    dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
  kingPotion.reset()
  useThrowStore().clearEffects()
  rollFoeItem()
  result.value = 'none'
  stage.value = 'battle'
  enemy.value = createEnemy()
}

watch(trainer, (t) => {
  if (t) {
    stage.value = 'before'
    enemyIndex.value = 0
    result.value = 'none'
    wonBoxes.value = []
    ambushPur.value = 0
    trainerPur.value = 0
    kingPotion.reset()
  }
})
watch(trainer, rollRoster, { immediate: true })
// Le champion peut changer (ou monter) tant que le combat n'a pas commencé, pas après : le relais d'un duo ne doit pas changer l'équipe en face.
watch(
  [
    () => dex.activeShlagemon?.lvl,
    () => dex.activeShlagemon?.rarity,
    trainer,
  ],
  () => {
    const active = dex.activeShlagemon
    if (stage.value === 'before') {
      champion.value = active
        ? { lvl: active.lvl, rarity: active.rarity }
        : null
    }
  },
  { immediate: true },
)

/** Duo imposé : rois des zones 60 et plus. Recalculé avec l'équipe du roi. */
function configureDuo() {
  const zoneMax = zone.current.type === 'sauvage'
    ? zone.current.maxLevel
    : 0
  duo.configure(
    isDuoRequired(zoneMax, Boolean(isZoneKing.value)),
    // Niveaux normaux du roi : une revanche copiée sur un champion très fort ne doit pas fermer la porte au partenaire.
    duoMinPartnerLevel(baseRoster.value.map(m => m.lvl)),
  )
}
watch(baseRoster, configureDuo, { immediate: true })
// Le champion change dans le rapport d'espionnage : le partenaire doit rester un autre Shlagémon.
watch(() => dex.activeShlagemon?.id, () => {
  if (stage.value === 'before')
    duo.ensurePartner()
})

function nextBattle() {
  enemyIndex.value += 1
  if (enemyIndex.value < roster.value.length) {
    enemy.value = createEnemy()
    return false
  }
  return true
}

/** Un seul verdict à la fois : la scène reste à l'écran pendant qu'on le règle. */
let settling = false
async function onEnd(type: 'capture' | 'win' | 'lose' | 'draw') {
  if (settling)
    return
  settling = true
  try {
    await settle(type)
  }
  finally {
    settling = false
  }
}

/** Avant le dialogue de fin, le temps de voir qui est tombé. */
async function showLastFall() {
  if (canPace())
    await battlePause(BATTLE_PAUSE.trainerEnd, 1000 / trainerStore.speed)
}

async function settle(type: 'capture' | 'win' | 'lose' | 'draw') {
  announced.value = true
  const defeated = enemy.value
  // Victoire ou défaite : la scène reste montée, avec l'adversaire suivant ou celui
  // qui attend la relève.
  if (type !== 'win' && type !== 'lose')
    enemy.value = null
  if (!defeated) {
    enemy.value = createEnemy()
    return
  }
  if (type === 'win') {
    await rewardXp(defeated)
    if (dex.activeShlagemon) {
      const missing = dex.maxHp(dex.activeShlagemon) - dex.activeShlagemon.hpCurrent
      if (missing > 0) {
        const heal = Math.round(missing * trainerStore.winHealPercent / 100)
        dex.healActive(heal)
      }
    }
    const finished = nextBattle()
    if (finished) {
      await showLastFall()
      enemy.value = null
      if (isAmbush.value) {
        settleAmbush()
      }
      else if (trainer.value) {
        progress.defeatKing(zone.current.id)
        if (anomaly.active && !rematch.value) {
          const gain = shlagpurForTrainer(roster.value.length, Boolean(isZoneKing.value), resistance.shlagpurPct)
          trainerPur.value = gain
          game.addShlagpur(gain)
        }
      }
      if (isZoneKing.value && !rematch.value && zone.current.type === 'sauvage')
        wonBoxes.value = lootBox.grantKing(zone.current.id, zone.current.maxLevel)
      if (!isZoneKing.value)
        useStatsStore().recordTrainer()
      audio.playSfx('trainer-win')
      result.value = 'win'
      stage.value = 'after'
      return
    }
  }
  else if (type === 'lose') {
    // Duo : le partenaire prend la place du champion tombé, face au même adversaire.
    if (duo.relay()) {
      toast.info(t('components.battle.Trainer.duoRelay', {
        name: t(dex.activeShlagemon?.base.name ?? ''),
      }), { category: 'combat', level: 0 })
      enemy.value = defeated
      return
    }
    if (isAmbush.value) {
      // Aucune pénalité : pas de défaite comptée, juste un peu de répit avant la prochaine attaque.
      ambush.grantRelief()
      useAppeauStore().noteAmbush(false)
    }
    else {
      if (isZoneKing.value && !rematch.value)
        battleStats.addKingLoss()
      else
        battleStats.addLoss()
      notifyAchievement({ type: 'battle-loss' })
    }
    result.value = 'lose'
    // La scène reste visible, le temps de voir tomber le nôtre.
    enemy.value = defeated
    await showLastFall()
    enemy.value = null
    stage.value = 'after'
    return
  }
  enemy.value = createEnemy()
}

/** Victoire sur une attaque : Schlags purs, et une loot box à la première victoire sur ce dresseur. */
function settleAmbush() {
  notifyAchievement({ type: 'ambush-win' })
  useAppeauStore().noteAmbush(true)
  const gain = ambushShlagpur(roster.value, resistance.shlagpurPct, mon => isFachHour(mon))
  ambushPur.value = gain
  if (gain > 0)
    game.addShlagpur(gain)
  const key = `ambush:${trainer.value?.character.id}`
  const boxId = lootBox.grant(AMBUSH_FIRST_BOX_TIER, 'event', key)
  wonBoxes.value = boxId
    ? [
        { id: boxId, tier: AMBUSH_FIRST_BOX_TIER },
      ]
    : []
}

/** Fuir l'attaque : le dresseur repart, un peu de répit avant la suivante. */
function fleeAmbush() {
  noteCowardice()
  ambush.grantRelief()
  trainerStore.next()
  panel.showBattle()
}

function finish(openBoxes = false) {
  const boxIds = wonBoxes.value.map(b => b.id)
  if (result.value === 'win') {
    useQuestsStore().trackDaily({ kind: 'trainer' })
    if (trainer.value?.reward && (!rematch.value || rematchPays.value))
      payTrainer(trainer.value.reward)
    if (rematch.value) {
      progress.winRematch(zone.current.id)
      notifyAchievement({ type: 'tally', key: 'kingrematch' })
      useQuestsStore().trackDaily({ kind: 'rematch', zone: zone.current.id })
    }
    else if (trainer.value?.id.startsWith('king-')) {
      progress.defeatKing(zone.current.id)
      notifyAchievement({ type: 'king-defeated' })
    }
    trainerStore.next()
    zone.setZone(zone.current.id)
    panel.showBattle()
    if (trainer.value?.id.startsWith('king-'))
      layout.openMap()
    if (openBoxes && boxIds.length) {
      if (boxIds.length === 1)
        lootBoxModal.openBox(boxIds[0])
      else
        lootBoxModal.openAll()
    }
  }
}

function cancelFight() {
  panel.showBattle()
}

/** Butin du dresseur ; le Ticket de tiercé le double ou le fait disparaître. */
function payTrainer(reward: number) {
  if (dex.activeShlagemon?.heldItemId !== tierceTicket.id) {
    game.addShlagidiamond(reward)
    return
  }
  const amount = reward * tierceFactor(Math.random())
  if (amount) {
    game.addShlagidiamond(amount)
    toast.success(t('components.battle.Trainer.tierceWon', {
      amount: fmt(amount),
    }), { category: 'money' })
  }
  else {
    toast.warning(t('components.battle.Trainer.tierceLost'), { category: 'money' })
  }
}

/** Refus avant le combat. */
function quitChallenge() {
  noteCowardice()
  cancelFight()
}

/** Tourner le dos à un dresseur plus faible que soi compte pour un succès secret. */
function noteCowardice() {
  const own = dex.activeShlagemon?.lvl ?? 0
  const strongest = Math.max(0, ...roster.value.map(m => m.lvl))
  if (strongest && strongest < own)
    notifyAchievement({ type: 'tally', key: 'coward' })
}

onMounted(() => {
  featureLock.lockShlagedexChanges()
  // Le mode Multi-EXP laissé ouvert changerait l'équipe en plein combat.
  useMultiExpModalStore().close()
  featureLock.lockZones()
  battleCooldown.reset()
})
onUnmounted(() => {
  featureLock.unlockAll()
  duo.restore()
  duo.reset()
})
</script>

<template>
  <div class="relative w-full flex flex-col gap-1 overflow-auto p-1">
    <div v-if="stage === 'before'" class="h-full flex flex-col items-center gap-2 text-center">
      <template v-if="isZoneKing">
        <div class="font-bold first-letter:uppercase">
          {{ t(rematch ? 'components.battle.Trainer.rematchChallenge' : 'components.battle.Trainer.zoneKingChallenge', { label: kingLabel, n: rematchRank }) }}
        </div>
        <p v-if="rematch" class="text-xs opacity-75">
          {{ t('components.battle.Trainer.rematchMirror') }}
        </p>
        <BattleKingScouting class="max-w-xl" :team="roster" :team-for="teamFor" :trainer-name="trainer.character.name" />
      </template>
      <!-- Le thème du dresseur tient du défi au mot de la fin ; la musique de zone revient en quittant l'écran. -->
      <DialogBox
        :class="{ 'ambush-aura': isAmbush }"
        :character="trainer.character"
        :dialog-tree="beforeDialogTree"
        keep-music-on-exit
      />
    </div>
    <template v-else-if="stage === 'battle' && dex.activeShlagemon && enemy">
      <BattleRound
        :player="dex.activeShlagemon"
        :enemy="enemy"
        :tick-delay="1000 / trainerStore.speed"
        :capture-enabled="false"
        capture-lock="trainer"
        :items="isZoneKing || isAmbush ? 'king' : 'trainer'"
        :trainer="trainer?.character"
        :versus-title="versusTitle"
        :foe-item="foeItem"
        :trainer-corrupted="isAmbush"
        :last-enemy="enemyIndex >= roster.length - 1"
        @foe-item-used="foeItem = null"
        @end="onEnd"
      >
        <template #header>
          <div class="flex items-start justify-between gap-2 p-2">
            <BattleSpeedToggle />
            <BattleHeader :trainer="trainer" :defeated="enemyIndex" />
          </div>
        </template>
      </BattleRound>
    </template>

    <!-- Pendant le temps mort entre deux Shlagémons (enemy nul), on ne monte pas le dialogue de fin : il figerait le mauvais texte. -->
    <div v-else-if="stage === 'after'" class="h-full flex flex-col items-center gap-2 text-center">
      <BattleKingScouting
        v-if="isZoneKing && result === 'lose'"
        class="max-w-xl"
        :team="roster"
        :team-for="teamFor"
        :trainer-name="trainer.character.name"
      />
      <DialogBox
        :class="{ 'ambush-aura': isAmbush }"
        :character="trainer.character"
        :dialog-tree="afterDialogTree"
        keep-music-on-exit
      />
    </div>
  </div>
</template>

<style scoped>
/* Aura d'anomalie du dresseur qui attaque : halo violet statique sur le portrait. */
.ambush-aura :deep(img),
.ambush-aura :deep(svg) {
  filter: drop-shadow(0 0 6px rgb(192 77 255 / 0.9)) drop-shadow(0 0 18px rgb(192 77 255 / 0.5));
}
</style>
