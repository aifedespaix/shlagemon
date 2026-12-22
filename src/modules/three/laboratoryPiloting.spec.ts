import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { pilotLookTarget } from './laboratoryPiloting'

/** Direction regardée quand le vaisseau a glissé vers la visée. */
function lookDirection(x: number, y: number) {
  const camera = new PerspectiveCamera()
  camera.position.set(x * 12, y * 7, 0)
  camera.lookAt(...pilotLookTarget(camera.position, { x, y }, 1))
  return camera.getWorldDirection(new Vector3())
}

describe('pilotLookTarget', () => {
  it('tourne le regard du côté visé', () => {
    expect(lookDirection(1, 0).x).toBeGreaterThan(0.1)
    expect(lookDirection(-1, 0).x).toBeLessThan(-0.1)
    expect(lookDirection(0, 1).y).toBeGreaterThan(0.05)
    expect(lookDirection(0, -1).y).toBeLessThan(-0.05)
  })

  it('regarde droit devant quand la visée est au centre', () => {
    const direction = lookDirection(0, 0)
    expect(direction.x).toBeCloseTo(0)
    expect(direction.y).toBeCloseTo(0)
  })
})
