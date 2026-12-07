import type { Ref } from 'vue'
import type { DexShlagemon } from '~/type/shlagemon'
import type { CaptureInterest } from '~/utils/captureInterest'
import { balls } from '~/data/items/shlageball'
import { getTotalCaptureChance } from '~/utils/capture'
import { getCaptureInterest } from '~/utils/captureInterest'

/** Seuil de chance totale (en %) à partir duquel la balle invite à lancer quand la capture a de l'intérêt. */
export const CAPTURE_INVITE_THRESHOLD = 15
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

  /** Niveau du Shlagémon au-dessus du plafond permis par les badges. */
  const needsBadge = computed(() => !!enemy.value && enemy.value.lvl > player.captureLevelCap)

  const interest = computed<CaptureInterest | null>(() =>
    enemy.value
      ? getCaptureInterest(enemy.value, dex.shlagemons)
      : null,
  )

  /** Saturation de la balle : grise sans chance, pleine couleur à partir de 35 %. */
  const saturation = computed(() => Math.min(1, chance.value / CAPTURE_FULL_COLOR_CHANCE))

  /** La balle « appelle » : bonne chance ET capture intéressante. */
  const inviting = computed(() =>
    !needsBadge.value && ballCount.value > 0 && !!interest.value && chance.value >= CAPTURE_INVITE_THRESHOLD,
  )

  return {
    ball,
    ballCount,
    chance,
    needsBadge,
    interest,
    saturation,
    inviting,
  }
}
