import type { AsteroidType } from './laboratoryScene'
import * as THREE from 'three'

/** Façon dont un astéroïde meurt : tirée au hasard, orientée par l'arme et par le type d'astéroïde. */
export type DeathStyle = 'shatter' | 'crumple' | 'slice' | 'vapor' | 'swell'
/** Ce qui a détruit l'astéroïde. */
export type DeathCause = 'laser' | 'auto' | 'chain' | 'nuke' | 'hole'

/** Dosage d'une explosion : chaque facteur vaut 1 pour une explosion ordinaire. */
export interface ExplosionMix {
  fire?: number
  debris?: number
  sparks?: number
  shock?: number
}

/** Nombre de destructions animées en même temps ; au-delà, l'explosion ordinaire suffit. */
const GHOST_COUNT = 8

const DURATIONS: Record<DeathStyle, number> = {
  shatter: 0,
  crumple: 0.42,
  slice: 0.95,
  vapor: 0.55,
  swell: 0.24,
}

const STYLES_BY_CAUSE: Record<DeathCause, DeathStyle[]> = {
  laser: [
    'shatter',
    'shatter',
    'crumple',
    'slice',
    'slice',
    'vapor',
  ],
  auto: [
    'shatter',
    'shatter',
    'shatter',
    'crumple',
    'vapor',
  ],
  chain: ['shatter', 'swell'],
  nuke: ['vapor', 'vapor', 'shatter'],
  hole: ['crumple'],
}

/** Choisit une mort selon l'arme et le type d'astéroïde. */
export function pickDeathStyle(cause: DeathCause, type: AsteroidType, random = Math.random): DeathStyle {
  if (cause === 'hole')
    return 'crumple'
  if (type === 'volatile')
    return 'swell'
  // L'anneau du Taurus ne se coupe pas en deux proprement : il implose.
  if (type === 'relic')
    return 'crumple'
  const styles = STYLES_BY_CAUSE[cause]
  return styles[Math.min(styles.length - 1, Math.floor(random() * styles.length))]
}

interface Half {
  rock: THREE.BufferGeometry
  cap: THREE.BufferGeometry
}

/** Coupe une forme en deux par le plan x = 0 : la roche d'un côté, la tranche en fusion à plat. */
function cutGeometry(source: THREE.BufferGeometry): [Half, Half] {
  const flat = source.index
    ? source.toNonIndexed()
    : source.clone()
  const position = flat.attributes.position
  const normal = flat.attributes.normal
  const uv = flat.attributes.uv
  const build = (side: -1 | 1): Half => {
    const points: number[] = []
    const capPoints: number[] = []
    const normals: number[] = []
    const uvs: number[] = []
    for (let i = 0; i < position.count; i += 3) {
      const centre = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3
      if (centre * side <= 0)
        continue
      for (let k = i; k < i + 3; k++) {
        const x = side * Math.max(0, position.getX(k) * side)
        points.push(x, position.getY(k), position.getZ(k))
        capPoints.push(0, position.getY(k), position.getZ(k))
        normals.push(normal.getX(k), normal.getY(k), normal.getZ(k))
        uvs.push(uv.getX(k), uv.getY(k))
      }
    }
    const rock = new THREE.BufferGeometry()
    rock.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    rock.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    rock.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    const cap = new THREE.BufferGeometry()
    cap.setAttribute('position', new THREE.Float32BufferAttribute(capPoints, 3))
    return { rock, cap }
  }
  const halves: [Half, Half] = [
    build(-1),
    build(1),
  ]
  flat.dispose()
  return halves
}

interface Ghost {
  group: THREE.Group
  whole: THREE.Mesh
  halves: Array<{ pivot: THREE.Group, rock: THREE.Mesh, cap: THREE.Mesh }>
  material: THREE.MeshStandardMaterial
  capMaterial: THREE.MeshBasicMaterial
  busy: boolean
  style: DeathStyle
  type: AsteroidType
  age: number
  size: number
  drift: number
  glow: number
  phase: number
  axis: THREE.Vector3
}

export interface DeathSource {
  core: THREE.Mesh
  group: THREE.Group
  type: AsteroidType
  scale: number
}

export interface DeathAnimator {
  /** Lance l'animation. Le corps d'origine peut être recyclé dès le retour de l'appel. */
  play: (source: DeathSource, style: DeathStyle, sizeFactor?: number) => void
  update: (delta: number) => void
  dispose: () => void
}

/**
 * Anime la destruction des astéroïdes. Tout est préparé d'avance (formes coupées, matériaux,
 * réserve fixe d'objets) : un tir ne crée ni forme ni matériau, donc pas de saccade.
 */
export function createDeathAnimator(options: {
  scene: THREE.Scene
  sliceable: THREE.BufferGeometry[]
  template: THREE.MeshStandardMaterial
  explode: (position: THREE.Vector3, type: AsteroidType, size: number, mix?: ExplosionMix) => void
  forwardSpeed: number
}): DeathAnimator {
  const { scene, sliceable, template, explode, forwardSpeed } = options
  const cuts = new Map<THREE.BufferGeometry, [Half, Half]>()
  sliceable.forEach(geometry => cuts.set(geometry, cutGeometry(geometry)))
  const firstCut = cuts.get(sliceable[0])!

  const ghosts: Ghost[] = Array.from({ length: GHOST_COUNT }, () => {
    const material = template.clone()
    const capMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, side: THREE.DoubleSide, fog: false })
    capMaterial.toneMapped = false
    const group = new THREE.Group()
    group.visible = false
    const whole = new THREE.Mesh(sliceable[0], material)
    group.add(whole)
    const halves = firstCut.map((half) => {
      const pivot = new THREE.Group()
      const rock = new THREE.Mesh(half.rock, material)
      const cap = new THREE.Mesh(half.cap, capMaterial)
      pivot.add(rock, cap)
      group.add(pivot)
      return { pivot, rock, cap }
    })
    scene.add(group)
    return {
      group,
      whole,
      halves,
      material,
      capMaterial,
      busy: false,
      style: 'shatter',
      type: 'rock',
      age: 0,
      size: 1,
      drift: 0,
      glow: 0,
      phase: 0,
      axis: new THREE.Vector3(),
    }
  })

  const hot = new THREE.Color(0xFFF2C0)
  const cold = new THREE.Color(0x7A1404)
  const point = new THREE.Vector3()

  function play(source: DeathSource, style: DeathStyle, sizeFactor = 1) {
    const size = source.scale * sizeFactor
    const cut = cuts.get(source.core.geometry)
    const usable = style === 'slice' && !cut
      ? 'shatter'
      : style
    const ghost = usable === 'shatter'
      ? undefined
      : ghosts.find(candidate => !candidate.busy)
    if (!ghost) {
      explode(source.group.position.clone(), source.type, size)
      return
    }
    const from = source.core.material as THREE.MeshStandardMaterial
    ghost.material.copy(from)
    ghost.busy = true
    ghost.style = usable
    ghost.type = source.type
    ghost.age = 0
    ghost.size = source.group.scale.x
    ghost.drift = forwardSpeed * 0.6
    ghost.glow = from.emissiveIntensity
    ghost.phase = Math.random() * 6.28
    ghost.group.visible = true
    ghost.group.position.copy(source.group.position)
    ghost.group.quaternion.copy(source.group.quaternion).multiply(source.core.quaternion)
    ghost.group.scale.setScalar(ghost.size)
    const sliced = usable === 'slice'
    ghost.whole.visible = !sliced
    ghost.whole.geometry = source.core.geometry
    ghost.halves.forEach((half, index) => {
      half.pivot.visible = sliced
      half.pivot.position.set(0, 0, 0)
      half.pivot.rotation.set(0, 0, 0)
      half.pivot.scale.setScalar(1)
      if (cut) {
        half.rock.geometry = cut[index].rock
        half.cap.geometry = cut[index].cap
      }
    })
    if (sliced) {
      // Coupe orientée face au joueur : on voit les deux moitiés s'écarter.
      ghost.group.rotation.set(THREE.MathUtils.randFloatSpread(0.8), THREE.MathUtils.randFloatSpread(0.9), Math.random() * 6.28)
      ghost.axis.set(THREE.MathUtils.randFloatSpread(2), THREE.MathUtils.randFloatSpread(2), THREE.MathUtils.randFloat(1, 2.4))
      explode(source.group.position.clone(), source.type, size * 0.6, { fire: 0.6, debris: 0.4, shock: 0 })
    }
    else if (usable === 'vapor') {
      explode(source.group.position.clone(), source.type, size, {
        fire: 0.35,
        debris: 0,
        sparks: 2,
        shock: 0,
      })
    }
  }

  function finish(ghost: Ghost) {
    ghost.busy = false
    ghost.group.visible = false
    const size = ghost.size
    if (ghost.style === 'crumple') {
      explode(ghost.group.position.clone(), ghost.type, size * 1.1, {
        fire: 0.9,
        debris: 0.7,
        sparks: 1.4,
        shock: 1.3,
      })
    }
    else if (ghost.style === 'swell') {
      explode(ghost.group.position.clone(), ghost.type, size * 1.5)
    }
    else if (ghost.style === 'slice') {
      for (const half of ghost.halves)
        explode(half.pivot.getWorldPosition(point).clone(), ghost.type, size * 0.4, { debris: 0.4, sparks: 0.5, shock: 0 })
    }
  }

  function update(delta: number) {
    for (const ghost of ghosts) {
      if (!ghost.busy)
        continue
      ghost.age += delta
      const t = Math.min(1, ghost.age / DURATIONS[ghost.style])
      ghost.group.position.z += ghost.drift * delta
      if (ghost.style === 'crumple') {
        // Il se recroqueville : chaque axe cède à son tour, avec des à-coups, puis tout lâche.
        const squeeze = 1 - t ** 2.2 * 0.92
        const wobble = (offset: number) => 1 + Math.sin(ghost.age * 46 + ghost.phase + offset) * 0.28 * t
        ghost.group.scale.set(
          ghost.size * squeeze * wobble(0),
          ghost.size * squeeze * wobble(2.1),
          ghost.size * squeeze * wobble(4.2),
        )
        ghost.group.rotation.z += delta * (2 + t * 14)
        ghost.material.emissiveIntensity = ghost.glow + t * t * 3.2
      }
      else if (ghost.style === 'swell') {
        ghost.group.scale.setScalar(ghost.size * (1 + t * 0.4 + Math.sin(ghost.age * 90) * 0.04))
        ghost.material.emissiveIntensity = ghost.glow + t * 5
      }
      else if (ghost.style === 'vapor') {
        // Chauffé à blanc, puis il s'évapore.
        const fade = Math.max(0, (t - 0.35) / 0.65)
        ghost.group.scale.setScalar(Math.max(0.001, ghost.size * (1 + Math.min(t, 0.35) * 0.4) * (1 - fade ** 1.6)))
        ghost.group.rotation.y += delta * 5
        ghost.material.emissiveIntensity = ghost.glow + Math.min(1, t / 0.3) * 4
      }
      else {
        const open = 1 - (1 - t) ** 2
        const vanish = Math.max(0.001, 1 - Math.max(0, (t - 0.75) / 0.25))
        ghost.halves.forEach((half, index) => {
          const side = index === 0
            ? -1
            : 1
          half.pivot.position.x = side * open * 1.5
          half.pivot.rotation.set(ghost.axis.x * open * side, ghost.axis.z * open * side, ghost.axis.y * open)
          half.pivot.scale.setScalar(vanish)
        })
        ghost.capMaterial.color.lerpColors(hot, cold, Math.min(1, t * 1.3)).multiplyScalar(1.6 - t)
      }
      if (t >= 1)
        finish(ghost)
    }
  }

  return {
    play,
    update,
    dispose() {
      ghosts.forEach((ghost) => {
        scene.remove(ghost.group)
        ghost.material.dispose()
        ghost.capMaterial.dispose()
      })
      cuts.forEach(halves => halves.forEach((half) => {
        half.rock.dispose()
        half.cap.dispose()
      }))
    },
  }
}
