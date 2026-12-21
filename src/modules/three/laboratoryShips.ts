import * as THREE from 'three'

export type ShipKind = 'fighter' | 'mother'
export type MotherVariant = 'cruiser' | 'hive' | 'saucer'

export interface ShipModel {
  group: THREE.Group
  /** Pièces touchables par un tir. */
  hulls: THREE.Mesh[]
  /** Matières à faire flasher quand le vaisseau est touché. */
  flashMaterials: THREE.MeshStandardMaterial[]
  /** Éléments qui tournent (anneaux, nacelles). */
  spinners: THREE.Object3D[]
  dispose: () => void
}

interface Builder {
  group: THREE.Group
  hulls: THREE.Mesh[]
  flashMaterials: THREE.MeshStandardMaterial[]
  spinners: THREE.Object3D[]
  geometries: THREE.BufferGeometry[]
  materials: THREE.Material[]
}

function createBuilder(): Builder {
  return {
    group: new THREE.Group(),
    hulls: [],
    flashMaterials: [],
    spinners: [],
    geometries: [],
    materials: [],
  }
}

function hullMaterial(builder: Builder, color: number, emissiveColor = 0x000000, emissiveStrength = 0) {
  // Les coques s'éclairent un peu d'elles-mêmes : sans cela elles se perdent dans le noir.
  const selfLit = emissiveStrength < 0.5
  const emissive = selfLit ? color : emissiveColor
  const emissiveIntensity = selfLit ? 0.5 : emissiveStrength
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.75,
    roughness: 0.38,
    emissive,
    emissiveIntensity,
    flatShading: true,
  })
  builder.materials.push(material)
  builder.flashMaterials.push(material)
  return material
}

function glowMaterial(builder: Builder, color: number) {
  const material = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })
  builder.materials.push(material)
  return material
}

function addMesh(builder: Builder, parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, hull = true) {
  builder.geometries.push(geometry)
  const mesh = new THREE.Mesh(geometry, material)
  parent.add(mesh)
  if (hull)
    builder.hulls.push(mesh)
  return mesh
}

function finish(builder: Builder): ShipModel {
  return {
    group: builder.group,
    hulls: builder.hulls,
    flashMaterials: builder.flashMaterials,
    spinners: builder.spinners,
    dispose() {
      builder.geometries.forEach(geometry => geometry.dispose())
      builder.materials.forEach(material => material.dispose())
    },
  }
}

/** Chasseur : fuselage effilé, deux ailes en flèche et deux tuyères rouges. Le nez pointe vers -Z. */
function buildFighter(): ShipModel {
  const b = createBuilder()
  const steel = hullMaterial(b, 0x9AA5BC, 0x3A1010, 0.3)
  const red = glowMaterial(b, 0xFF3B2F)
  const nose = addMesh(b, b.group, new THREE.ConeGeometry(0.7, 4.2, 6), steel)
  nose.rotation.x = -Math.PI / 2
  nose.position.z = -1.4
  const body = addMesh(b, b.group, new THREE.CylinderGeometry(0.7, 0.9, 2.6, 6), steel)
  body.rotation.x = Math.PI / 2
  body.position.z = 1.9
  for (const side of [-1, 1]) {
    const wingShape = new THREE.Shape()
    wingShape.moveTo(0, 0)
    wingShape.lineTo(side * 3.6, 2.6)
    wingShape.lineTo(side * 3.4, 3.8)
    wingShape.lineTo(0, 2.6)
    wingShape.closePath()
    const wing = addMesh(b, b.group, new THREE.ExtrudeGeometry(wingShape, { depth: 0.18, bevelEnabled: false }), steel)
    wing.rotation.x = Math.PI / 2
    wing.position.set(0, 0, 0.6)
    const engine = addMesh(b, b.group, new THREE.SphereGeometry(0.42, 8, 6), red, false)
    engine.position.set(side * 0.55, 0, 3.3)
    const tip = addMesh(b, b.group, new THREE.SphereGeometry(0.2, 6, 4), red, false)
    tip.position.set(side * 3.5, 0.1, 3.2)
  }
  b.group.scale.setScalar(2.4)
  return finish(b)
}

/** Croiseur triangulaire : grand coin aplati, passerelle et trois moteurs. */
function buildCruiser(): ShipModel {
  const b = createBuilder()
  const steel = hullMaterial(b, 0x8792AA, 0x1A2438, 0.35)
  const dark = hullMaterial(b, 0x232A39, 0x000000, 0)
  const lights = glowMaterial(b, 0xFFB35A)
  const engines = glowMaterial(b, 0x5AC8FF)
  const wedge = addMesh(b, b.group, new THREE.ConeGeometry(1, 1, 3), steel)
  wedge.rotation.x = -Math.PI / 2
  wedge.rotation.z = Math.PI
  wedge.scale.set(34, 62, 12)
  wedge.position.z = -3
  const deck = addMesh(b, b.group, new THREE.BoxGeometry(14, 3.2, 26), dark)
  deck.position.set(0, 3.6, 14)
  const bridge = addMesh(b, b.group, new THREE.BoxGeometry(5, 4.4, 7), steel)
  bridge.position.set(0, 7, 18)
  const window = addMesh(b, b.group, new THREE.BoxGeometry(4.2, 0.5, 0.2), lights, false)
  window.position.set(0, 7.6, 14.4)
  for (let i = 0; i < 9; i++) {
    for (const side of [-1, 1]) {
      const light = addMesh(b, b.group, new THREE.BoxGeometry(0.6, 0.3, 0.6), lights, false)
      light.position.set(side * (3 + i * 1.2), 2.2, -8 + i * 3.5)
    }
  }
  for (const x of [-9, 0, 9]) {
    const exhaust = addMesh(b, b.group, new THREE.CylinderGeometry(2.1, 2.5, 3, 10), dark)
    exhaust.rotation.x = Math.PI / 2
    exhaust.position.set(x, 0.5, 29)
    const flame = addMesh(b, b.group, new THREE.SphereGeometry(2, 10, 8), engines, false)
    flame.position.set(x, 0.5, 31)
    flame.scale.z = 1.8
  }
  return finish(b)
}

/** Ruche : noyau facetté, couronne de nacelles et pointes. */
function buildHive(): ShipModel {
  const b = createBuilder()
  const shell = hullMaterial(b, 0x4C7A62, 0x0E5A24, 0.55)
  const bone = hullMaterial(b, 0x9DB387, 0x2A3A10, 0.3)
  const eye = glowMaterial(b, 0x7CFF5A)
  addMesh(b, b.group, new THREE.IcosahedronGeometry(13, 1), shell)
  const ring = new THREE.Group()
  b.group.add(ring)
  b.spinners.push(ring)
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    const pod = addMesh(b, ring, new THREE.SphereGeometry(4.2, 10, 8), bone)
    pod.position.set(Math.cos(angle) * 22, Math.sin(i * 1.7) * 3, Math.sin(angle) * 22)
    const spike = addMesh(b, ring, new THREE.ConeGeometry(1.5, 9, 6), shell)
    spike.position.set(Math.cos(angle) * 28, Math.sin(i * 1.7) * 3, Math.sin(angle) * 28)
    spike.rotation.z = -Math.PI / 2
    spike.rotation.y = -angle
    const glow = addMesh(b, ring, new THREE.SphereGeometry(1.1, 6, 4), eye, false)
    glow.position.set(Math.cos(angle) * 22, Math.sin(i * 1.7) * 3 + 4, Math.sin(angle) * 22)
  }
  const core = addMesh(b, b.group, new THREE.SphereGeometry(4, 12, 10), eye, false)
  core.position.z = -12
  return finish(b)
}

/** Soucoupe : disque, dôme et anneau de feux qui tourne. */
function buildSaucer(): ShipModel {
  const b = createBuilder()
  const hull = hullMaterial(b, 0x8A93A8, 0x0A1A30, 0.25)
  const glass = hullMaterial(b, 0x7AD7FF, 0x2AA0FF, 0.7)
  const lights = glowMaterial(b, 0xFFE27A)
  const disc = addMesh(b, b.group, new THREE.SphereGeometry(1, 28, 12), hull)
  disc.scale.set(26, 4.4, 26)
  const dome = addMesh(b, b.group, new THREE.SphereGeometry(8, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass)
  dome.position.y = 2.6
  const underside = addMesh(b, b.group, new THREE.CylinderGeometry(6, 9, 3, 16), hull)
  underside.position.y = -4
  const ring = new THREE.Group()
  b.group.add(ring)
  b.spinners.push(ring)
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2
    const light = addMesh(b, ring, new THREE.SphereGeometry(0.9, 6, 4), lights, false)
    light.position.set(Math.cos(angle) * 23.5, 0, Math.sin(angle) * 23.5)
  }
  b.group.rotation.x = 0.12
  return finish(b)
}

/**
 * Construit le modèle d'un vaisseau. Le nez pointe vers -Z, les matières sont à
 * libérer avec `dispose`.
 *
 * @param kind - Chasseur ou vaisseau mère.
 * @param variant - Modèle du vaisseau mère.
 */
export function buildShip(kind: ShipKind, variant: MotherVariant = 'cruiser'): ShipModel {
  if (kind === 'fighter')
    return buildFighter()
  if (variant === 'hive')
    return buildHive()
  if (variant === 'saucer')
    return buildSaucer()
  return buildCruiser()
}
