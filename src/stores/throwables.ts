import type { ThrowableItem } from '~/data/items/throwables'
import { defineStore } from 'pinia'

/** Recharge commune à tous les lancers, en secondes. */
export const THROW_COOLDOWN = 12
/** Part des PV max retirée par une grenade, et contre un roi ou un boss. */
export const GRENADE_SHARE = 0.25
export const GRENADE_BOSS_SHARE = 0.1
export const NET_FACTOR = 1.2
export const DIPLOMA_FACTOR = 3
export const LID_HITS = 2

/**
 * Objets lancés en combat : celui qui est en main (sauvegardé), la recharge et
 * les effets en cours (le temps d'un combat, jamais sauvegardés).
 */
export const useThrowStore = defineStore('throwables', () => {
  const current = ref<string | null>(null)
  const cooldown = ref(0)
  /** Coups que le Couvercle bloque encore. */
  const shield = ref(0)
  const kebab = ref(false)
  /** Identifiants de l'ennemi pris au filet, et de celui couvert de diplômes. */
  const netted = ref<string | null>(null)
  const graded = ref<string | null>(null)

  let timer: ReturnType<typeof setInterval> | undefined
  function startCooldown() {
    cooldown.value = THROW_COOLDOWN
    clearInterval(timer)
    timer = setInterval(() => {
      cooldown.value -= 1
      if (cooldown.value <= 0)
        clearInterval(timer)
    }, 1000)
  }

  /** Vrai si cet objet ne ferait rien de plus (pas de cumul). */
  function redundant(item: ThrowableItem, enemyId?: string): boolean {
    switch (item.kind) {
      case 'net': return netted.value === enemyId
      case 'diploma': return graded.value === enemyId
      case 'lid': return shield.value > 0
      case 'kebab': return kebab.value
      default: return false
    }
  }

  /** Consomme un objet et pose son effet. Les dégâts de la grenade sont à l'appelant. */
  function use(item: ThrowableItem, enemyId?: string): boolean {
    const inventory = useInventoryStore()
    if (cooldown.value > 0 || !inventory.items[item.id] || redundant(item, enemyId))
      return false
    inventory.remove(item.id)
    startCooldown()
    notifyAchievement({ type: 'tally', key: 'throw' })
    if (item.kind === 'net')
      netted.value = enemyId ?? null
    else if (item.kind === 'diploma')
      graded.value = enemyId ?? null
    else if (item.kind === 'lid')
      shield.value = LID_HITS
    else if (item.kind === 'kebab')
      kebab.value = true
    return true
  }

  /** Coup reçu par ton Shlagémon : le Couvercle l'arrête, le Kebab laisse 1 PV. */
  function absorb(damage: number, hp: number): number {
    if (damage <= 0)
      return damage
    if (shield.value > 0) {
      shield.value -= 1
      return 0
    }
    if (kebab.value && damage >= hp) {
      kebab.value = false
      return Math.max(0, hp - 1)
    }
    return damage
  }

  const captureFactor = (enemyId: string) => netted.value === enemyId
    ? NET_FACTOR
    : 1
  const xpFactor = (enemyId: string) => graded.value === enemyId
    ? DIPLOMA_FACTOR
    : 1

  function clearEffects() {
    shield.value = 0
    kebab.value = false
    netted.value = null
    graded.value = null
  }

  function reset() {
    clearInterval(timer)
    cooldown.value = 0
    current.value = null
    clearEffects()
  }

  return {
    current,
    cooldown,
    shield,
    kebab,
    netted,
    graded,
    redundant,
    use,
    absorb,
    captureFactor,
    xpFactor,
    clearEffects,
    reset,
  }
}, {
  persist: {
    pick: ['current'],
  },
})
