import { describe, expect, it } from 'vitest'
import { createSquadronPath, SQUADRON_LIFE, SQUADRON_ROUTES, SQUADRON_SIZE, squadronPose } from './laboratorySquadron'

const routes = Array.from({ length: SQUADRON_ROUTES }, (_, index) => index)

describe('escadrille du labo', () => {
  it.each(routes)('trajectoire %i : vol continu, sans saut ni demi-tour brusque', (route) => {
    const path = createSquadronPath(route, 1, 1)
    for (let slot = 0; slot < SQUADRON_SIZE; slot++) {
      let previous = squadronPose(path, slot, 0, 0, 1)
      for (let age = 1 / 60; age <= SQUADRON_LIFE; age += 1 / 60) {
        const pose = squadronPose(path, slot, age, 0, 1)
        expect(pose.position.distanceTo(previous.position)).toBeLessThan(2)
        expect(pose.heading.dot(previous.heading)).toBeGreaterThan(0.98)
        expect(Math.abs(pose.roll - previous.roll)).toBeLessThan(0.25)
        previous = pose
      }
    }
  })

  it.each(routes)('trajectoire %i : les chasseurs volent le nez en avant', (route) => {
    const path = createSquadronPath(route, -1, 1)
    for (let age = 0.5; age < SQUADRON_LIFE - 0.5; age += 0.5) {
      const move = squadronPose(path, 0, age + 0.1, 0, 1).position.sub(squadronPose(path, 0, age, 0, 1).position).normalize()
      expect(move.dot(squadronPose(path, 0, age, 0, 1).heading)).toBeGreaterThan(0.9)
    }
  })

  it('les chasseurs ne se chevauchent pas', () => {
    const path = createSquadronPath(0, 1, 0.45)
    const poses = Array.from({ length: SQUADRON_SIZE }, (_, slot) => squadronPose(path, slot, 7, 0, 0.45).position)
    for (let a = 0; a < poses.length; a++) {
      for (let b = a + 1; b < poses.length; b++)
        expect(poses[a].distanceTo(poses[b])).toBeGreaterThan(9)
    }
  })

  it('arrive du côté demandé et repart de l\'autre', () => {
    for (const route of routes) {
      expect(createSquadronPath(route, 1, 1).getPointAt(1).x).toBeLessThan(-150)
      expect(createSquadronPath(route, -1, 1).getPointAt(1).x).toBeGreaterThan(150)
    }
  })
})
