/** Durée de présence d'un vaisseau mère, dont l'arrivée et le départ, en secondes. */
export const MOTHER_LIFE = 48
export const MOTHER_ENTER = 5
export const MOTHER_EXIT = 6
/** Distance de côté, hors de l'écran, d'où il arrive et où il repart. */
const OFF_SIDE = 230
/** Va-et-vient pendant qu'il est en position. */
const DRIFT = 20

export interface MotherPose {
  x: number
  z: number
  yaw: number
  /** 0 en route, 1 en position devant le joueur. */
  hold: number
}

/**
 * Place d'un vaisseau mère. Il entre, reste devant le joueur le temps du combat, puis repart :
 * il ne traverse plus l'écran, on peut donc toujours finir de le détruire.
 *
 * @param age - Temps depuis son arrivée, en secondes.
 * @param side - Côté d'arrivée : -1 gauche, 1 droite.
 * @param width - Largeur de l'écran par rapport à un écran large (1).
 */
export function motherPose(age: number, side: -1 | 1, width: number): MotherPose {
  const arriving = 1 - Math.min(1, Math.max(0, age / MOTHER_ENTER))
  const leaving = Math.min(1, Math.max(0, (age - (MOTHER_LIFE - MOTHER_EXIT)) / MOTHER_EXIT))
  const away = arriving ** 3 - leaving ** 3
  const hold = 1 - Math.max(arriving ** 2, leaving ** 2)
  return {
    x: side * OFF_SIDE * away + Math.sin(age * 0.42) * DRIFT * width * hold,
    z: -150 + hold * 26,
    // Le nez suit la route, puis pivote un peu vers le joueur pour montrer le vaisseau de trois quarts.
    yaw: side * (Math.PI / 2 + 0.72 * hold),
    hold,
  }
}
