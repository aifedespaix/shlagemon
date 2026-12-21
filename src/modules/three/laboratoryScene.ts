import type { MotherVariant, ShipKind, ShipModel } from './laboratoryShips'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { isAutoTarget } from '~/utils/laboratoryRun'
import { buildShip } from './laboratoryShips'

const STAR_COUNT = 1800
const STAR_SPREAD = 320
const STAR_DEPTH = 520
const STAR_SPEED = 72
const PLANET_COUNT = 56
const PLANET_SPREAD_X = 120
const PLANET_SPREAD_Y = 90
const PLANET_DEPTH = 560
const FORWARD_SPEED = 60
const LASER_LIFETIME = 0.4
const LASER_TRAVEL_DURATION = 0.25
const LASER_RADIUS_SCALE = 0.34
const LASER_LIGHT_INTENSITY = 3.6
const LASER_LIGHT_DISTANCE = 28

const ROCK_SCALE_MIN = 2.0
const ROCK_SCALE_MAX = 7.2
const RELIC_SCALE_MIN = 4.5
const RELIC_SCALE_MAX = 9.5
const ASTEROID_SCALE_MIN = ROCK_SCALE_MIN
const ASTEROID_SCALE_MAX = RELIC_SCALE_MAX
const ASTEROID_REWARD_MAX_MULTIPLIER = 5
/** Probabilité qu'un astéroïde réapparaisse en relique (Taurus). */
const RELIC_CHANCE = 0.06
/** Idem quand la jauge de recherche est pleine : la relique attendue se laisse désirer moins longtemps. */
const RELIC_CHANCE_READY = 0.22
const GOLDEN_CHANCE = 0.08
const VOLATILE_CHANCE = 0.05
const GOLDEN_SCALE_MIN = 1.5
const GOLDEN_SCALE_MAX = 2.3
const GOLDEN_SPEED_BONUS = 22
/** Rayon (unités de scène) dans lequel un astéroïde volatil entraîne ses voisins. */
const VOLATILE_CHAIN_RADIUS = 38
const VOLATILE_CHAIN_MAX = 3
const EXPLOSION_DURATION = 0.25
const EXPLOSION_MIN_SCALE = 1.6
const EXPLOSION_MAX_SCALE = 3.4
const EXPLOSION_INITIAL_OPACITY = 0.9
const EXPLOSION_ROTATION_SPEED_MIN = 1.2
const EXPLOSION_ROTATION_SPEED_MAX = 2.8

interface LaboratorySceneHandle {
  cleanup: () => void
  shoot: (ndcX: number, ndcY: number) => LaboratoryShotResult | null
  /** Rend les reliques plus fréquentes tant que la jauge de recherche est pleine. */
  setRelicBoost: (enabled: boolean) => void
  /** Bombe du tireur auto : détruit jusqu'à `count` astéroïdes visibles, jamais une relique. */
  /** Vrai si le point visé (coordonnées normalisées) est sur un astéroïde : assistance à la visée. */
  probe: (ndcX: number, ndcY: number) => boolean
  /** Signal fermé : plus aucun Taurus (ceux à l'écran explosent). */
  setRelicSuppressed: (suppressed: boolean) => void
  /** Oriente les canons et incline le vaisseau vers le point visé (coordonnées normalisées). */
  aim: (ndcX: number, ndcY: number) => void
  /** Cible visible la plus proche d'un point (coordonnées normalisées) dans un rayon : assistance au tir tactile. */
  nearest: (ndcX: number, ndcY: number, radius: number) => { x: number, y: number, type: AsteroidType } | null
  /** `avoid` : point visé (coordonnées normalisées), les astéroïdes proches de ce point sont épargnés. */
  autoBomb: (count: number, avoid?: { x: number, y: number } | null) => Array<{ type: AsteroidType, rewardMultiplier: number }>
  /** Reçoit à chaque image la position écran (-1..1) et la distance du Taurus le plus proche, ou null. */
  onRelicMarker: (listener: ((marker: LaboratoryRelicMarker | null) => void) | null) => void
  /** Bombe nucléaire : souffle autour de la visée puis onde vers le côté le plus étoilé du ciel. */
  /** Reçoit le début et la fin des événements (escadrille, vaisseau mère, tempête, ceinture dense). */
  onEvent: (listener: ((event: LaboratoryEvent) => void) | null) => void
  /** Autorise ou suspend le tirage d'événements (suspendu pendant les vagues et dialogues). */
  setEventsEnabled: (enabled: boolean) => void
  /** Déclenche un événement tout de suite (tests, réglages). */
  triggerEvent: (kind: LaboratoryEventKind, variant?: MotherVariant) => void
  nuke: (ndcX: number, ndcY: number) => LaboratoryNukeResult
  /** Mini trou noir à la visée : aspire les astéroïdes puis s'effondre ; `onEnd` reçoit les victimes. */
  blackHole: (ndcX: number, ndcY: number, onEnd: (kills: LaboratoryKill[]) => void) => void
}

/** Événements du champ : chacun a sa musique et ses sons dans le jeu. */
export type LaboratoryEventKind = 'squadron' | 'mother' | 'storm' | 'belt'

export interface LaboratoryEvent {
  kind: LaboratoryEventKind
  phase: 'start' | 'end'
  /** Modèle du vaisseau mère. */
  variant?: MotherVariant
  /** Fin d'un vaisseau mère : détruit (sinon il s'est enfui). */
  destroyed?: boolean
}

export interface LaboratoryShipHit {
  kind: ShipKind
  variant?: MotherVariant
  destroyed: boolean
  /** Part de coque restante, de 0 à 1. */
  hullRatio: number
}

export interface LaboratoryKill {
  type: AsteroidType
  rewardMultiplier: number
}

export interface LaboratoryRelicMarker {
  x: number
  y: number
  distance: number
}

export interface LaboratoryNukeResult {
  kills: LaboratoryKill[]
  /** Côté balayé par l'onde : -1 gauche, 1 droite. */
  side: -1 | 1
}

export type AsteroidType = 'rock' | 'relic' | 'golden' | 'volatile'

export interface LaboratoryShotResult {
  type: AsteroidType
  rewardMultiplier: number
  /** Astéroïdes entraînés par une explosion volatile. */
  chain: Array<{ type: AsteroidType, rewardMultiplier: number }>
  /** Présent quand le tir a touché un vaisseau (le `type` est alors sans objet). */
  ship?: LaboratoryShipHit
}

/** Ciel de voie lactée : bande colorée, nébuleuses, poussières et étoiles (équirectangulaire). */
function createMilkyWayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const x = c.getContext('2d')!
  const bg = x.createLinearGradient(0, 0, 0, 1024)
  bg.addColorStop(0, '#02030a')
  bg.addColorStop(0.5, '#05071a')
  bg.addColorStop(1, '#02030a')
  x.fillStyle = bg
  x.fillRect(0, 0, 2048, 1024)
  const phase = Math.random() * 6.28
  const centreY = (px: number) => 512 + 170 * Math.sin(px / 2048 * 6.2832 + phase)
  const blob = (px: number, py: number, r: number, col: string, a: number) => {
    const g = x.createRadialGradient(px, py, 0, px, py, r)
    g.addColorStop(0, `rgba(${col},${a})`)
    g.addColorStop(1, `rgba(${col},0)`)
    x.fillStyle = g
    x.fillRect(px - r, py - r, r * 2, r * 2)
  }
  const palette = [
    '255,190,120',
    '255,120,170',
    '110,170,255',
    '140,90,255',
    '90,220,210',
  ]
  for (let i = 0; i < 2200; i++) {
    const px = Math.random() * 2048
    const spread = (Math.random() + Math.random() - 1) * 120
    blob(px, centreY(px) + spread, 30 + Math.random() * 90, palette[Math.floor(Math.random() ** 1.6 * palette.length)], 0.05 + Math.random() * 0.05)
  }
  for (let i = 0; i < 600; i++) {
    const px = Math.random() * 2048
    blob(px, centreY(px) + (Math.random() - 0.5) * 90, 8 + Math.random() * 40, '255,235,210', 0.06)
  }
  for (let i = 0; i < 140; i++) {
    const px = Math.random() * 2048
    blob(px, centreY(px) + (Math.random() - 0.5) * 70, 15 + Math.random() * 60, '2,3,10', 0.35)
  }
  for (let i = 0; i < 5500; i++) {
    const px = Math.random() * 2048
    const near = Math.random() < 0.6
    const py = near
      ? centreY(px) + (Math.random() + Math.random() - 1) * 220
      : Math.random() * 1024
    x.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.75})`
    const size = Math.random() < 0.03
      ? 2.4
      : Math.random() < 0.2
        ? 1.5
        : 1
    x.fillRect(px, py, size, size)
  }
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

interface PlanetBody {
  group: THREE.Group
  core: THREE.Mesh
  ring?: THREE.Mesh
  ringSpin?: THREE.Vector3
  speed: number
  rotation: THREE.Vector3
  type: AsteroidType
  scale: number
  rewardMultiplier: number
}

interface LaserShot {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  ttl: number
  light: THREE.PointLight
  origin: THREE.Vector3
  direction: THREE.Vector3
  distance: number
  travelled: number
  elapsed: number
  hasReachedTarget: boolean
}

interface ExplosionEffect {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  elapsed: number
  duration: number
  rotationSpeed: THREE.Vector3
  startScale: number
  endScale: number
}

function randomSpread(range: number) {
  return THREE.MathUtils.randFloatSpread(range)
}

function randomPlanetColour(type: AsteroidType) {
  if (type === 'golden')
    return new THREE.Color(0xFFC619)
  if (type === 'volatile')
    return new THREE.Color(0xE5342B)
  if (type === 'relic') {
    const color = new THREE.Color()
    color.setHSL(0.12 + Math.random() * 0.04, 0.72, 0.65)
    return color
  }
  const color = new THREE.Color()
  color.setHSL(THREE.MathUtils.randFloat(0, 1), THREE.MathUtils.randFloat(0.35, 0.6), THREE.MathUtils.randFloat(0.32, 0.55))
  return color
}

function computeRewardMultiplier(scale: number) {
  if (!Number.isFinite(scale))
    return 1

  const clampedScale = THREE.MathUtils.clamp(scale, ASTEROID_SCALE_MIN, ASTEROID_SCALE_MAX)
  const normalizedScale = (clampedScale - ASTEROID_SCALE_MIN) / (ASTEROID_SCALE_MAX - ASTEROID_SCALE_MIN)
  const inverted = 1 - normalizedScale
  const multiplier = 1 + Math.round(inverted * (ASTEROID_REWARD_MAX_MULTIPLIER - 1))
  return THREE.MathUtils.clamp(multiplier, 1, ASTEROID_REWARD_MAX_MULTIPLIER)
}

export function createLaboratoryScene(container: HTMLElement): LaboratorySceneHandle {
  const cleanupCallbacks: Array<() => void> = []

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03040D)
  // Brume bleutée assortie au ciel : les astéroïdes lointains se fondent dedans au lieu de former des taches noires.
  scene.fog = new THREE.FogExp2(0x0C1124, 0.0062)

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2600)
  camera.position.set(0, 0, 0)
  camera.lookAt(new THREE.Vector3(0, 0, -10))
  scene.add(camera)

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  // Plafonné à 2 : au-delà, le coût GPU explose sur mobile pour un gain visuel imperceptible.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  container.appendChild(renderer.domElement)

  const composer = new EffectComposer(renderer)
  const renderPass = new RenderPass(scene, camera)
  composer.addPass(renderPass)
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 1.25, 0.68, 0.38)
  composer.addPass(bloomPass)

  const hemiLight = new THREE.HemisphereLight(0x5870FF, 0x060606, 0.55)
  scene.add(hemiLight)

  const keyLight = new THREE.DirectionalLight(0xFFFFFF, 1.1)
  keyLight.position.set(18, 14, 22)
  keyLight.castShadow = true
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(0x60A5FA, 0.75)
  rimLight.position.set(-12, -6, -4)
  scene.add(rimLight)

  const starPositions = new Float32Array(STAR_COUNT * 3)
  for (let i = 0; i < STAR_COUNT; i++) {
    const idx = i * 3
    starPositions[idx] = randomSpread(STAR_SPREAD)
    starPositions[idx + 1] = randomSpread(STAR_SPREAD)
    starPositions[idx + 2] = -(Math.random() * STAR_DEPTH + 40)
  }

  const starGeometry = new THREE.BufferGeometry()
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
  const starMaterial = new THREE.PointsMaterial({
    color: 0xBBDFFF,
    size: 2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const starField = new THREE.Points(starGeometry, starMaterial)
  scene.add(starField)

  cleanupCallbacks.push(() => {
    scene.remove(starField)
    starGeometry.dispose()
    starMaterial.dispose()
  })

  // Voie lactée fixe : le ciel suit le vaisseau, comme à l'infini.
  const skyTexture = createMilkyWayTexture()
  const skyMaterial = new THREE.MeshBasicMaterial({
    map: skyTexture,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    color: 0x6E6E6E,
  })
  const skyGeometry = new THREE.SphereGeometry(2100, 48, 32)
  const skyMesh = new THREE.Mesh(skyGeometry, skyMaterial)
  skyMesh.rotation.set(0.3, 1.2, 0.1)
  skyMesh.renderOrder = -10
  scene.add(skyMesh)

  // Traînées d'étoiles très proches : la sensation d'avancer.
  const STREAK_COUNT = 520
  const streakBase: Array<[number, number, number]> = []
  for (let i = 0; i < STREAK_COUNT; i++) {
    streakBase.push([
      randomSpread(340),
      randomSpread(200),
      -Math.random() * 440 + 20,
    ])
  }
  const streakPositions = new Float32Array(STREAK_COUNT * 6)
  const streakGeometry = new THREE.BufferGeometry()
  streakGeometry.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3))
  const streakMaterial = new THREE.LineBasicMaterial({
    color: 0xA9BCFF,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
  const streaks = new THREE.LineSegments(streakGeometry, streakMaterial)
  streaks.frustumCulled = false
  scene.add(streaks)
  cleanupCallbacks.push(() => {
    scene.remove(skyMesh)
    scene.remove(streaks)
    skyTexture.dispose()
    skyMaterial.dispose()
    skyGeometry.dispose()
    streakGeometry.dispose()
    streakMaterial.dispose()
  })

  // Deux canons doubles fixés au vaisseau, braqués sur la visée.
  const cannonMetal = new THREE.MeshStandardMaterial({
    color: 0x8D9AB8,
    metalness: 0.8,
    roughness: 0.3,
    emissive: 0x1A2540,
    emissiveIntensity: 0.6,
  })
  const cannonDark = new THREE.MeshStandardMaterial({
    color: 0x3A4560,
    metalness: 0.7,
    roughness: 0.45,
    emissive: 0x101830,
    emissiveIntensity: 0.6,
  })
  const housingGeometry = new THREE.BoxGeometry(1.7, 1.3, 3.2)
  const barrelGeometry = new THREE.CylinderGeometry(0.2, 0.26, 6, 12)
  const tipGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.5, 12)
  const flashTexture = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')!
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(150,240,255,1)')
    g.addColorStop(0.4, 'rgba(150,240,255,.35)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  })()
  interface Cannon { group: THREE.Group, flash: THREE.Sprite, side: number, recoil: number, base: THREE.Vector3 }
  const cannons: Cannon[] = [-1, 1].map((side) => {
    const group = new THREE.Group()
    group.add(new THREE.Mesh(housingGeometry, cannonDark))
    for (const offset of [-0.45, 0.45]) {
      const barrel = new THREE.Mesh(barrelGeometry, cannonMetal)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(offset, 0, 3.4)
      group.add(barrel)
      const tip = new THREE.Mesh(tipGeometry, cannonDark)
      tip.rotation.x = Math.PI / 2
      tip.position.set(offset, 0, 6.3)
      group.add(tip)
    }
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flashTexture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      fog: false,
    }))
    flash.scale.setScalar(4)
    flash.position.set(0, 0, 6.8)
    group.add(flash)
    camera.add(group)
    return {
      group,
      flash,
      side,
      recoil: 0,
      base: new THREE.Vector3(),
    }
  })
  cleanupCallbacks.push(() => {
    cannons.forEach(cannon => camera.remove(cannon.group))
    housingGeometry.dispose()
    barrelGeometry.dispose()
    tipGeometry.dispose()
    cannonMetal.dispose()
    cannonDark.dispose()
    flashTexture.dispose()
  })
  let nextCannon = 0
  const aimPoint = new THREE.Vector3()
  const aimNdc = { x: 0, y: 0 }
  const ship = { x: 0, y: 0 }

  const sphereGeometry = new THREE.SphereGeometry(1, 22, 20)
  const torusGeometry = new THREE.TorusGeometry(1, 0.35, 14, 40)
  cleanupCallbacks.push(() => {
    sphereGeometry.dispose()
    torusGeometry.dispose()
  })

  const planets: PlanetBody[] = []
  const colliderMap = new Map<THREE.Object3D, PlanetBody>()

  const explosionGeometry = new THREE.IcosahedronGeometry(1, 2)
  cleanupCallbacks.push(() => {
    explosionGeometry.dispose()
  })
  const explosions: ExplosionEffect[] = []
  /** Effets de scène propres aux bonus (onde nucléaire, trou noir) : `update` renvoie faux une fois terminé. */
  interface SceneFx {
    update: (delta: number) => boolean
    dispose: () => void
  }
  const fxList: SceneFx[] = []
  interface ShipBody {
    kind: ShipKind
    variant?: MotherVariant
    model: ShipModel
    hp: number
    maxHp: number
    side: -1 | 1
    age: number
    life: number
    delay: number
    slot: number
    baseY: number
    flash: number
    dying: boolean
  }
  const ships: ShipBody[] = []
  let goldenBoost = 0
  const shipOfHull = new WeakMap<THREE.Object3D, ShipBody>()
  let eventListener: ((event: LaboratoryEvent) => void) | null = null
  let eventsEnabled = false
  let eventClock = 18
  let activeEvent: { kind: LaboratoryEventKind, timeLeft: number, variant?: MotherVariant } | null = null
  let stormLevel = 0
  let stormTarget = 0
  let relicMarkerListener: ((marker: LaboratoryRelicMarker | null) => void) | null = null
  const markerProjected = new THREE.Vector3()

  const FIGHTER_COUNT = 5
  const MOTHER_HP = 9
  const MOTHER_LIFE = 34
  const MOTHER_VARIANTS: MotherVariant[] = ['cruiser', 'hive', 'saucer']
  const STORM_DURATION = 16
  const BELT_DURATION = 12
  const STORM_FOG = new THREE.Color(0x3A0E08)
  const CALM_FOG = new THREE.Color(0x0C1124)
  const STORM_SKY = new THREE.Color(0xA05A44)
  const CALM_SKY = new THREE.Color(0x6E6E6E)

  function emitEvent(event: LaboratoryEvent) {
    eventListener?.(event)
  }

  function addShip(kind: ShipKind, side: -1 | 1, variant: MotherVariant | undefined, delay: number, slot: number): ShipBody {
    const model = buildShip(kind, variant)
    model.group.visible = false
    scene.add(model.group)
    const body: ShipBody = {
      kind,
      variant,
      model,
      hp: kind === 'mother'
        ? MOTHER_HP
        : 1,
      maxHp: kind === 'mother'
        ? MOTHER_HP
        : 1,
      side,
      age: 0,
      life: kind === 'mother'
        ? MOTHER_LIFE
        : 9,
      delay,
      slot,
      baseY: kind === 'mother'
        ? 4 + Math.random() * 10
        : -12 + Math.random() * 24,
      flash: 0,
      dying: false,
    }
    model.hulls.forEach(hull => shipOfHull.set(hull, body))
    ships.push(body)
    return body
  }

  function removeShip(body: ShipBody) {
    const index = ships.indexOf(body)
    if (index >= 0)
      ships.splice(index, 1)
    scene.remove(body.model.group)
    body.model.dispose()
  }

  function moveShip(body: ShipBody, delta: number) {
    if (body.delay > 0) {
      body.delay -= delta
      return
    }
    body.age += delta
    const group = body.model.group
    group.visible = true
    const p = Math.min(1, body.age / body.life)
    const previousX = group.position.x
    if (body.kind === 'mother') {
      const u = 1 - 2 * p
      const x = body.side * 215 * u * (0.35 + 0.65 * Math.abs(u))
      group.position.set(x, body.baseY + Math.sin(body.age * 0.6) * 1.2, -150 + Math.sin(p * Math.PI) * 14)
    }
    else {
      const x = body.side * (190 - p * 380)
      const y = body.baseY + Math.sin(body.age * 1.7 + body.slot) * 6 + (body.slot - 2) * 3
      group.position.set(x, y, -150 + body.slot * 5 - Math.sin(p * Math.PI) * 55)
    }
    const dx = group.position.x - previousX
    if (Math.abs(dx) > 1e-4) {
      const target = Math.atan2(-Math.sign(dx), 0.15)
      group.rotation.y += (target - group.rotation.y) * Math.min(1, delta * 4)
    }
    if (body.kind === 'fighter')
      group.rotation.z = Math.sin(body.age * 2.2 + body.slot) * 0.4
    body.model.spinners.forEach((spinner) => {
      spinner.rotation.y += delta * 0.5
    })
    body.flash = Math.max(0, body.flash - delta * 5)
    body.model.flashMaterials.forEach((material) => {
      material.emissiveIntensity = body.flash * 1.6 + (material.userData.base ?? (material.userData.base = material.emissiveIntensity))
    })
  }

  function endEvent(destroyed = false) {
    if (!activeEvent)
      return
    const finished = activeEvent
    activeEvent = null
    eventClock = 26 + Math.random() * 22
    if (finished.kind === 'storm')
      stormTarget = 0
    emitEvent({
      kind: finished.kind,
      phase: 'end',
      variant: finished.variant,
      destroyed,
    })
  }

  function startEvent(kind: LaboratoryEventKind, forcedVariant?: MotherVariant) {
    if (activeEvent)
      return
    const side: -1 | 1 = Math.random() < 0.5
      ? -1
      : 1
    if (kind === 'squadron') {
      for (let i = 0; i < FIGHTER_COUNT; i++)
        addShip('fighter', side, undefined, i * 0.55, i)
      activeEvent = { kind, timeLeft: 40 }
    }
    else if (kind === 'mother') {
      const variant = forcedVariant ?? MOTHER_VARIANTS[Math.floor(Math.random() * MOTHER_VARIANTS.length)]
      addShip('mother', side, variant, 0, 0)
      activeEvent = { kind, timeLeft: MOTHER_LIFE + 4, variant }
    }
    else if (kind === 'storm') {
      stormTarget = 1
      goldenBoost = 0.14
      activeEvent = { kind, timeLeft: STORM_DURATION }
    }
    else {
      const rocks = planets.filter(p => p.type !== 'relic').slice(0, 24)
      for (const body of rocks) {
        randomizePlanet(body, false)
        body.group.position.set(randomSpread(150), randomSpread(26), -(90 + Math.random() * 150))
        body.speed = THREE.MathUtils.randFloat(18, 30)
      }
      activeEvent = { kind, timeLeft: BELT_DURATION }
    }
    emitEvent({ kind, phase: 'start', variant: activeEvent.variant })
  }

  function updateEvents(delta: number) {
    for (let i = ships.length - 1; i >= 0; i--) {
      const body = ships[i]
      if (body.dying)
        continue
      moveShip(body, delta)
      if (body.age >= body.life) {
        removeShip(body)
        if (body.kind === 'mother')
          endEvent(false)
      }
    }
    if (stormLevel !== stormTarget) {
      stormLevel += Math.sign(stormTarget - stormLevel) * Math.min(Math.abs(stormTarget - stormLevel), delta * 0.6)
      if (stormLevel === 0)
        goldenBoost = 0
      ;(scene.fog as THREE.FogExp2).color.copy(CALM_FOG).lerp(STORM_FOG, stormLevel)
      skyMaterial.color.copy(CALM_SKY).lerp(STORM_SKY, stormLevel)
    }
    if (activeEvent) {
      activeEvent.timeLeft -= delta
      const squadronOver = activeEvent.kind === 'squadron' && !ships.some(ship => ship.kind === 'fighter')
      if (squadronOver || (activeEvent.kind !== 'mother' && activeEvent.kind !== 'squadron' && activeEvent.timeLeft <= 0)
        || (activeEvent.kind === 'squadron' && activeEvent.timeLeft <= 0)) {
        endEvent()
      }
      return
    }
    if (!eventsEnabled)
      return
    eventClock -= delta
    if (eventClock <= 0) {
      const roll = Math.random()
      startEvent(roll < 0.34
        ? 'squadron'
        : roll < 0.6
          ? 'mother'
          : roll < 0.82
            ? 'storm'
            : 'belt')
    }
  }

  function shipHullList(): THREE.Object3D[] {
    return ships.filter(ship => !ship.dying && ship.model.group.visible).flatMap(ship => ship.model.hulls)
  }

  function destroyShip(body: ShipBody, point: THREE.Vector3) {
    body.dying = true
    const mother = body.kind === 'mother'
    const group = body.model.group
    const radius = mother ? 30 : 4
    const bursts = mother ? 14 : 1
    let age = 0
    let fired = 0
    const wasMother = mother
    if (wasMother)
      endEvent(true)
    spawnExplosion(point.clone(), 'relic', mother ? 14 : 8)
    fxList.push({
      update(delta) {
        age += delta
        while (fired < bursts && age >= fired * 0.14) {
          fired++
          const offset = new THREE.Vector3(randomSpread(radius), randomSpread(radius * 0.4), randomSpread(radius))
          spawnExplosion(group.position.clone().add(offset), Math.random() < 0.5
            ? 'relic'
            : 'rock', mother ? 9 : 5)
        }
        group.scale.multiplyScalar(1 - delta * (mother ? 0.25 : 1.2))
        if (age >= bursts * 0.14 + 0.2) {
          if (mother)
            spawnExplosion(group.position.clone(), 'golden', 18)
          return false
        }
        return true
      },
      dispose() {
        removeShip(body)
      },
    })
  }

  function hitShip(hit: THREE.Intersection): LaboratoryShotResult | null {
    const body = shipOfHull.get(hit.object)
    if (!body)
      return null
    spawnLaser(hit.point)
    body.hp -= 1
    body.flash = 1
    const destroyed = body.hp <= 0
    if (destroyed) {
      destroyShip(body, hit.point)
    }
    else {
      spawnExplosion(hit.point.clone(), 'rock', body.kind === 'mother'
        ? 5
        : 3)
    }
    return {
      type: 'rock',
      rewardMultiplier: 1,
      chain: [],
      ship: {
        kind: body.kind,
        variant: body.variant,
        destroyed,
        hullRatio: Math.max(0, body.hp / body.maxHp),
      },
    }
  }

  function onEvent(listener: ((event: LaboratoryEvent) => void) | null) {
    eventListener = listener
  }

  function setEventsEnabled(enabled: boolean) {
    eventsEnabled = enabled
  }

  function triggerEvent(kind: LaboratoryEventKind, variant?: MotherVariant) {
    startEvent(kind, variant)
  }

  const prefersReducedMotionQuery = typeof window !== 'undefined' && 'matchMedia' in window
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null
  let motionAnimationsEnabled = !prefersReducedMotionQuery?.matches
  if (prefersReducedMotionQuery) {
    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      motionAnimationsEnabled = !event.matches
    }
    prefersReducedMotionQuery.addEventListener('change', handleMotionPreferenceChange)
    cleanupCallbacks.push(() => {
      prefersReducedMotionQuery.removeEventListener('change', handleMotionPreferenceChange)
    })
  }

  function spawnExplosion(position: THREE.Vector3, type: AsteroidType, size: number) {
    if (!motionAnimationsEnabled)
      return

    const color = type === 'relic'
      ? 0xBFDBFE
      : 0xFCA5A5
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: EXPLOSION_INITIAL_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    material.toneMapped = false
    const mesh = new THREE.Mesh(explosionGeometry, material)
    mesh.position.copy(position)
    const normalizedSize = THREE.MathUtils.clamp(size / ASTEROID_SCALE_MAX, 0.35, 1)
    const endScale = THREE.MathUtils.lerp(EXPLOSION_MIN_SCALE, EXPLOSION_MAX_SCALE, normalizedSize)
    const startScale = endScale * 0.32
    mesh.scale.setScalar(startScale)
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
    scene.add(mesh)

    const rotationSpeed = new THREE.Vector3(
      THREE.MathUtils.randFloat(EXPLOSION_ROTATION_SPEED_MIN, EXPLOSION_ROTATION_SPEED_MAX),
      THREE.MathUtils.randFloat(EXPLOSION_ROTATION_SPEED_MIN, EXPLOSION_ROTATION_SPEED_MAX),
      THREE.MathUtils.randFloat(EXPLOSION_ROTATION_SPEED_MIN, EXPLOSION_ROTATION_SPEED_MAX),
    )

    explosions.push({
      mesh,
      material,
      elapsed: 0,
      duration: EXPLOSION_DURATION,
      rotationSpeed,
      startScale,
      endScale,
    })
  }

  let relicBoost = false
  let relicSuppressed = false

  function randomizePlanet(body: PlanetBody, initial: boolean) {
    const roll = Math.random()
    const relicChance = relicSuppressed
      ? 0
      : relicBoost ? RELIC_CHANCE_READY : RELIC_CHANCE
    let type: AsteroidType = 'rock'
    if (roll < relicChance)
      type = 'relic'
    else if (roll < relicChance + GOLDEN_CHANCE + goldenBoost)
      type = 'golden'
    else if (roll < relicChance + GOLDEN_CHANCE + goldenBoost + VOLATILE_CHANCE)
      type = 'volatile'
    const isRelic = type === 'relic'
    body.type = type

    const coreMaterial = body.core.material as THREE.MeshStandardMaterial
    coreMaterial.color.copy(randomPlanetColour(type))
    coreMaterial.emissive.setHex(isRelic
      ? 0x2768FF
      : type === 'golden'
        ? 0xFFB000
        : type === 'volatile'
          ? 0xFF2200
          : 0x050505)
    coreMaterial.emissiveIntensity = isRelic
      ? 0.4
      : type === 'golden' || type === 'volatile'
        ? 0.75
        : 0.1

    if (body.ring) {
      body.ring.visible = isRelic
      const ringMaterial = body.ring.material as THREE.MeshStandardMaterial
      ringMaterial.color.copy(isRelic
        ? new THREE.Color(0xFDE68A)
        : new THREE.Color(0x0D0D16))
      ringMaterial.emissiveIntensity = isRelic ? 0.25 : 0.05
      body.ring.rotation.set(Math.PI / 2, 0, 0)
      if (body.ringSpin) {
        do {
          body.ringSpin.set(
            THREE.MathUtils.randFloatSpread(1.2),
            THREE.MathUtils.randFloatSpread(1.2),
            THREE.MathUtils.randFloatSpread(2.2),
          )
        } while (body.ringSpin.lengthSq() < 0.12)
      }
    }

    const scale = isRelic
      ? THREE.MathUtils.randFloat(RELIC_SCALE_MIN, RELIC_SCALE_MAX)
      : type === 'golden'
        ? THREE.MathUtils.randFloat(GOLDEN_SCALE_MIN, GOLDEN_SCALE_MAX)
        : THREE.MathUtils.randFloat(ROCK_SCALE_MIN, ROCK_SCALE_MAX)

    body.scale = scale
    body.rewardMultiplier = computeRewardMultiplier(scale)
    body.group.scale.setScalar(scale)
    if (body.ring) {
      body.ring.scale.setScalar(isRelic
        ? THREE.MathUtils.randFloat(1.6, 2.1)
        : THREE.MathUtils.randFloat(1.2, 1.4))
    }

    body.group.position.set(
      randomSpread(PLANET_SPREAD_X),
      randomSpread(PLANET_SPREAD_Y),
      -(Math.random() * PLANET_DEPTH + (initial ? 260 : 220)),
    )

    body.speed = THREE.MathUtils.randFloat(28, 56) + (type === 'golden'
      ? GOLDEN_SPEED_BONUS
      : 0)
    body.rotation.set(
      THREE.MathUtils.randFloat(0.05, 0.2),
      THREE.MathUtils.randFloat(0.04, 0.18),
      THREE.MathUtils.randFloat(0.02, 0.12),
    )
  }

  for (let i = 0; i < PLANET_COUNT; i++) {
    const material = new THREE.MeshStandardMaterial({
      color: randomPlanetColour('rock'),
      metalness: 0.35,
      roughness: 0.75,
      emissive: 0x050505,
      emissiveIntensity: 0.1,
    })

    const core = new THREE.Mesh(sphereGeometry, material)
    core.castShadow = true
    core.receiveShadow = true

    const group = new THREE.Group()
    group.add(core)

    let ringMesh: THREE.Mesh | undefined
    if (Math.random() < 0.5) {
      const ringMaterial = new THREE.MeshStandardMaterial({
        color: 0xFDE68A,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
        emissive: 0xFACC15,
        emissiveIntensity: 0.22,
      })
      ringMesh = new THREE.Mesh(torusGeometry, ringMaterial)
      ringMesh.rotation.x = Math.PI / 2
      ringMesh.castShadow = false
      ringMesh.receiveShadow = false
      group.add(ringMesh)
      cleanupCallbacks.push(() => {
        ringMaterial.dispose()
      })
    }

    scene.add(group)

    const body: PlanetBody = {
      group,
      core,
      ring: ringMesh,
      ringSpin: ringMesh
        ? new THREE.Vector3()
        : undefined,
      speed: 0,
      rotation: new THREE.Vector3(),
      type: 'rock',
      scale: 1,
      rewardMultiplier: 1,
    }

    randomizePlanet(body, true)
    planets.push(body)
    colliderMap.set(core, body)

    cleanupCallbacks.push(() => {
      scene.remove(group)
      material.dispose()
    })
  }

  const laserGeometry = new THREE.CylinderGeometry(0.05, 0.015, 1, 12)
  cleanupCallbacks.push(() => {
    laserGeometry.dispose()
  })
  const lasers: LaserShot[] = []

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  const laserUpAxis = new THREE.Vector3(0, 1, 0)
  const laserMidpoint = new THREE.Vector3()
  const laserTip = new THREE.Vector3()
  const cameraBasePosition = camera.position.clone()

  function resize() {
    const { clientWidth, clientHeight } = container
    if (clientWidth === 0 || clientHeight === 0)
      return

    camera.aspect = clientWidth / clientHeight
    camera.updateProjectionMatrix()
    const halfHeight = 7 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const halfWidth = halfHeight * camera.aspect
    for (const cannon of cannons) {
      cannon.base.set(cannon.side * Math.min(7.2, halfWidth * 0.66), -halfHeight * 0.86, -7)
      cannon.group.position.copy(cannon.base)
      cannon.group.scale.setScalar(Math.min(0.62, 0.3 + camera.aspect * 0.2))
    }
    renderer.setSize(clientWidth, clientHeight)
    composer.setSize(clientWidth, clientHeight)
    bloomPass.setSize(clientWidth, clientHeight)
  }

  resize()

  let animationFrame = 0
  const clock = new THREE.Clock()

  function spawnLaser(target: THREE.Vector3) {
    const cannon = cannons[nextCannon++ % 2]
    cannon.flash.material.opacity = 1
    cannon.recoil = 1
    cannon.group.updateWorldMatrix(true, false)
    const origin = cannon.group.localToWorld(new THREE.Vector3(0, 0, 6.8))
    const direction = new THREE.Vector3().subVectors(target, origin).normalize()
    const distance = origin.distanceTo(target)
    if (distance <= 0.01)
      return

    const material = new THREE.MeshBasicMaterial({
      color: 0x7DD3FC,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    material.toneMapped = false
    const mesh = new THREE.Mesh(laserGeometry, material)
    mesh.visible = false
    mesh.scale.set(LASER_RADIUS_SCALE, 0.001, LASER_RADIUS_SCALE)
    mesh.position.copy(origin)
    mesh.quaternion.setFromUnitVectors(laserUpAxis, direction)
    scene.add(mesh)
    const light = new THREE.PointLight(0x7DD3FC, LASER_LIGHT_INTENSITY * 0.65, LASER_LIGHT_DISTANCE, 1.8)
    light.castShadow = false
    light.position.copy(origin)
    scene.add(light)
    lasers.push({
      mesh,
      material,
      ttl: LASER_LIFETIME,
      light,
      origin,
      direction,
      distance,
      travelled: 0,
      elapsed: 0,
      hasReachedTarget: false,
    })
  }

  function animate() {
    const delta = clock.getDelta()
    const elapsed = clock.elapsedTime

    // Pilotage : le vaisseau glisse et s'incline vers la visée (très atténué si les animations sont réduites).
    const pilot = motionAnimationsEnabled ? 1 : 0.25
    const follow = Math.min(1, delta * 3)
    ship.x += (aimNdc.x - ship.x) * follow
    ship.y += (aimNdc.y - ship.y) * follow
    camera.position.x = cameraBasePosition.x + Math.sin(elapsed * 0.22) * 0.7 + ship.x * 12 * pilot
    camera.position.y = cameraBasePosition.y + Math.sin(elapsed * 0.31) * 0.5 + ship.y * 7 * pilot
    camera.lookAt(camera.position.x * 0.15 - ship.x * 3 * pilot, camera.position.y * 0.15 + ship.y * 2 * pilot, -12)
    camera.rotateZ((-(aimNdc.x - ship.x) * 0.25 - ship.x * 0.08) * pilot)
    camera.updateMatrixWorld()
    raycaster.setFromCamera(pointer.set(aimNdc.x, aimNdc.y), camera)
    raycaster.ray.at(140, aimPoint)
    for (const cannon of cannons) {
      cannon.group.position.copy(cannon.base)
      cannon.group.lookAt(aimPoint)
      cannon.recoil = Math.max(0, cannon.recoil - delta * 8)
      cannon.group.translateZ(-cannon.recoil * 0.6)
      const flashMaterial = cannon.flash.material as THREE.SpriteMaterial
      flashMaterial.opacity = Math.max(0, flashMaterial.opacity - delta * 9)
    }
    skyMesh.position.copy(camera.position)
    const streakLength = (STAR_SPEED + FORWARD_SPEED) * 0.03
    for (let i = 0; i < STREAK_COUNT; i++) {
      const streak = streakBase[i]
      streak[2] += (STAR_SPEED + FORWARD_SPEED) * 2 * delta
      if (streak[2] > 20) {
        streak[0] = randomSpread(340)
        streak[1] = randomSpread(200)
        streak[2] = -420
      }
      streakPositions.set([
        streak[0],
        streak[1],
        streak[2],
        streak[0],
        streak[1],
        streak[2] - streakLength * 2,
      ], i * 6)
    }
    streakGeometry.attributes.position.needsUpdate = true

    for (let i = 0; i < STAR_COUNT; i++) {
      const idx = i * 3
      starPositions[idx + 2] += (STAR_SPEED + FORWARD_SPEED) * delta
      if (starPositions[idx + 2] > 25) {
        starPositions[idx] = randomSpread(STAR_SPREAD)
        starPositions[idx + 1] = randomSpread(STAR_SPREAD)
        starPositions[idx + 2] = -(Math.random() * STAR_DEPTH + 40)
      }
    }
    starGeometry.attributes.position.needsUpdate = true

    for (const planet of planets) {
      const { group, speed, rotation, ring } = planet
      group.position.z += (speed + FORWARD_SPEED) * delta
      group.rotation.x += rotation.x * delta
      group.rotation.y += rotation.y * delta
      group.rotation.z += rotation.z * delta
      if (ring && planet.ringSpin) {
        ring.rotation.x += planet.ringSpin.x * delta
        ring.rotation.y += planet.ringSpin.y * delta
        ring.rotation.z += planet.ringSpin.z * delta
      }

      if (group.position.z > 30)
        randomizePlanet(planet, false)
    }

    for (let i = lasers.length - 1; i >= 0; i--) {
      const shot = lasers[i]
      if (!shot.hasReachedTarget) {
        shot.elapsed = Math.min(LASER_TRAVEL_DURATION, shot.elapsed + delta)
        const progress = LASER_TRAVEL_DURATION === 0
          ? 1
          : shot.elapsed / LASER_TRAVEL_DURATION
        shot.travelled = shot.distance * progress
        const length = Math.max(shot.travelled, 0.001)
        shot.mesh.visible = true
        shot.mesh.scale.set(LASER_RADIUS_SCALE, length, LASER_RADIUS_SCALE)
        laserMidpoint.copy(shot.origin).addScaledVector(shot.direction, length * 0.5)
        shot.mesh.position.copy(laserMidpoint)
        laserTip.copy(shot.origin).addScaledVector(shot.direction, length)
        shot.light.position.copy(laserTip)
        shot.light.intensity = LASER_LIGHT_INTENSITY * Math.max(0.4, progress)
        if (progress >= 1) {
          shot.hasReachedTarget = true
          shot.ttl = LASER_LIFETIME
        }
        continue
      }

      shot.ttl -= delta
      const lifeRatio = Math.max(0, shot.ttl / LASER_LIFETIME)
      shot.material.opacity = lifeRatio
      shot.light.intensity = LASER_LIGHT_INTENSITY * lifeRatio
      if (lifeRatio <= 0) {
        scene.remove(shot.mesh)
        scene.remove(shot.light)
        shot.material.dispose()
        shot.light.dispose()
        lasers.splice(i, 1)
      }
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
      const explosion = explosions[i]
      explosion.elapsed = Math.min(explosion.duration, explosion.elapsed + delta)
      const progress = explosion.duration === 0
        ? 1
        : explosion.elapsed / explosion.duration
      const easedProgress = THREE.MathUtils.smootherstep(progress, 0, 1)
      const scale = THREE.MathUtils.lerp(explosion.startScale, explosion.endScale, easedProgress)
      explosion.mesh.scale.setScalar(scale)
      explosion.mesh.rotation.x += explosion.rotationSpeed.x * delta
      explosion.mesh.rotation.y += explosion.rotationSpeed.y * delta
      explosion.mesh.rotation.z += explosion.rotationSpeed.z * delta
      explosion.material.opacity = (1 - easedProgress) * EXPLOSION_INITIAL_OPACITY

      if (progress >= 1) {
        scene.remove(explosion.mesh)
        explosion.material.dispose()
        explosions.splice(i, 1)
      }
    }

    updateEvents(delta)
    for (let i = fxList.length - 1; i >= 0; i--) {
      if (!fxList[i].update(delta)) {
        fxList[i].dispose()
        fxList.splice(i, 1)
      }
    }
    publishRelicMarker()

    composer.render()
    animationFrame = requestAnimationFrame(animate)
  }

  animate()

  const resizeObserver = new ResizeObserver(() => resize())
  resizeObserver.observe(container)

  function shoot(ndcX: number, ndcY: number): LaboratoryShotResult | null {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    const objects = planets.map(p => p.core)
    const hits = raycaster.intersectObjects(objects, false)
    const shipHit = raycaster.intersectObjects(shipHullList(), false)[0]
    if (shipHit && (!hits.length || shipHit.distance < hits[0].distance))
      return hitShip(shipHit)
    const targetPoint = hits.length
      ? hits[0].point.clone()
      : camera.position.clone().add(raycaster.ray.direction.clone().multiplyScalar(160))
    spawnLaser(targetPoint)

    if (!hits.length)
      return null

    const hit = hits[0].object
    const body = colliderMap.get(hit)
    if (!body)
      return null

    const destroyedType = body.type
    const rewardMultiplier = body.rewardMultiplier
    const explosionPosition = targetPoint.clone()
    spawnExplosion(explosionPosition, destroyedType, body.scale)

    const chain: LaboratoryShotResult['chain'] = []
    if (destroyedType === 'volatile') {
      // L'explosion emporte les astéroïdes visibles les plus proches.
      const origin = body.group.position
      const neighbours = planets
        .filter(other => other !== body && isAutoTarget(other.type) && other.group.position.z < 0 && other.group.position.z > -260)
        .map(other => ({
          other,
          d: other.group.position.distanceTo(origin),
        }))
        .filter(entry => entry.d <= VOLATILE_CHAIN_RADIUS)
        .sort((a, b) => a.d - b.d)
        .slice(0, VOLATILE_CHAIN_MAX)
      for (const { other } of neighbours) {
        chain.push({ type: other.type, rewardMultiplier: other.rewardMultiplier })
        spawnExplosion(other.group.position.clone(), other.type, other.scale)
        randomizePlanet(other, false)
      }
    }

    randomizePlanet(body, false)
    return { type: destroyedType, rewardMultiplier, chain }
  }

  function aim(ndcX: number, ndcY: number) {
    aimNdc.x = THREE.MathUtils.clamp(ndcX, -1, 1)
    aimNdc.y = THREE.MathUtils.clamp(ndcY, -1, 1)
  }

  function probe(ndcX: number, ndcY: number): boolean {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    return raycaster.intersectObjects(planets.map(p => p.core), false).length > 0
      || raycaster.intersectObjects(shipHullList(), false).length > 0
  }

  const nearestProjected = new THREE.Vector3()
  function nearest(ndcX: number, ndcY: number, radius: number): { x: number, y: number, type: AsteroidType } | null {
    let best: { x: number, y: number, type: AsteroidType } | null = null
    let bestDistance = radius
    for (const body of planets) {
      const z = body.group.position.z
      if (z >= -5 || z < -420)
        continue
      nearestProjected.copy(body.group.position).project(camera)
      if (Math.abs(nearestProjected.x) > 1 || Math.abs(nearestProjected.y) > 1)
        continue
      const distance = Math.hypot((nearestProjected.x - ndcX) * camera.aspect, nearestProjected.y - ndcY)
      if (distance < bestDistance) {
        bestDistance = distance
        best = { x: nearestProjected.x, y: nearestProjected.y, type: body.type }
      }
    }
    return best
  }

  function setRelicBoost(enabled: boolean) {
    relicBoost = enabled
  }

  function setRelicSuppressed(suppressed: boolean) {
    if (relicSuppressed === suppressed)
      return
    relicSuppressed = suppressed
    if (!suppressed)
      return
    for (const body of planets) {
      if (body.type !== 'relic')
        continue
      if (body.group.position.z < 0 && body.group.position.z > -260)
        spawnExplosion(body.group.position.clone(), body.type, body.scale)
      randomizePlanet(body, false)
    }
  }

  const AUTO_AVOID_RADIUS = 0.22
  const projected = new THREE.Vector3()
  function autoBomb(count: number, avoid?: { x: number, y: number } | null): Array<{ type: AsteroidType, rewardMultiplier: number }> {
    const targets = planets
      .filter((p) => {
        if (!isAutoTarget(p.type) || p.group.position.z >= 0 || p.group.position.z <= -260)
          return false
        if (!avoid)
          return true
        projected.copy(p.group.position).project(camera)
        return Math.hypot(projected.x - avoid.x, projected.y - avoid.y) > AUTO_AVOID_RADIUS
      })
      .sort((a, b) => b.group.position.z - a.group.position.z)
      .slice(0, Math.max(0, count))
    const kills: Array<{ type: AsteroidType, rewardMultiplier: number }> = []
    for (const body of targets) {
      kills.push({ type: body.type, rewardMultiplier: body.rewardMultiplier })
      const position = body.group.position.clone()
      spawnLaser(position)
      spawnExplosion(position, body.type, body.scale)
      randomizePlanet(body, false)
    }
    return kills
  }

  /** Seul le Taurus le plus proche est repéré, le suivant l'est une fois celui-ci tiré. */
  function publishRelicMarker() {
    if (!relicMarkerListener)
      return
    let best: PlanetBody | null = null
    for (const body of planets) {
      const z = body.group.position.z
      if (body.type !== 'relic' || z >= -8 || z < -420)
        continue
      if (!best || z > best.group.position.z)
        best = body
    }
    if (!best) {
      relicMarkerListener(null)
      return
    }
    markerProjected.copy(best.group.position).project(camera)
    relicMarkerListener({
      x: markerProjected.x,
      y: markerProjected.y,
      distance: Math.round(-best.group.position.z),
    })
  }

  function onRelicMarker(listener: ((marker: LaboratoryRelicMarker | null) => void) | null) {
    relicMarkerListener = listener
    if (!listener)
      return
    publishRelicMarker()
  }

  function makeRaysTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 512
    const g = c.getContext('2d')!
    const glow = g.createRadialGradient(256, 256, 0, 256, 256, 256)
    glow.addColorStop(0, 'rgba(255,255,255,1)')
    glow.addColorStop(0.18, 'rgba(255,220,150,0.8)')
    glow.addColorStop(0.5, 'rgba(255,120,40,0.18)')
    glow.addColorStop(1, 'rgba(255,80,0,0)')
    g.fillStyle = glow
    g.fillRect(0, 0, 512, 512)
    g.translate(256, 256)
    for (let i = 0; i < 36; i++) {
      g.rotate((Math.PI * 2) / 36)
      const length = 130 + Math.random() * 126
      const ray = g.createLinearGradient(0, 0, length, 0)
      ray.addColorStop(0, 'rgba(255,240,200,0.9)')
      ray.addColorStop(1, 'rgba(255,140,40,0)')
      g.fillStyle = ray
      g.beginPath()
      g.moveTo(0, -2)
      g.lineTo(length, 0)
      g.lineTo(0, 2)
      g.fill()
    }
    return new THREE.CanvasTexture(c)
  }

  /** Côté (gauche/droite) où la voie lactée est la plus lumineuse dans le champ de vision. */
  function galacticSide(): -1 | 1 {
    const canvas = skyTexture.image as HTMLCanvasElement
    const g = canvas.getContext('2d')
    if (!g) {
      return Math.random() < 0.5
        ? -1
        : 1
    }
    const inverse = new THREE.Quaternion().setFromEuler(skyMesh.rotation).invert()
    const direction = new THREE.Vector3()
    const score = { '-1': 0, '1': 0 }
    for (const side of [-1, 1] as const) {
      for (let i = 0; i < 16; i++) {
        for (let j = -1; j <= 1; j++) {
          const angle = 0.2 + (i / 16) * 0.9
          direction.set(side * Math.sin(angle), j * 0.25, -Math.cos(angle)).normalize().applyQuaternion(inverse)
          const u = ((Math.atan2(direction.z, -direction.x) / (Math.PI * 2)) + 1) % 1
          const v = Math.acos(THREE.MathUtils.clamp(direction.y, -1, 1)) / Math.PI
          const [r, gr, b] = g.getImageData(Math.floor(u * (canvas.width - 1)), Math.floor(v * (canvas.height - 1)), 1, 1).data
          score[side] += r + gr + b
        }
      }
    }
    return score[1] >= score[-1]
      ? 1
      : -1
  }

  function visibleTargets(): PlanetBody[] {
    return planets.filter(p => isAutoTarget(p.type) && p.group.position.z < -4 && p.group.position.z > -260)
  }

  function nuke(ndcX: number, ndcY: number): LaboratoryNukeResult {
    const side = galacticSide()
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    spawnLaser(raycaster.ray.at(60, new THREE.Vector3()))
    const kills: LaboratoryKill[] = []
    const origin = new THREE.Vector3(ndcX, ndcY, 0)
    const bodyPoint = new THREE.Vector3()
    const pending: Array<{ body: PlanetBody, delay: number }> = []
    for (const body of visibleTargets()) {
      bodyPoint.copy(body.group.position).project(camera)
      const dx = (bodyPoint.x - origin.x) * side
      const inBand = Math.abs(bodyPoint.y - origin.y) < 0.55 && dx > -0.2
      const inBlast = Math.hypot((bodyPoint.x - origin.x) * camera.aspect, bodyPoint.y - origin.y) < 0.45
      if (!inBand && !inBlast)
        continue
      kills.push({ type: body.type, rewardMultiplier: body.rewardMultiplier })
      pending.push({ body, delay: Math.max(0, dx) * 0.55 })
    }

    const group = new THREE.Group()
    group.position.set(0, 0, -70)
    camera.add(group)
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 70
    const halfWidth = halfHeight * camera.aspect
    group.position.x = ndcX * halfWidth
    group.position.y = ndcY * halfHeight
    const raysTexture = makeRaysTexture()
    const materials: THREE.Material[] = []
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: raysTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
    }))
    sprite.material.toneMapped = false
    materials.push(sprite.material)
    group.add(sprite)
    const ringGeometry = new THREE.RingGeometry(0.92, 1, 64)
    const rings = [0, 1, 2].map((index) => {
      const material = new THREE.MeshBasicMaterial({
        color: index === 0
          ? 0xFFFFFF
          : 0xFFAA55,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      })
      material.toneMapped = false
      materials.push(material)
      const mesh = new THREE.Mesh(ringGeometry, material)
      group.add(mesh)
      return mesh
    })
    const waveMaterial = new THREE.MeshBasicMaterial({
      color: 0xFFC27A,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    waveMaterial.toneMapped = false
    materials.push(waveMaterial)
    const waveGeometry = new THREE.PlaneGeometry(1, 1)
    const wave = new THREE.Mesh(waveGeometry, waveMaterial)
    wave.scale.set(halfWidth * 0.06, halfHeight * 1.1, 1)
    group.add(wave)

    let age = 0
    const duration = motionAnimationsEnabled ? 1.8 : 0.6
    fxList.push({
      update(delta) {
        age += delta
        const t = Math.min(1, age / duration)
        sprite.scale.setScalar(halfHeight * (0.4 + t * 2.4))
        sprite.material.opacity = Math.max(0, 1 - t * t)
        rings.forEach((ring, index) => {
          const local = Math.min(1, Math.max(0, (age - index * 0.18) / duration))
          ring.scale.setScalar(halfHeight * (0.1 + local * 2.2))
          ;(ring.material as THREE.MeshBasicMaterial).opacity = (1 - local) * 0.9
        })
        const reach = halfWidth * 2.2 * t
        wave.position.x = side * reach * 0.5
        wave.scale.x = Math.max(halfWidth * 0.06, reach)
        waveMaterial.opacity = (1 - t) * 0.45
        for (let i = pending.length - 1; i >= 0; i--) {
          pending[i].delay -= delta
          if (pending[i].delay > 0)
            continue
          const { body } = pending[i]
          spawnExplosion(body.group.position.clone(), body.type, body.scale * 1.6)
          randomizePlanet(body, false)
          pending.splice(i, 1)
        }
        return age < duration + 0.4
      },
      dispose() {
        pending.forEach(({ body }) => randomizePlanet(body, false))
        camera.remove(group)
        materials.forEach(material => material.dispose())
        ringGeometry.dispose()
        waveGeometry.dispose()
        raysTexture.dispose()
      },
    })
    return {
      kills: kills.slice(0, 40),
      side,
    }
  }

  const HOLE_DURATION = 5
  const HOLE_DEPTH = 120
  const HOLE_RADIUS = 70
  const HOLE_MAX_KILLS = 16
  function blackHole(ndcX: number, ndcY: number, onEnd: (kills: LaboratoryKill[]) => void) {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    const centre = raycaster.ray.at(HOLE_DEPTH, new THREE.Vector3())
    const group = new THREE.Group()
    group.position.copy(centre)
    scene.add(group)
    const coreGeometry = new THREE.SphereGeometry(1, 24, 16)
    const coreMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })
    const diskGeometry = new THREE.RingGeometry(1.4, 3.4, 64)
    const diskMaterial = new THREE.MeshBasicMaterial({
      color: 0xFF8A3D,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
    diskMaterial.toneMapped = false
    const core = new THREE.Mesh(coreGeometry, coreMaterial)
    const disk = new THREE.Mesh(diskGeometry, diskMaterial)
    disk.rotation.x = Math.PI / 2.6
    group.add(core, disk)
    const captured = new Set<PlanetBody>()
    let age = 0
    let finished = false
    fxList.push({
      update(delta) {
        age += delta
        const grow = Math.min(1, age / 0.6)
        const collapse = age > HOLE_DURATION
          ? Math.max(0, 1 - (age - HOLE_DURATION) / 0.45)
          : 1
        group.scale.setScalar(Math.max(0.01, 5 * grow * collapse))
        disk.rotation.z += delta * 3
        diskMaterial.opacity = 0.85 * collapse
        if (age <= HOLE_DURATION) {
          for (const body of visibleTargets()) {
            if (captured.size >= HOLE_MAX_KILLS)
              break
            if (body.group.position.distanceTo(centre) < HOLE_RADIUS)
              captured.add(body)
          }
          const pull = 1 - Math.exp(-delta * (0.8 + age * 0.7))
          for (const body of captured) {
            body.speed = -FORWARD_SPEED * 0.9
            body.group.position.lerp(centre, pull)
            const closeness = 1 - Math.min(1, body.group.position.distanceTo(centre) / HOLE_RADIUS)
            body.group.scale.setScalar(Math.max(0.15, body.scale * (1 - closeness * 0.75)))
          }
        }
        else if (!finished) {
          finished = true
          const kills: LaboratoryKill[] = []
          for (const body of captured) {
            kills.push({ type: body.type, rewardMultiplier: body.rewardMultiplier })
            spawnExplosion(body.group.position.clone(), body.type, body.scale * 1.2)
            randomizePlanet(body, false)
          }
          captured.clear()
          spawnExplosion(centre.clone(), 'relic', 12)
          onEnd(kills)
        }
        return age < HOLE_DURATION + 0.5
      },
      dispose() {
        captured.forEach(body => randomizePlanet(body, false))
        if (!finished)
          onEnd([])
        scene.remove(group)
        coreGeometry.dispose()
        coreMaterial.dispose()
        diskGeometry.dispose()
        diskMaterial.dispose()
      },
    })
  }

  function cleanup() {
    relicMarkerListener = null
    eventListener = null
    ships.slice().forEach(removeShip)
    fxList.forEach(fx => fx.dispose())
    fxList.length = 0
    cancelAnimationFrame(animationFrame)
    resizeObserver.disconnect()

    lasers.forEach((shot) => {
      scene.remove(shot.mesh)
      scene.remove(shot.light)
      shot.material.dispose()
      shot.light.dispose()
    })
    lasers.length = 0

    explosions.forEach((explosion) => {
      scene.remove(explosion.mesh)
      explosion.material.dispose()
    })
    explosions.length = 0

    cleanupCallbacks.forEach(fn => fn())
    composer.dispose()
    renderer.dispose()

    if (renderer.domElement.parentElement === container)
      container.removeChild(renderer.domElement)
  }

  return {
    cleanup,
    shoot,
    setRelicBoost,
    probe,
    nearest,
    aim,
    setRelicSuppressed,
    autoBomb,
    onRelicMarker,
    nuke,
    blackHole,
    onEvent,
    setEventsEnabled,
    triggerEvent,
  }
}
