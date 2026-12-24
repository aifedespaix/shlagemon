import type { Ref } from 'vue'
import type { DexShlagemon } from '~/type/shlagemon'
import type { CaptureInterest } from '~/utils/captureInterest'
import { balls } from '~/data/items/shlageball'
import { getTotalCaptureChance, isBallTooWeak } from '~/utils/capture'
import { getCaptureInterest } from '~/utils/captureInterest'

/** Chance totale (en %) au-dessus de laquelle la balle conseille fortement de lancer (strictement). */
export const CAPTURE_INVITE_CHANCE = 90
/** Part de PV restants (0–1) sous laquelle l'ennemi est « à l'agonie » : conseil fort (strictement). */
export const CAPTURE_INVITE_HP_RATIO = 0.1
/** Chance totale (en %) à partir de laquelle la balle retrouve toutes ses couleurs. */
export const CAPTURE_FULL_COLOR_CHANCE = 35

/**
 * État de capture de l'ennemi affiché : chance totale réelle avec la balle
 * sélectionnée, intérêt de la capture et verrous visibles avant de cliquer.
 *
 * @param enemy - Ennemi affiché.
 * @param enemyHp - PV courants de l'ennemi (rend la chance réactive aux coups).
 */
export function useCaptureStatus(enemy: Ref<DexShlagemon | null>, enemyHp: Ref<number>) {
  const dex = useShlagedexStore()
  const ballStore = useBallStore()
  const inventory = useInventoryStore()
  const player = usePlayerStore()

  const ball = computed(() => balls.find(b => b.id === ballStore.current) ?? null)
  const ballCount = computed(() => ballStore.current
    ? inventory.items[ballStore.current] ?? 0
    : 0)

  /** Chance totale (0–100) de capturer l'ennemi avec la balle sélectionnée. */
  const chance = computed(() => {
    // `enemyHp` est lu pour que la chance suive chaque coup porté.
    if (!enemy.value || !ball.value || enemyHp.value < 0)
      return 0
    return getTotalCaptureChance(enemy.value, ball.value)
  })

  /** Points de chance apportés par le filet (null sans filet sur cet ennemi). */
  const netGain = computed(() => {
    if (!enemy.value || !ball.value || useThrowStore().netted !== enemy.value.id)
      return null
    return Math.round(chance.value) - Math.round(getTotalCaptureChance(enemy.value, ball.value, false))
  })

  /** Niveau du Shlagémon au-dessus du plafond permis par les badges. */
  const needsBadge = computed(() => !!enemy.value && enemy.value.lvl > player.captureLevelCap)

  /**
   * Balle sélectionnée trop faible pour le niveau de l'ennemi (le badge, lui, le permet).
   * Le verrou de badge passe avant : inutile de parler de balle s'il manque un badge.
   */
  const tooWeak = computed(() =>
    !needsBadge.value
    && !!enemy.value
    && !!ball.value
    && isBallTooWeak(ball.value, enemy.value.lvl),
  )

  /** Première balle assez forte pour l'ennemi, à conseiller quand la balle actuelle ne suffit pas. */
  const neededBall = computed(() =>
    enemy.value
      ? balls.find(b => b.id !== 'master-shlag' && !isBallTooWeak(b, enemy.value!.lvl)) ?? null
      : null,
  )

  const interest = computed<CaptureInterest | null>(() =>
    enemy.value
      ? getCaptureInterest(enemy.value, dex.shlagemons, useAnomalyStore().maxRarity)
      : null,
  )

  /** Saturation de la balle : grise sans chance, pleine couleur à partir de 35 %. */
  const saturation = computed(() => Math.min(1, chance.value / CAPTURE_FULL_COLOR_CHANCE))

  /** Part de PV restants de l'ennemi (0–1). */
  const hpRatio = computed(() => {
    if (!enemy.value)
      return 1
    const max = dex.maxHp(enemy.value)
    return max > 0
      ? Math.max(0, enemyHp.value) / max
      : 1
  })

  /**
   * Conseil fort : la capture a de l'intérêt ET (chance > 90 % OU ennemi sous 10 % de PV).
   * Un ennemi déjà K.O., sans balle, verrouillé par un badge ou hors de portée de la balle ne reçoit jamais de conseil fort.
   */
  const inviting = computed(() =>
    !needsBadge.value
    && !tooWeak.value
    && ballCount.value > 0
    && enemyHp.value > 0
    && !!interest.value
    && (chance.value > CAPTURE_INVITE_CHANCE || hpRatio.value < CAPTURE_INVITE_HP_RATIO),
  )

  return {
    ball,
    ballCount,
    chance,
    netGain,
    needsBadge,
    tooWeak,
    neededBall,
    interest,
    saturation,
    hpRatio,
    inviting,
  }
}
