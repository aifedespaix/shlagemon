/**
 * Transitions entre les combats : qui est sur le terrain, et les temps morts qui
 * laissent voir un K.O., un retour ou une entrée en jeu.
 */

/** Durées (ms) à vitesse normale. */
export const BATTLE_PAUSE = {
  /** Le temps de voir que l'adversaire est tombé. */
  enemyKo: 600,
  /** Un peu plus long quand c'est le nôtre : il doit ensuite revenir. */
  playerKo: 750,
  /** Face-à-face « VS » avant un combat de dresseur. */
  versus: 1350,
  /** Le « VS » s'ouvre sur la scène. */
  versusOpen: 600,
  /** Vol de notre ball jusqu'au sol. */
  throw: 420,
  /** Le Shlagémon sort de la ball et se pose. */
  appear: 650,
  /** Un adversaire arrive et rien d'autre à montrer. */
  arrive: 450,
  /** Avant le dialogue de fin d'un dresseur. */
  trainerEnd: 900,
} as const

/** Rencontre pour laquelle notre Shlagémon est déjà sorti de sa ball. */
let onField: string | null = null

export const isOnField = (key: string) => onField === key
export function enterField(key: string): void {
  onField = key
}
export function leaveField(): void {
  onField = null
}

/**
 * Les temps morts ne servent que s'ils se voient : pas en arrière-plan, ni sans
 * moteur d'animation (rendu serveur, tests).
 */
export function canPace(): boolean {
  return typeof document !== 'undefined'
    && typeof document.documentElement.animate === 'function'
    && !document.hidden
}

/**
 * Attente d'un temps mort, raccourcie (jamais plus de 40 %) quand le combat est accéléré.
 *
 * @param ms - Durée à vitesse normale.
 * @param tickDelay - Délai entre deux coups du combat (1000 à vitesse normale).
 */
export function battlePause(ms: number, tickDelay = 1000): Promise<void> {
  const pace = Math.min(1, Math.max(0.6, tickDelay / 1000))
  return new Promise(resolve => setTimeout(resolve, ms * pace))
}
