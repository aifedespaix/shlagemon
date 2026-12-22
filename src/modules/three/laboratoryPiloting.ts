/** Distance du point regardé devant le vaisseau. */
const LOOK_DISTANCE = 12
/** Décalage du regard à fond de course : environ 7° sur les côtés, 4° en hauteur. */
const LOOK_SIDE = 1.45
const LOOK_HEIGHT = 0.84

/**
 * Point que la caméra regarde pendant le pilotage : toujours du côté de la visée.
 * Viser à droite montre plus de choses à droite, viser en haut plus de choses en haut.
 *
 * @param position - Position de la caméra.
 * @param ship - Glissement du vaisseau vers la visée, de -1 à 1 sur chaque axe.
 * @param strength - Force du pilotage, de 0 à 1 (réduite si les animations le sont).
 */
export function pilotLookTarget(
  position: { x: number, y: number, z: number },
  ship: { x: number, y: number },
  strength: number,
): [number, number, number] {
  return [
    position.x + ship.x * LOOK_SIDE * strength,
    position.y + ship.y * LOOK_HEIGHT * strength,
    position.z - LOOK_DISTANCE,
  ]
}
