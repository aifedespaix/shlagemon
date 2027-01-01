import type { WearableItem } from '~/type/item'
import { defineStore } from 'pinia'
import AnomalyReveal from '~/components/anomaly/Reveal.vue'
import AnotherShlagemonDialog from '~/components/dialog/AnotherShlagemonDialog.vue'
import AttackPotionDialog from '~/components/dialog/AttackPotionDialog.vue'
import BadgeBoxDialog from '~/components/dialog/BadgeBoxDialog.vue'
import CapturePotionDialog from '~/components/dialog/CapturePotionDialog.vue'
import CroakKingDialog from '~/components/dialog/CroakKingDialog.vue'
import CuckRingDialog from '~/components/dialog/CuckRingDialog.vue'
import DuplicateRarityDialog from '~/components/dialog/DuplicateRarityDialog.vue'
import EggBoxDialog from '~/components/dialog/EggBoxDialog.vue'
import FinalShowdownDialog from '~/components/dialog/FinalShowdownDialog.vue'
import FirstLossDialog from '~/components/dialog/FirstLossDialog.vue'
import HalfDexDialog from '~/components/dialog/HalfDexDialog.vue'
import InventoryIntroDialog from '~/components/dialog/InventoryIntroDialog.vue'
import KingLossDialog from '~/components/dialog/KingLossDialog.vue'
import KingUnlockDialog from '~/components/dialog/KingUnlockDialog.vue'
import LaboratoryUnlockDialog from '~/components/dialog/LaboratoryUnlockDialog.vue'
import Level5Dialog from '~/components/dialog/Level5Dialog.vue'
import MultiExpUnlockDialog from '~/components/dialog/MultiExpUnlockDialog.vue'
import NewZoneDialog from '~/components/dialog/NewZoneDialog.vue'
import OdorElixirDialog from '~/components/dialog/OdorElixirDialog.vue'
import PotionInfoDialog from '~/components/dialog/PotionInfoDialog.vue'
import PreyAmuletDialog from '~/components/dialog/PreyAmuletDialog.vue'
import RainbowPotionDialog from '~/components/dialog/RainbowPotionDialog.vue'
import SpaceCroaDialog from '~/components/dialog/SpaceCroaDialog.vue'
import DialogStarter from '~/components/dialog/Starter.vue'
import VillageFRumorDialog from '~/components/dialog/VillageFRumorDialog.vue'
import WearableItemDialog from '~/components/dialog/WearableItemDialog.vue'
import WemHintDialog from '~/components/dialog/WemHintDialog.vue'
import IntroCinematic from '~/components/intro/Cinematic.vue'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import {
  advancedAttackRing,
  attackAmulet,
  attackRing,
} from '~/data/items/wearables/attackRing'
import {
  advancedDefenseRing,
  defenseAmulet,
  defenseRing,
} from '~/data/items/wearables/defenseRing'
import {
  advancedVitalityRing,
  vitalityAmulet,
  vitalityRing,
} from '~/data/items/wearables/vitalityRing'
import { advancedXpRing, xpAmulet, xpRing } from '~/data/items/wearables/xpRing'
import { allShlagemons } from '~/data/shlagemons'
import { VF_BOTTLE_WINS } from '~/data/villageF'
import { useLaboratoryStore } from '~/stores/laboratory'
import { useMobileTabStore } from '~/stores/mobileTab'
import { useUIStore } from '~/stores/ui'
import { LAB_UNLOCK_SPECIES } from '~/utils/labObjective'

interface WearableItemDialogProps {
  item: WearableItem
  requiredCount: number
  finishId: string
}

interface DialogItem<T = Record<string, unknown>> {
  id: string
  component: Component
  condition: () => boolean
  props?: T
}
export interface DialogDone {
  [id: string]: boolean
}

export const useDialogStore = defineStore('dialog', () => {
  const gameState = useGameStateStore()
  const game = useGameStore()
  const dex = useShlagedexStore()
  const panel = useMainPanelStore()
  const stats = useBattleStatsStore()
  const progress = useZoneProgressStore()
  const zone = useZoneStore()
  const visit = useZoneVisitStore()
  const inventory = useInventoryStore()
  const box = useEggBoxStore()
  const badgeBox = useBadgeBoxStore()
  const player = usePlayerStore()
  const laboratory = useLaboratoryStore()
  const anomaly = useAnomalyStore()
  const villageF = useVillageFStore()
  const loginCalendar = useLoginCalendarStore()
  const ui: ReturnType<typeof useUIStore> = useUIStore()
  const mobile = useMobileTabStore()
  const potionInfo = usePotionInfoStore()
  const multiExp = useMultiExpStore()

  const done = ref<DialogDone>({})
  /**
   * L'inventaire mobile a été ouvert : retenu, car le dialogue d'explication
   * referme le volet (voir stores/layout.ts) et ne doit pas disparaître avec lui.
   */
  const inventoryOpened = ref(false)
  watch(() => mobile.current, (tab) => {
    if (tab === 'inventory')
      inventoryOpened.value = true
  }, { immediate: true, flush: 'sync' })
  const dialogs: Array<DialogItem | DialogItem<WearableItemDialogProps>> = [
    {
      // Cinématique d'ouverture d'une nouvelle partie, avant le choix du starter.
      id: 'intro',
      component: markRaw(IntroCinematic),
      condition: () => !gameState.hasPokemon,
    },
    {
      id: 'starter',
      component: markRaw(DialogStarter),
      condition: () => !gameState.hasPokemon,
    },
    {
      id: 'inventoryIntro',
      component: markRaw(InventoryIntroDialog),
      condition: () => ui.isMobile && inventoryOpened.value,
    },
    {
      id: 'rarityIntro',
      component: markRaw(DuplicateRarityDialog),
      condition: () => dex.shlagemons.some(m => m.captureCount > 1),
    },
    {
      id: 'richReward',
      component: markRaw(AnotherShlagemonDialog),
      condition: () => game.shlagidolar >= 10,
    },
    {
      id: 'level5',
      component: markRaw(Level5Dialog),
      condition: () => dex.highestLevel >= 5,
    },
    {
      id: 'multiExpUnlock',
      component: markRaw(MultiExpUnlockDialog),
      condition: () => multiExp.unlocked && panel.current !== 'miniGame' && panel.current !== 'arena',
    },
    {
      id: 'halfDex',
      component: markRaw(HalfDexDialog),
      condition: () => dex.completionPercent >= 50,
    },
    {
      id: 'wemHint',
      component: markRaw(WemHintDialog),
      // Il ne manque que Wem (seul classique qui ne sort que d'un œuf psy).
      condition: () => !laboratory.isUnlocked
        && dex.shlagemons.length >= LAB_UNLOCK_SPECIES - 1
        && !dex.shlagemons.some(m => m.base.id === 'wem')
        && panel.current !== 'miniGame'
        && panel.current !== 'arena',
    },
    {
      id: 'laboratoryUnlock',
      component: markRaw(LaboratoryUnlockDialog),
      condition: () => dex.shlagemons.length >= LAB_UNLOCK_SPECIES && !laboratory.isUnlocked,
    },
    {
      // Shlagédex complet : la maladie de l'espace frappe (voir stores/anomaly.ts).
      id: 'anomalyReveal',
      component: markRaw(AnomalyReveal),
      // Le choix de récompense quotidienne passe avant : la cinématique attend qu'il soit fait.
      condition: () => dex.capturedBaseIds.size === allShlagemons.length
        && !anomaly.active
        && !loginCalendar.canClaim()
        && !loginCalendar.panelOpen,
    },
    {
      // Tout le Shlagédex à 200 / 200 : Merdant revient en ennemi et le combat final apparaît.
      id: 'finalShowdown',
      component: markRaw(FinalShowdownDialog),
      condition: () => anomaly.active
        && !anomaly.finalAvailable
        && dex.shlagemons.filter(m => m.lvl >= ANOMALY_MAX_LEVEL && m.rarity >= ANOMALY_MAX_RARITY).length >= allShlagemons.length,
    },
    {
      // La bouteille repêchée : la quête « L'île qui n'existe pas » démarre toute seule,
      // sans avoir été annoncée.
      id: 'villageFRumor',
      component: markRaw(VillageFRumorDialog),
      condition: () => anomaly.active
        && !villageF.found
        && villageF.bottle >= VF_BOTTLE_WINS
        && panel.current !== 'trainerBattle'
        && panel.current !== 'miniGame'
        && panel.current !== 'arena',
    },
    {
      id: 'attackPotion',
      component: markRaw(AttackPotionDialog),
      condition: () => dex.highestLevel >= 10,
    },
    {
      id: 'rainbowPotion',
      component: markRaw(RainbowPotionDialog),
      condition: () => dex.highestLevel >= 25,
    },
    {
      id: 'vitalityRing',
      component: markRaw(WearableItemDialog),
      props: { item: vitalityRing, requiredCount: 10, finishId: 'vitalityRing' },
      condition: () => dex.shlagemons.length >= 10,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'defenseRing',
      component: markRaw(WearableItemDialog),
      props: { item: defenseRing, requiredCount: 20, finishId: 'defenseRing' },
      condition: () => dex.shlagemons.length >= 20,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'attackRing',
      component: markRaw(WearableItemDialog),
      props: { item: attackRing, requiredCount: 30, finishId: 'attackRing' },
      condition: () => dex.shlagemons.length >= 30,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'xpRing',
      component: markRaw(WearableItemDialog),
      props: { item: xpRing, requiredCount: 40, finishId: 'xpRing' },
      condition: () => dex.shlagemons.length >= 40,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'advancedVitalityRing',
      component: markRaw(WearableItemDialog),
      props: { item: advancedVitalityRing, requiredCount: 50, finishId: 'advancedVitalityRing' },
      condition: () => dex.shlagemons.length >= 50,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'advancedDefenseRing',
      component: markRaw(WearableItemDialog),
      props: { item: advancedDefenseRing, requiredCount: 60, finishId: 'advancedDefenseRing' },
      condition: () => dex.shlagemons.length >= 60,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'advancedAttackRing',
      component: markRaw(WearableItemDialog),
      props: { item: advancedAttackRing, requiredCount: 70, finishId: 'advancedAttackRing' },
      condition: () => dex.shlagemons.length >= 70,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'advancedXpRing',
      component: markRaw(WearableItemDialog),
      props: { item: advancedXpRing, requiredCount: 80, finishId: 'advancedXpRing' },
      condition: () => dex.shlagemons.length >= 80,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'vitalityAmulet',
      component: markRaw(WearableItemDialog),
      props: { item: vitalityAmulet, requiredCount: 90, finishId: 'vitalityAmulet' },
      condition: () => dex.shlagemons.length >= 90,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'defenseAmulet',
      component: markRaw(WearableItemDialog),
      props: { item: defenseAmulet, requiredCount: 100, finishId: 'defenseAmulet' },
      condition: () => dex.shlagemons.length >= 100,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'attackAmulet',
      component: markRaw(WearableItemDialog),
      props: { item: attackAmulet, requiredCount: 110, finishId: 'attackAmulet' },
      condition: () => dex.shlagemons.length >= 110,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'xpAmulet',
      component: markRaw(WearableItemDialog),
      props: { item: xpAmulet, requiredCount: 120, finishId: 'xpAmulet' },
      condition: () => dex.shlagemons.length >= 120,
    } as DialogItem<WearableItemDialogProps>,
    {
      id: 'eggBox',
      component: markRaw(EggBoxDialog),
      condition: () =>
        !box.unlocked
        && [
          'oeuf-feu',
          'oeuf-eau',
          'oeuf-herbe',
          'oeuf-foudre',
        ].some(id => inventory.items[id])
        && panel.current !== 'miniGame',
    },
    {
      id: 'badgeBox',
      component: markRaw(BadgeBoxDialog),
      condition: () => !badgeBox.unlocked && player.badgeCount > 0 && panel.current !== 'miniGame',
    },
    {
      id: 'capturePotion',
      component: markRaw(CapturePotionDialog),
      condition: () => dex.highestLevel >= 35,
    },
    {
      id: 'odorElixir',
      component: markRaw(OdorElixirDialog),
      condition: () => dex.highestLevel >= 50,
    },
    {
      id: 'cuckRing',
      component: markRaw(CuckRingDialog),
      condition: () => dex.highestLevel >= 60,
    },
    {
      id: 'preyAmulet',
      component: markRaw(PreyAmuletDialog),
      condition: () => dex.highestLevel >= 75,
    },
    {
      id: 'croakKing',
      component: markRaw(CroakKingDialog),
      condition: () => dex.highestLevel >= 100,
    },
    {
      // Premier Shlagémon à 200 de rareté : le Professeur remet le Croa de l'espace.
      id: 'spaceCroa',
      component: markRaw(SpaceCroaDialog),
      condition: () => anomaly.active && dex.shlagemons.some(m => m.rarity >= ANOMALY_MAX_RARITY),
    },
    {
      id: 'potionInfo',
      component: markRaw(PotionInfoDialog),
      condition: () => potionInfo.pending,
    },
    {
      id: 'kingUnlock',
      component: markRaw(KingUnlockDialog),
      condition: () => progress.canFightKing(zone.current.id) && !progress.isKingDefeated(zone.current.id),
    },
    {
      id: 'newZone',
      component: markRaw(NewZoneDialog),
      condition: () => visit.hasNewZone,
    },
    {
      id: 'kingLoss',
      component: markRaw(KingLossDialog),
      condition: () => stats.kingLosses > 0,
    },
    {
      id: 'firstLoss',
      component: markRaw(FirstLossDialog),
      condition: () => stats.losses > 0,
    },
  ]

  const isDialogVisible = computed(() => {
    const firstLoss = dialogs.find(d => d.id === 'firstLoss')
    const showFirstLoss = firstLoss?.condition()
      && !done.value[firstLoss.id]
    const kingLoss = dialogs.find(d => d.id === 'kingLoss')
    const showKingLoss = kingLoss?.condition()
      && !done.value[kingLoss.id]

    if (panel.current === 'trainerBattle')
      return Boolean(showFirstLoss || showKingLoss)

    return dialogs.some(d => d.condition() && !done.value[d.id])
  })

  function isDone(id: string) {
    return done.value[id] === true
  }

  /**
   * Sauvegarde sans aucun Shlagémon alors que le jeu croit en avoir un (vieille
   * sauvegarde où le dernier a été relâché) : le Professeur repropose un starter.
   * Le contrôle attend un peu, le temps que les stores finissent de se charger.
   */
  if (!import.meta.env.SSR) {
    watch(
      () => gameState.hasPokemon && dex.shlagemons.length === 0,
      (empty) => {
        if (!empty)
          return
        setTimeout(() => {
          if (gameState.hasPokemon && dex.shlagemons.length === 0) {
            gameState.setHasPokemon(false)
            delete done.value.starter
            // La partie n'est pas nouvelle : pas de cinématique d'ouverture.
            done.value.intro = true
          }
        }, 2000)
      },
      { immediate: true },
    )
  }

  function markDone(id: string) {
    done.value[id] = true
  }

  function resetArenaDialogs() {
    done.value.arenaWelcome = false
    // keep arenaWelcomeIntro to avoid repeating the full introduction
  }

  function reset() {
    done.value = {}
    inventoryOpened.value = false
  }

  return {
    done,
    isDone,
    markDone,
    reset,
    resetArenaDialogs,
    dialogs,
    isDialogVisible,
  }
}, {
  persist: true,
})
