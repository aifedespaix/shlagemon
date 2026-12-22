import * as THREE from 'three'

export type ShipKind = 'fighter' | 'mother'
export type MotherVariant = 'cruiser' | 'hive' | 'saucer'

/** Point faible d'un vaisseau mère : seule cette pièce, une fois active, reçoit des dégâts. */
export interface WeakPoint {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  kind: 'light' | 'pod' | 'core' | 'hatch'
  hp: number
  alive: boolean
  baseScale: number
}

/** Tourelle du croiseur : elle charge, puis tire sur un astéroïde. Le tir part vers +Z. */
export interface Turret {
  weak: WeakPoint
  head: THREE.Group
  /** Côté de la coque : -1 bâbord, 1 tribord, 0 sur l'arête. */
  flank: -1 | 0 | 1
}

export interface ShipModel {
  turrets: Turret[]
  weakPoints: WeakPoint[]
  /** Bouclier translucide de la ruche, tant qu'il reste des nacelles. */
  shield?: THREE.Mesh
  /** Coque de la ruche, ouverte quand le bouclier tombe. */
  shell?: THREE.Mesh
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
  turrets: Turret[]
  textures: THREE.Texture[]
  weakPoints: WeakPoint[]
  shield?: THREE.Mesh
  shell?: THREE.Mesh
  group: THREE.Group
  hulls: THREE.Mesh[]
  flashMaterials: THREE.MeshStandardMaterial[]
  spinners: THREE.Object3D[]
  geometries: THREE.BufferGeometry[]
  materials: THREE.Material[]
}

function createBuilder(): Builder {
  return {
    turrets: [],
    textures: [],
    weakPoints: [],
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

function addWeakPoint(builder: Builder, parent: THREE.Object3D, kind: WeakPoint['kind'], radius: number, color: number, hp: number, position: THREE.Vector3): WeakPoint {
  const material = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })
  builder.materials.push(material)
  const mesh = addMesh(builder, parent, new THREE.SphereGeometry(radius, 14, 10), material)
  mesh.position.copy(position)
  const weak: WeakPoint = {
    mesh,
    material,
    kind,
    hp,
    alive: true,
    baseScale: 1,
  }
  builder.weakPoints.push(weak)
  return weak
}

function finish(builder: Builder): ShipModel {
  return {
    turrets: builder.turrets,
    weakPoints: builder.weakPoints,
    shield: builder.shield,
    shell: builder.shell,
    group: builder.group,
    hulls: builder.hulls,
    flashMaterials: builder.flashMaterials,
    spinners: builder.spinners,
    dispose() {
      builder.geometries.forEach(geometry => geometry.dispose())
      builder.materials.forEach(material => material.dispose())
      builder.textures.forEach(texture => texture.dispose())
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
  // Flammes des tuyères : elles donnent le sens du vol d'un coup d'œil.
  const flame = new THREE.MeshBasicMaterial({
    color: 0xFF7A3A,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  })
  b.materials.push(flame)
  for (const side of [-1, 1]) {
    const jet = addMesh(b, b.group, new THREE.ConeGeometry(0.36, 4.4, 8, 1, true), flame, false)
    jet.rotation.x = Math.PI / 2
    jet.position.set(side * 0.55, 0, 5.4)
  }
  // Zone touchable plus large que la carlingue : un chasseur file vite et reste petit à l'écran.
  const target = new THREE.MeshBasicMaterial({ visible: false })
  b.materials.push(target)
  const zone = addMesh(b, b.group, new THREE.SphereGeometry(4.2, 8, 6), target)
  zone.position.z = 1
  b.group.scale.setScalar(2.4)
  return finish(b)
}

/** Blindage du croiseur : plaques, rainures et hublots allumés. La seconde texture porte la lumière propre. */
function createHullTextures(): { map: THREE.CanvasTexture, glow: THREE.CanvasTexture } {
  const size = 512
  const canvases = [0, 1].map(() => {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    return canvas
  })
  const [plates, lights] = canvases.map(canvas => canvas.getContext('2d')!)
  plates.fillStyle = '#77839c'
  plates.fillRect(0, 0, size, size)
  for (let y = 0; y < size;) {
    const height = 16 + Math.floor(Math.random() * 4) * 12
    for (let x = 0; x < size;) {
      const width = 22 + Math.floor(Math.random() * 6) * 14
      const tone = 0.72 + Math.random() * 0.5
      plates.fillStyle = `rgb(${Math.round(112 * tone)},${Math.round(124 * tone)},${Math.round(150 * tone)})`
      plates.fillRect(x + 1, y + 1, width - 2, height - 2)
      plates.fillStyle = 'rgba(255,255,255,0.16)'
      plates.fillRect(x + 1, y + 1, width - 2, 1)
      plates.fillStyle = 'rgba(8,12,24,0.8)'
      plates.fillRect(x, y + height - 1, width, 1)
      plates.fillRect(x + width - 1, y, 1, height)
      if (Math.random() < 0.3) {
        plates.fillStyle = 'rgba(14,20,36,0.75)'
        for (let slot = 0; slot < 4; slot++)
          plates.fillRect(x + 5 + slot * 4, y + 5, 2, Math.max(3, height - 12))
      }
      x += width
    }
    y += height
  }
  // La coque renvoie un peu de sa propre couleur : sans cela elle se perd dans le noir.
  lights.fillStyle = '#000'
  lights.fillRect(0, 0, size, size)
  lights.globalAlpha = 0.6
  lights.drawImage(canvases[0], 0, 0)
  lights.globalAlpha = 1
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const count = 3 + Math.floor(Math.random() * 9)
    lights.fillStyle = Math.random() < 0.75
      ? '#ffe2a8'
      : '#8fe3ff'
    for (let n = 0; n < count; n++) {
      if (Math.random() < 0.8)
        lights.fillRect(x + n * 5, y, 3, 2)
    }
  }
  const [map, glow] = canvases.map((canvas) => {
    const texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    // Les coques extrudées ont des coordonnées en mètres : un motif couvre 26 unités.
    texture.repeat.set(1 / 26, 1 / 26)
    texture.anisotropy = 4
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  })
  return { map, glow }
}

/** Demi-contour du croiseur vu du dessus : distance à l'axe, puis position vers l'avant. */
const CRUISER_OUTLINE: Array<[number, number]> = [
  [0.6, 40],
  [2.6, 33],
  [7.5, 12],
  [15.5, -14],
  [17, -25],
  [11, -31],
]

/** Demi-largeur de la coque à une position donnée vers l'avant. */
function cruiserHalfWidth(forward: number): number {
  for (let i = 1; i < CRUISER_OUTLINE.length; i++) {
    const [x0, y0] = CRUISER_OUTLINE[i - 1]
    const [x1, y1] = CRUISER_OUTLINE[i]
    if (forward <= y0 && forward >= y1)
      return x0 + (x1 - x0) * ((y0 - forward) / (y0 - y1))
  }
  return 0
}

/** Plaque de blindage : le contour du croiseur, réduit, avec des bords biseautés. Le nez pointe vers -Z. */
function cruiserSlab(scale: number, thickness: number, bevel: number, shift = 0): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  const outline = CRUISER_OUTLINE.map(([x, y]) => [x * scale, y * scale + shift])
  shape.moveTo(outline[0][0], outline[0][1])
  outline.slice(1).forEach(([x, y]) => shape.lineTo(x, y))
  outline.slice().reverse().forEach(([x, y]) => shape.lineTo(-x, y))
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 1.2,
    bevelOffset: -bevel * 1.2,
    bevelSegments: 1,
  })
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

/** Croiseur de guerre : coque en fer de lance à étages, tranchée lumineuse, passerelle et tourelles jumelles. */
function buildCruiser(): ShipModel {
  const b = createBuilder()
  const { map, glow } = createHullTextures()
  b.textures.push(map, glow)
  const plating = (tint: number, light: number) => {
    const material = new THREE.MeshStandardMaterial({
      color: tint,
      map,
      emissive: 0xFFFFFF,
      emissiveMap: glow,
      emissiveIntensity: light,
      metalness: 0.55,
      roughness: 0.5,
      flatShading: true,
      // Hors brouillard : il reste net et lisible à distance de combat.
      fog: false,
    })
    b.materials.push(material)
    b.flashMaterials.push(material)
    return material
  }
  const armour = plating(0xDCE4F5, 1.05)
  const under = plating(0x9AA6C2, 0.75)
  const dark = hullMaterial(b, 0x232A3C)
  const livery = hullMaterial(b, 0xA31D2E)
  const strip = glowMaterial(b, 0xFF5468)
  const windows = glowMaterial(b, 0xFFE2A8)
  const engine = glowMaterial(b, 0x8FD8FF)

  // Coque : quille, tranchée lumineuse sur tout le pourtour, puis trois étages de blindage.
  const keel = addMesh(b, b.group, cruiserSlab(0.8, 2.6, 2), under)
  keel.position.y = -5.6
  const lower = addMesh(b, b.group, cruiserSlab(1, 1.2, 1.4), armour)
  lower.position.y = -2.6
  const trench = addMesh(b, b.group, cruiserSlab(0.95, 1.1, 0), dark)
  trench.position.y = 0
  const trenchLight = addMesh(b, b.group, cruiserSlab(0.965, 0.22, 0), strip, false)
  trenchLight.position.y = 0.45
  const upper = addMesh(b, b.group, cruiserSlab(1, 1.2, 1.5), armour)
  upper.position.y = 2.4
  const deck = addMesh(b, b.group, cruiserSlab(0.66, 1, 1), armour)
  deck.position.y = 5.6
  const top = addMesh(b, b.group, cruiserSlab(0.42, 1, 1, -5), under)
  top.position.y = 7.8

  // Livrée rouge : une arête du nez à la passerelle et deux chevrons.
  const spine = addMesh(b, b.group, new THREE.BoxGeometry(1.3, 0.5, 26), livery)
  spine.position.set(0, 7.5, -10)
  spine.rotation.x = 0.01
  for (const side of [-1, 1]) {
    const chevron = addMesh(b, b.group, new THREE.BoxGeometry(1.4, 0.4, 13), livery)
    chevron.position.set(side * 10.2, 5.2, 6)
    chevron.rotation.y = side * -0.3
  }

  // Passerelle à l'arrière : terrasses, cou, pont de commandement et dômes de détection.
  for (const [width, height, depth, y, z] of [
    [13, 2.2, 15, 9.6, 14],
    [9, 2.4, 10, 11.7, 15.5],
    [4, 4.6, 4.6, 14.8, 17],
  ]) {
    const block = addMesh(b, b.group, new THREE.BoxGeometry(width, height, depth), under)
    block.position.set(0, y, z)
  }
  const bridge = addMesh(b, b.group, new THREE.CylinderGeometry(3.1, 3.9, 17, 6), under)
  bridge.rotation.set(0, 0, Math.PI / 2)
  bridge.scale.set(0.55, 1, 0.85)
  bridge.position.set(0, 18, 17)
  for (const offset of [-0.55, 0.35]) {
    const row = addMesh(b, b.group, new THREE.BoxGeometry(14.5, 0.36, 6.4), windows, false)
    row.position.set(0, 18 + offset, 17)
  }
  for (const side of [-1, 1]) {
    const dome = addMesh(b, b.group, new THREE.IcosahedronGeometry(1.7, 1), dark)
    dome.position.set(side * 5.4, 20.8, 17)
    const lamp = addMesh(b, b.group, new THREE.BoxGeometry(0.5, 0.5, 0.5), strip, false)
    lamp.position.set(side * 8.7, 18, 17)
  }
  const mast = addMesh(b, b.group, new THREE.CylinderGeometry(0.12, 0.3, 7, 5), dark)
  mast.position.set(0, 23, 17.5)

  // Moteurs : trois grandes tuyères, quatre petites, et leurs panaches.
  const plume = new THREE.MeshBasicMaterial({
    color: 0x4AA8FF,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false,
  })
  b.materials.push(plume)
  for (const [x, y, radius] of [
    [0, 1, 3.4],
    [-8, 1, 2.8],
    [8, 1, 2.8],
    [-4.2, -3.6, 1.3],
    [4.2, -3.6, 1.3],
    [-4.2, 5.2, 1.3],
    [4.2, 5.2, 1.3],
  ]) {
    const nozzle = addMesh(b, b.group, new THREE.CylinderGeometry(radius * 1.15, radius * 0.85, 4, 12), dark)
    nozzle.rotation.x = Math.PI / 2
    nozzle.position.set(x, y, 32)
    const burner = addMesh(b, b.group, new THREE.CircleGeometry(radius * 0.92, 18), engine, false)
    burner.position.set(x, y, 34.1)
    const jet = addMesh(b, b.group, new THREE.ConeGeometry(radius * 0.85, radius * 6, 14, 1, true), plume, false)
    jet.rotation.x = Math.PI / 2
    jet.position.set(x, y, 34 + radius * 3)
  }

  // Tourelles jumelles : quatre par flanc et deux sur l'arête. La boule d'énergie au bout des canons est le point faible.
  const addTurret = (flank: Turret['flank'], x: number, y: number, z: number, size: number) => {
    const mount = new THREE.Group()
    mount.position.set(x, y, z)
    mount.scale.setScalar(size)
    b.group.add(mount)
    addMesh(b, mount, new THREE.CylinderGeometry(1.7, 2.1, 0.9, 8), dark)
    const head = new THREE.Group()
    head.position.y = 1.2
    mount.add(head)
    const housing = addMesh(b, head, new THREE.BoxGeometry(2.7, 1.5, 3), under)
    housing.position.z = -0.3
    const cap = addMesh(b, head, new THREE.BoxGeometry(1.2, 0.4, 2.4), livery)
    cap.position.set(0, 0.9, -0.4)
    for (const side of [-1, 1]) {
      const barrel = addMesh(b, head, new THREE.CylinderGeometry(0.26, 0.34, 4.4, 8), dark)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(side * 0.7, 0.1, 3)
    }
    const weak = addWeakPoint(b, head, 'light', 1.5, 0x9CFF7A, 1, new THREE.Vector3(0, 0.1, 5.8))
    weak.mesh.visible = false
    b.turrets.push({ weak, head, flank })
  }
  for (const side of [-1, 1] as const) {
    for (const forward of [13, 3, -8, -19])
      addTurret(side, side * cruiserHalfWidth(forward) * 0.8, 5.2, -forward, 0.95)
  }
  addTurret(0, 0, 7.6, -19, 0.85)
  addTurret(0, 0, 10.2, 2.5, 1.05)
  return finish(b)
}

/** Ruche : noyau facetté, couronne de nacelles et pointes. */
function buildHive(): ShipModel {
  const b = createBuilder()
  const shell = hullMaterial(b, 0x4C7A62, 0x0E5A24, 0.55)
  const bone = hullMaterial(b, 0x9DB387, 0x2A3A10, 0.3)
  const shellMesh = addMesh(b, b.group, new THREE.IcosahedronGeometry(13, 1), shell)
  b.shell = shellMesh
  const ring = new THREE.Group()
  b.group.add(ring)
  b.spinners.push(ring)
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    const y = Math.sin(i * 1.7) * 3
    const spike = addMesh(b, ring, new THREE.ConeGeometry(1.5, 9, 6), shell)
    spike.position.set(Math.cos(angle) * 28, y, Math.sin(angle) * 28)
    spike.rotation.z = -Math.PI / 2
    spike.rotation.y = -angle
    if (i % 2 === 0) {
      // Générateurs du bouclier : lumineux, à casser un par un.
      addWeakPoint(b, ring, 'pod', 4.4, 0x39E6FF, 2, new THREE.Vector3(Math.cos(angle) * 22, y, Math.sin(angle) * 22))
    }
    else {
      const pod = addMesh(b, ring, new THREE.SphereGeometry(4.2, 10, 8), bone)
      pod.position.set(Math.cos(angle) * 22, y, Math.sin(angle) * 22)
    }
  }
  // Bouclier d'énergie autour de la coque, noyau visible quand la coque s'ouvre.
  const shieldMaterial = new THREE.MeshBasicMaterial({
    color: 0x4FE0FF,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  })
  shieldMaterial.toneMapped = false
  b.materials.push(shieldMaterial)
  b.geometries.push(new THREE.SphereGeometry(18, 24, 16))
  const shield = new THREE.Mesh(b.geometries[b.geometries.length - 1], shieldMaterial)
  b.group.add(shield)
  b.shield = shield
  addWeakPoint(b, b.group, 'core', 6, 0x7CFF5A, 4, new THREE.Vector3(0, 0, 0))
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
  // Trappes du réacteur sur le pourtour : elles s'ouvrent à tour de rôle, c'est le point faible.
  for (const [x, z] of [
    [24, 0],
    [-24, 0],
    [0, 24],
    [0, -24],
  ]) {
    const hatch = addWeakPoint(b, b.group, 'hatch', 3.6, 0x2A3A30, 1, new THREE.Vector3(x, 0.8, z))
    hatch.mesh.scale.y = 0.55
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
