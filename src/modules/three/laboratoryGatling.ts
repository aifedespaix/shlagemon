import * as THREE from 'three'

/** Rafale du tireur automatique : huit traits au minimum, plus s'il y a davantage de cibles. */
export const BURST_SHOTS = 8

export interface BurstShot {
  /** Rang de la cible, ou -1 pour un tir dans le vide. */
  target: number
  /** Dernier trait sur cette cible : c'est lui qui la détruit. */
  lethal: boolean
}

/**
 * Répartit une rafale sur ses cibles, dans l'ordre : l'arme balaye le ciel au lieu de tirer partout à la fois.
 *
 * @param targets - Nombre d'astéroïdes visés.
 */
export function planBurst(targets: number): BurstShot[] {
  const shots = Math.max(BURST_SHOTS, targets)
  return Array.from({ length: shots }, (_, index) => {
    if (targets <= 0)
      return { target: -1, lethal: false }
    const target = Math.floor((index * targets) / shots)
    const next = Math.floor(((index + 1) * targets) / shots)
    return { target, lethal: next !== target }
  })
}

export interface Gatling {
  group: THREE.Group
  /** Bouche des canons, en coordonnées du monde. */
  muzzle: (out: THREE.Vector3) => THREE.Vector3
  /** Un trait part : éclair, recul, canons qui chauffent. */
  kick: () => void
  /** Lance ou relâche la rotation des canons. */
  setSpinning: (spinning: boolean) => void
  update: (delta: number) => void
  dispose: () => void
}

/**
 * Drone mitrailleur qui escorte le vaisseau : coque anguleuse, œil rouge et six canons rotatifs.
 * Le tir part vers +Z.
 *
 * @param flashTexture - Halo de l'éclair de bouche.
 */
export function createGatling(flashTexture: THREE.Texture): Gatling {
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const metal = (color: number, emissive: number, intensity: number) => {
    const material = new THREE.MeshStandardMaterial({
      color,
      metalness: 0.75,
      roughness: 0.36,
      emissive,
      emissiveIntensity: intensity,
      flatShading: true,
    })
    materials.push(material)
    return material
  }
  const armour = metal(0x59647E, 0x1C2336, 0.8)
  const dark = metal(0x2A3146, 0x0E1322, 0.8)
  const livery = metal(0xB3202E, 0x8A0F1C, 0.7)
  const hot = metal(0x6E7890, 0xFF3A1A, 0)
  const eye = new THREE.MeshBasicMaterial({ color: 0xFF3B30, toneMapped: false, fog: false })
  materials.push(eye)

  const group = new THREE.Group()
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    geometries.push(geometry)
    const mesh = new THREE.Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }

  const body = add(group, new THREE.CylinderGeometry(0.85, 1.25, 2.8, 6), armour)
  body.rotation.x = Math.PI / 2
  const nose = add(group, new THREE.CylinderGeometry(0.62, 0.85, 0.7, 6), dark)
  nose.rotation.x = Math.PI / 2
  nose.position.z = 1.7
  const back = add(group, new THREE.CylinderGeometry(1.25, 0.7, 0.9, 6), dark)
  back.rotation.x = Math.PI / 2
  back.position.z = -1.8
  for (const side of [-1, 1]) {
    const fin = add(group, new THREE.BoxGeometry(1.5, 0.16, 1.7), armour)
    fin.position.set(side * 1.65, 0.35, -0.7)
    fin.rotation.set(0, side * 0.35, side * 0.42)
    const stripe = add(group, new THREE.BoxGeometry(0.32, 0.2, 1.74), livery)
    stripe.position.set(side * 2.2, 0.6, -0.85)
    stripe.rotation.copy(fin.rotation)
  }
  const ridge = add(group, new THREE.BoxGeometry(0.42, 0.4, 2.2), livery)
  ridge.position.set(0, 1.02, -0.1)
  const lens = add(group, new THREE.SphereGeometry(0.24, 12, 8), eye)
  lens.position.set(0, 0.62, 1.75)

  const barrels = new THREE.Group()
  barrels.position.z = 2
  group.add(barrels)
  const barrelGeometry = new THREE.CylinderGeometry(0.11, 0.11, 3.4, 8)
  const tipGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.4, 8)
  geometries.push(barrelGeometry, tipGeometry)
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    const barrel = new THREE.Mesh(barrelGeometry, dark)
    barrel.rotation.x = Math.PI / 2
    barrel.position.set(Math.cos(angle) * 0.36, Math.sin(angle) * 0.36, 1.7)
    const tip = new THREE.Mesh(tipGeometry, hot)
    tip.rotation.x = Math.PI / 2
    tip.position.set(barrel.position.x, barrel.position.y, 3.35)
    barrels.add(barrel, tip)
  }
  for (const z of [1, 2.6]) {
    const ring = add(barrels, new THREE.CylinderGeometry(0.56, 0.56, 0.22, 12), armour)
    ring.rotation.x = Math.PI / 2
    ring.position.z = z
  }

  const flashMaterial = new THREE.SpriteMaterial({
    map: flashTexture,
    color: 0xFF5A3C,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0,
    fog: false,
  })
  flashMaterial.toneMapped = false
  materials.push(flashMaterial)
  const flash = new THREE.Sprite(flashMaterial)
  flash.position.z = 5.8
  flash.scale.setScalar(4.5)
  group.add(flash)

  let spinning = false
  let spin = 0
  let heat = 0
  let recoil = 0
  return {
    group,
    muzzle(out) {
      group.updateWorldMatrix(true, false)
      return group.localToWorld(out.set(0, 0, 5.7))
    },
    kick() {
      recoil = 1
      heat = Math.min(1, heat + 0.18)
      flashMaterial.opacity = 1
      flashMaterial.rotation = Math.random() * 6.28
    },
    setSpinning(value) {
      spinning = value
    },
    update(delta) {
      spin += ((spinning ? 26 : 0) - spin) * Math.min(1, delta * (spinning ? 9 : 2.2))
      barrels.rotation.z += spin * delta
      recoil = Math.max(0, recoil - delta * 14)
      barrels.position.z = 2 - recoil * 0.45
      heat = Math.max(0, heat - delta * 0.55)
      hot.emissiveIntensity = heat * 3.2
      flashMaterial.opacity = Math.max(0, flashMaterial.opacity - delta * 14)
      eye.color.setRGB(1, 0.23 + (spinning ? 0.4 : 0), 0.19)
    },
    dispose() {
      geometries.forEach(geometry => geometry.dispose())
      materials.forEach(material => material.dispose())
    },
  }
}
