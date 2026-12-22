import type { Trainer } from '~/type/trainer'
import { defineStore } from 'pinia'
import { fachRepel } from '~/data/items/fachRepel'
import { kings } from '~/data/kings'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import {
  AMBUSH_RELIEF_GAP,
  ambushTrainerFrom,
  REPEL_DURATION_MS,
  shouldAmbush,
} from '~/utils/ambush'
import { openAction } from '~/utils/notificationActions'

/**
 * Attaques surprises d'anomalie : de temps en temps, après une victoire, un roi
 * ou une reine contaminé t'interpelle. Le joueur choisit de se battre ou de fuir.
 * Le Répulsif à fachos (labo) les tient à distance 10 minutes, cumulables, et la
 * potion automatique peut le renouveler.
 */
export const useAmbushStore = defineStore('ambush', () => {
  const anomaly = useAnomalyStore()
  const inventory = useInventoryStore()
  const dex = useShlagedexStore()
  const progress = useZoneProgressStore()
  const zone = useZoneStore()

  /** Fin du répulsif en cours (ms epoch), 0 si aucun. */
  const repelUntil = ref(0)
  /** Le répulsif se renouvelle tout seul quand il y en a en stock. */
  const auto = ref(false)
  /** Le joueur a déjà possédé un répulsif : l'entrée « auto » devient visible. */
  const unlocked = ref(false)
  /** Combats d'anomalie gagnés depuis la dernière attaque (répulsif actif : ils ne comptent pas). */
  const fights = ref(0)
  /** Répit supplémentaire après un refus ou une défaite. */
  const relief = ref(0)

  const stock = computed(() => inventory.items[fachRepel.id] ?? 0)
  /** Faut-il montrer le répulsif dans les potions actives ? (pas de spoil avant le premier achat) */
  const visible = computed(() => anomaly.active && (unlocked.value || stock.value > 0))

  function remainingMs(now: number = Date.now()): number {
    return Math.max(0, repelUntil.value - now)
  }

  function isRepelled(now: number = Date.now()): boolean {
    return remainingMs(now) > 0
  }

  /** Allume (ou prolonge de 10 minutes) le répulsif. */
  function activate(now: number = Date.now()) {
    repelUntil.value = Math.max(repelUntil.value, now) + REPEL_DURATION_MS
    unlocked.value = true
  }

  /** Bois un répulsif du sac. */
  function useOne(): boolean {
    if (stock.value <= 0)
      return false
    inventory.remove(fachRepel.id)
    activate()
    return true
  }

  function unlock() {
    unlocked.value = true
  }

  function setAuto(value: boolean) {
    auto.value = value
    if (value)
      tick()
  }

  /** Reconduit le répulsif quand il est fini, si l'auto est allumé et qu'il en reste. */
  function tick() {
    if (!auto.value || !anomaly.active || dex.effectsSuspended || isRepelled())
      return
    if (useOne()) {
      toast.info(i18n.global.t('stores.ambush.renewed', { left: stock.value }), {
        category: 'money',
        level: 0,
        action: openAction('boost'),
      })
    }
    else if (unlocked.value) {
      // Stock vide : on coupe l'auto pour ne pas réessayer en boucle, et on le dit une fois.
      auto.value = false
      toast.warning(i18n.global.t('stores.ambush.empty'), {
        category: 'money',
        level: 2,
        action: openAction('boost'),
      })
    }
  }

  useIntervalFn(tick, 1000)

  /** Rois et reines qui peuvent attaquer : ceux déjà vaincus, ou tous si aucun. */
  function candidates(): Trainer[] {
    const all = Object.entries(kings) as [string, Trainer][]
    const beaten = all.filter(([zoneId]) => progress.isKingDefeated(zoneId))
    return (beaten.length ? beaten : all).map(([, king]) => king)
  }

  /**
   * À appeler après une victoire d'anomalie en zone sauvage. Renvoie le dresseur
   * qui attaque, ou `null` : répulsif actif, trop tôt, ou le sort n'a pas voulu.
   */
  function afterWin(roll: number = Math.random(), pick: number = Math.random()): Trainer | null {
    if (!anomaly.active || zone.current.type !== 'sauvage' || isRepelled())
      return null
    fights.value += 1
    if (!shouldAmbush(fights.value, relief.value, roll))
      return null
    const list = candidates()
    if (!list.length)
      return null
    fights.value = 0
    relief.value = 0
    return ambushTrainerFrom(list[Math.floor(pick * list.length) % list.length])
  }

  /** Le joueur a fui ou perdu : un peu de répit avant la prochaine attaque. */
  function grantRelief() {
    relief.value = AMBUSH_RELIEF_GAP
  }

  function reset() {
    repelUntil.value = 0
    auto.value = false
    unlocked.value = false
    fights.value = 0
    relief.value = 0
  }

  return {
    repelUntil,
    auto,
    unlocked,
    fights,
    relief,
    stock,
    visible,
    remainingMs,
    isRepelled,
    activate,
    useOne,
    unlock,
    setAuto,
    tick,
    afterWin,
    grantRelief,
    reset,
  }
}, {
  persist: true,
})
