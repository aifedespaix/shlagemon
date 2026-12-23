import type { DeathAnimator, DeathCause, DeathStyle, ExplosionMix } from './laboratoryDeaths'
import type { SurfaceKind } from './laboratoryPlanets'
import type { MotherVariant, ShipKind, ShipModel, Turret, WeakPoint } from './laboratoryShips'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { isAutoTarget } from '~/utils/laboratoryRun'
import { isLowPowerDevice } from '~/utils/lowPower'
import { createDeathAnimator, pickDeathStyle } from './laboratoryDeaths'
import { createGatling, planBurst } from './laboratoryGatling'
import { MOTHER_LIFE, motherPose } from './laboratoryMother'
import { pilotLookTarget } from './laboratoryPiloting'
import { createPlanetAssets } from './laboratoryPlanets'
import { buildShip } from './laboratoryShips'
import { createSquadronPath, SQUADRON_LIFE, SQUADRON_ROUTES, SQUADRON_SIZE, squadronLag, squadronPose } from './laboratorySquadron'

const STAR_COUNT = 1800
const STAR_SPREAD = 320
const STAR_DEPTH = 520
const STAR_SPEED = 72
const PLANET_COUNT = 56
const PLANET_SPREAD_X = 120
const PLANET_SPREAD_Y = 90
const PLANET_DEPTH = 560
/** Un astéroïde naît au-delà de cette distance, invisible, puis grandit jusqu'à `APPEAR_NEAR`. */
const APPEAR_FAR = 540
const APPEAR_NEAR = 330
/** Accélération du voyage tant que l'astéroïde est trop loin pour être vu. */
const FAR_SPEED_BOOST = 2
/** Au-delà de cette durée (onglet en veille, saccade), une image ne fait pas avancer le monde d'autant. */
const MAX_FRAME_DELTA = 0.1
/** Explosions simultanées au-delà desquelles les suivantes sont allégées. */
const RICH_EXPLOSION_LIMIT = 7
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

interface LaboratorySceneHandle {
  cleanup: () => void
  shoot: (ndcX: number, ndcY: number) => LaboratoryShotResult | null
  /** Rend les reliques plus fréquentes tant que la jauge de recherche est pleine. */
  setRelicBoost: (enabled: boolean) => void
  /** Rafale du tireur auto : détruit un par un jusqu'à `count` astéroïdes visibles, jamais une relique. */
  /** Vrai si le point visé (coordonnées normalisées) est sur un astéroïde : assistance à la visée. */
  probe: (ndcX: number, ndcY: number) => boolean
  /** Signal fermé : plus aucun Taurus (ceux à l'écran explosent). */
  setRelicSuppressed: (suppressed: boolean) => void
  /** Tir frénétique : canons incandescents, tirs dorés et lueur renforcée tant qu'il est actif. */
  setFrenzy: (active: boolean) => void
  /** Palier du tireur : lasers dorés en dehors du tir frénétique. */
  setGoldenLasers: (active: boolean) => void
  /** Oriente les canons et incline le vaisseau vers le point visé (coordonnées normalisées). */
  aim: (ndcX: number, ndcY: number) => void
  /** Cible visible la plus proche d'un point (coordonnées normalisées) dans un rayon : assistance au tir tactile. */
  nearest: (ndcX: number, ndcY: number, radius: number) => { x: number, y: number, type: AsteroidType } | null
  /** `avoid` : point visé (coordonnées normalisées), les astéroïdes proches de ce point sont épargnés. */
  autoBurst: (count: number, avoid: { x: number, y: number } | null, onEnd: (kills: LaboratoryKill[]) => void, onShot?: (index: number, pan: number) => void) => void
  /** Drone mitrailleur du tireur automatique : déployé ou rangé hors de l'écran. */
  setAutoWeapon: (deployed: boolean) => void
  /** Une tourelle du croiseur vient de tirer (`pan` : côté de l'écran). */
  onTurret: (listener: ((pan: number) => void) | null) => void
  /** Reçoit à chaque image la position écran (-1..1) et la distance du Taurus le plus proche, ou null. */
  onRelicMarker: (listener: ((marker: LaboratoryRelicMarker | null) => void) | null) => void
  /** Bombe nucléaire : souffle autour de la visée puis onde vers le côté le plus étoilé du ciel. */
  /** Reçoit le début et la fin des événements (escadrille, vaisseau mère, tempête, ceinture dense). */
  onEvent: (listener: ((event: LaboratoryEvent) => void) | null) => void
  /** Vaisseaux touchés par une arme spéciale (bombe, trou noir) et non par un tir direct. */
  onShipHit: (listener: ((hit: LaboratoryShipHit) => void) | null) => void
  /** Autorise ou suspend le tirage d'événements (suspendu pendant les vagues et dialogues). */
  setEventsEnabled: (enabled: boolean) => void
  /** Déclenche un événement tout de suite (tests, réglages). */
  triggerEvent: (kind: LaboratoryEventKind, variant?: MotherVariant) => void
  nuke: (ndcX: number, ndcY: number, onImpact: (result: LaboratoryNukeResult) => void) => void
  /** Mini trou noir à la visée : aspire les astéroïdes puis s'effondre ; `onEnd` reçoit les victimes. */
  blackHole: (ndcX: number, ndcY: number, onEnd: (kills: LaboratoryKill[]) => void, onDeploy?: () => void) => void
}

/** Événements du champ : chacun a sa musique et ses sons dans le jeu. */
export type LaboratoryEventKind = 'squadron' | 'mother' | 'storm' | 'belt'

export interface LaboratoryEvent {
  kind: LaboratoryEventKind
  phase: 'start' | 'end'
  /** Modèle du vaisseau mère. */
  variant?: MotherVariant
  /** Fin d'un vaisseau mère ou d'une escadrille : détruit (sinon il s'est enfui). */
  destroyed?: boolean
  /** Fin d'une escadrille : chasseurs abattus sur le total. */
  squadron?: { downed: number, total: number }
}

export interface LaboratoryShipHit {
  kind: ShipKind
  variant?: MotherVariant
  destroyed: boolean
  /** Part de coque restante, de 0 à 1. */
  hullRatio: number
  /** Le tir a ricoché : mauvais endroit, point faible éteint ou bouclier encore là. */
  deflected?: boolean
  /** Une nacelle du bouclier vient d'exploser. */
  podBroken?: boolean
  /** Le bouclier vient de tomber : le noyau est à découvert. */
  shieldDown?: boolean
  /** Chasseur abattu : où en est l'escadrille. */
  squadron?: { downed: number, total: number }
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
  /** Façon dont l'astéroïde meurt et sa matière : le son s'y accorde. */
  death?: DeathStyle
  surface?: SurfaceKind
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

interface Moon {
  tilt: THREE.Group
  pivot: THREE.Group
  mesh: THREE.Mesh
  speed: number
}

interface PlanetBody {
  group: THREE.Group
  core: THREE.Mesh
  /** Sphère invisible qui rend le trou du Taurus touchable. */
  hit: THREE.Mesh
  halo: THREE.Sprite
  moons: Moon[]
  ring?: THREE.Mesh
  ringSpin?: THREE.Vector3
  speed: number
  rotation: THREE.Vector3
  type: AsteroidType
  scale: number
  rewardMultiplier: number
  surface: SurfaceKind
  /** Change à chaque nouvelle apparition : un tir en vol sait si sa cible est encore la même. */
  life: number
}

interface LaserShot {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  ttl: number
  light: THREE.PointLight | null
  origin: THREE.Vector3
  direction: THREE.Vector3
  distance: number
  travelled: number
  elapsed: number
  hasReachedTarget: boolean
}

function randomSpread(range: number) {
  return THREE.MathUtils.randFloatSpread(range)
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

  // Sur téléphone, on rend moins de pixels : c'est la puce graphique qui limite.
  const lite = isLowPowerDevice()
  // L'anticrénelage du canvas est inutile : l'image passe par les tampons du post-traitement.
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true })
  // La vérification des shaders bloque le fil principal à chaque compilation.
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  // Plafonné : au-delà, le coût GPU explose sur mobile pour un gain visuel imperceptible. Le ratio
  // baisse de lui-même si l'image saccade (voir `adaptQuality`).
  let pixelRatio = Math.min(window.devicePixelRatio, lite ? 1.25 : 1.75)
  const minPixelRatio = lite ? 0.85 : 1
  /** Définition du halo lumineux, en part de la taille affichée. */
  let bloomScale = lite ? 0.5 : 1
  renderer.setPixelRatio(pixelRatio)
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
  // Drone mitrailleur du tireur automatique : il vole à côté du vaisseau, en haut à droite de la vue.
  const gatling = createGatling(flashTexture)
  gatling.group.visible = false
  camera.add(gatling.group)
  const gatlingBase = new THREE.Vector3()
  const gatlingAim = new THREE.Vector3(0, 0, -140)
  const gatlingLook = new THREE.Vector3(0, 0, -140)
  let gatlingWanted = false
  let gatlingOut = 0
  let gatlingBursts = 0
  cleanupCallbacks.push(() => {
    camera.remove(gatling.group)
    gatling.dispose()
  })
  let nextCannon = 0
  const aimPoint = new THREE.Vector3()
  const aimNdc = { x: 0, y: 0 }
  const ship = { x: 0, y: 0 }

  const sphereGeometry = new THREE.SphereGeometry(1, 22, 20)
  const torusGeometry = new THREE.TorusGeometry(1, 0.045, 10, 64)
  cleanupCallbacks.push(() => {
    sphereGeometry.dispose()
    torusGeometry.dispose()
  })

  // Formes irrégulières et textures procédurales, reflets du ciel sur les surfaces.
  const planetAssets = createPlanetAssets()
  const taurusGeometry = new THREE.TorusGeometry(0.74, 0.3, 24, 56)
  const moonMaterial = new THREE.MeshStandardMaterial({
    color: 0xC9C2B8,
    map: planetAssets.surfaces.rock.map,
    bumpMap: planetAssets.surfaces.rock.bump,
    bumpScale: 3,
    roughness: 0.95,
    metalness: 0,
  })
  const hitGeometry = new THREE.SphereGeometry(0.95, 10, 8)
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false })
  function makeHaloTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const context = canvas.getContext('2d')!
    const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 64)
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, color))
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(canvas)
  }
  const haloTexture = makeHaloTexture([
    [0, 'rgba(200,160,255,0.9)'],
    [0.4, 'rgba(139,92,246,0.35)'],
    [1, 'rgba(139,92,246,0)'],
  ])
  /** Grain de lumière rond des étincelles et particules (sans lui, des carrés). */
  /** Étincelles : leur taille à l'écran est plafonnée, sinon une étincelle proche devient une grosse boule floue. */
  function sparkMaterialOf(parameters: THREE.PointsMaterialParameters): THREE.PointsMaterial {
    const material = new THREE.PointsMaterial(parameters)
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <logdepthbuf_vertex>',
        'gl_PointSize = min( gl_PointSize, 16.0 );\n#include <logdepthbuf_vertex>',
      )
    }
    return material
  }
  const sparkTexture = makeHaloTexture([
    [0, 'rgba(255,255,255,1)'],
    [0.35, 'rgba(255,255,255,0.8)'],
    [1, 'rgba(255,255,255,0)'],
  ])
  // Creux au centre : sinon une boule blanche bouche le trou du Taurus et noie la moitié de l'anneau.
  const taurusHaloTexture = makeHaloTexture([
    [0, 'rgba(160,110,255,0.12)'],
    [0.55, 'rgba(150,100,250,0.5)'],
    [1, 'rgba(139,92,246,0)'],
  ])
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromEquirectangular(skyTexture)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.75
  cleanupCallbacks.push(() => {
    planetAssets.dispose()
    taurusGeometry.dispose()
    moonMaterial.dispose()
    hitGeometry.dispose()
    hitMaterial.dispose()
    haloTexture.dispose()
    taurusHaloTexture.dispose()
    sparkTexture.dispose()
    environment.dispose()
    pmrem.dispose()
  })

  const planets: PlanetBody[] = []
  const colliderMap = new Map<THREE.Object3D, PlanetBody>()

  const explosionGeometry = new THREE.IcosahedronGeometry(1, 2)
  cleanupCallbacks.push(() => {
    explosionGeometry.dispose()
  })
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
    /** Points faibles (vaisseau mère) : seuls ceux qui sont actifs encaissent un tir. */
    weak: WeakPoint[]
    lit: Set<WeakPoint>
    weakClock: number
    hatchClock: number
    hatchOpen: boolean
    shieldDown: boolean
    squadron?: Squadron
    /** Relâchement de la formation, suivi en douceur. */
    looseness: number
    velocity: THREE.Vector3
    /** Pris dans un trou noir : c'est lui qui le déplace. */
    held: boolean
    /** Durée de la charge en cours des tourelles (croiseur). */
    chargeTime: number
  }
  interface Squadron {
    path: THREE.CatmullRomCurve3
    width: number
    total: number
    downed: number
  }
  const weakOf = new Map<THREE.Object3D, WeakPoint>()
  const ships: ShipBody[] = []
  let frenzyOn = false
  let goldenLasers = false
  let shakeLeft = 0
  let shakePower = 0
  let flashLevel = 0
  const flashPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshBasicMaterial({
      color: 0xFFF1D6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fog: false,
    }),
  )
  flashPlane.position.set(0, 0, -1)
  flashPlane.renderOrder = 999
  flashPlane.frustumCulled = false
  camera.add(flashPlane)
  cleanupCallbacks.push(() => {
    camera.remove(flashPlane)
    flashPlane.geometry.dispose()
    ;(flashPlane.material as THREE.Material).dispose()
  })
  let frenzyGlow = 0
  let deaths: DeathAnimator | null = null
  let activeExplosions = 0
  /** Astéroïdes de la ceinture dense encore à faire venir du lointain. */
  let beltLeft = 0
  let goldenBoost = 0
  const shipOfHull = new WeakMap<THREE.Object3D, ShipBody>()
  let eventListener: ((event: LaboratoryEvent) => void) | null = null
  let turretListener: ((pan: number) => void) | null = null
  let shipHitListener: ((hit: LaboratoryShipHit) => void) | null = null
  let eventsEnabled = false
  let eventClock = 18
  let activeEvent: { kind: LaboratoryEventKind, timeLeft: number, variant?: MotherVariant, squadron?: Squadron } | null = null
  let stormLevel = 0
  let stormTarget = 0
  let relicMarkerListener: ((marker: LaboratoryRelicMarker | null) => void) | null = null
  const markerProjected = new THREE.Vector3()

  /** Coups infligés à un vaisseau mère par une arme spéciale. */
  const NUKE_MOTHER_DAMAGE = 4
  const HOLE_MOTHER_DAMAGE = 3
  const BELT_ROCKS = 34
  const MOTHER_HP = 9
  /** Trappes de la soucoupe : ouvertes 1,6 s par cycle. */
  const HATCH_CYCLE = 3.6
  const MOTHER_VARIANTS: MotherVariant[] = ['cruiser', 'hive', 'saucer']
  const STORM_DURATION = 16
  const BELT_DURATION = 16
  const STORM_FOG = new THREE.Color(0x3A0E08)
  const CALM_FOG = new THREE.Color(0x0C1124)
  const STORM_SKY = new THREE.Color(0xA05A44)
  const CALM_SKY = new THREE.Color(0x6E6E6E)

  function emitEvent(event: LaboratoryEvent) {
    eventListener?.(event)
  }

  function addShip(kind: ShipKind, side: -1 | 1, variant: MotherVariant | undefined, delay: number, slot: number, squadron?: Squadron): ShipBody {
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
        : SQUADRON_LIFE,
      delay,
      slot,
      baseY: 4 + Math.random() * 10,
      flash: 0,
      dying: false,
      weak: model.weakPoints,
      lit: new Set(),
      weakClock: 1.2,
      hatchClock: 0,
      hatchOpen: false,
      shieldDown: false,
      squadron,
      looseness: 0,
      velocity: new THREE.Vector3(),
      held: false,
      chargeTime: 1.7,
    }
    if (kind === 'mother') {
      // Environ dix coups : une lampe, une trappe ou une nacelle (2 coups) + le noyau (4 coups).
      body.maxHp = variant === 'hive'
        ? 12
        : 10
      body.hp = body.maxHp
    }
    model.hulls.forEach(hull => shipOfHull.set(hull, body))
    model.weakPoints.forEach(weak => weakOf.set(weak.mesh, weak))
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

  function isWeakActive(body: ShipBody, weak: WeakPoint): boolean {
    if (!weak.alive)
      return false
    if (weak.kind === 'light')
      return body.lit.has(weak)
    if (weak.kind === 'hatch')
      return body.hatchOpen
    if (weak.kind === 'core')
      return body.shieldDown
    return true
  }

  const turretAim = new THREE.Quaternion()
  const turretPoint = new THREE.Vector3()
  const sightLine = new THREE.Line3()

  /** Astéroïdes que le croiseur dégage : d'abord ceux qui se trouvent entre lui et le joueur. */
  function turretTargets(body: ShipBody, count: number): PlanetBody[] {
    sightLine.set(camera.position, body.model.group.position)
    const gap = (planet: PlanetBody) => sightLine.closestPointToPoint(planet.group.position, true, turretPoint).distanceTo(planet.group.position)
    return planets
      .filter(planet => (planet.type === 'rock' || planet.type === 'volatile') && planet.group.position.z < -18 && planet.group.position.z > -210)
      .map(planet => ({
        planet,
        distance: gap(planet),
      }))
      .sort((x, y) => x.distance - y.distance)
      .slice(0, count)
      .map(entry => entry.planet)
  }

  /** Tourelles du croiseur : une charge (deux quand il est abîmé), puis chacune tire sur les astéroïdes. */
  function updateTurrets(body: ShipBody, delta: number) {
    const facing = body.model.turrets.filter(turret => turret.flank === 0 || turret.flank === -body.side)
    const aimAt = turretTargets(body, 1)[0]?.group.position ?? camera.position
    for (const turret of facing) {
      turretAim.copy(turret.head.quaternion)
      turret.head.lookAt(aimAt)
      const wanted = turret.head.quaternion.clone()
      turret.head.quaternion.copy(turretAim).slerp(wanted, Math.min(1, delta * 3.5))
    }
    if (body.weakClock > 0)
      return
    for (const turret of facing) {
      if (body.lit.has(turret.weak))
        fireTurret(body, turret)
    }
    const previous = new Set(body.lit)
    body.lit.clear()
    const pool = facing.filter(turret => !previous.has(turret.weak))
    const count = body.hp <= 4
      ? 2
      : 1
    for (let i = 0; i < count && pool.length; i++)
      body.lit.add(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].weak)
    body.chargeTime = body.hp <= 4
      ? 1.5
      : 1.9
    body.weakClock = body.chargeTime
  }

  function fireTurret(body: ShipBody, turret: Turret) {
    const origin = turret.weak.mesh.getWorldPosition(new THREE.Vector3())
    const targets = turretTargets(body, 2)
    if (!targets.length)
      return
    turretPoint.copy(origin).project(camera)
    turretListener?.(THREE.MathUtils.clamp(turretPoint.x, -1, 1))
    for (const planet of targets) {
      const life = planet.life
      spawnBolt('green', origin, () => planet.life === life
        ? planet.group.position
        : null, () => {
        if (planet.life === life)
          killPlanet(planet, 'laser')
      })
    }
  }

  /** Animation des points faibles : boules d'énergie des tourelles, trappes qui s'ouvrent, nacelles et noyau qui pulsent. */
  function updateWeak(body: ShipBody, delta: number) {
    if (body.kind !== 'mother' || !body.weak.length)
      return
    body.weakClock -= delta
    if (body.variant === 'cruiser')
      updateTurrets(body, delta)
    if (body.variant === 'saucer') {
      body.hatchClock = (body.hatchClock + delta) % HATCH_CYCLE
      body.hatchOpen = body.hatchClock < 1.6
    }
    const pulse = 1 + Math.sin(body.age * 10) * 0.12
    for (const weak of body.weak) {
      if (!weak.alive)
        continue
      const active = isWeakActive(body, weak)
      if (weak.kind === 'light') {
        // La boule d'énergie enfle au bout des canons, puis le coup part.
        const charge = active
          ? THREE.MathUtils.clamp(1 - body.weakClock / body.chargeTime, 0, 1)
          : 0
        weak.mesh.visible = active
        weak.mesh.scale.setScalar((0.9 + charge * 1.3) * pulse)
        weak.material.color.setRGB(0.45 + charge * 0.55, 1, 0.35 + charge * 0.4)
      }
      else if (weak.kind === 'hatch') {
        weak.material.color.setHex(active ? 0x6BFFB0 : 0x2A3A30)
        weak.mesh.scale.set(active ? 1.5 : 1, active ? 0.9 : 0.55, active ? 1.5 : 1)
      }
      else if (weak.kind === 'pod') {
        weak.mesh.scale.setScalar(pulse)
      }
      else {
        weak.material.color.setHex(active ? 0x7CFF5A : 0x1E3A1A)
        weak.mesh.scale.setScalar(active
          ? 1 * pulse
          : 0.6)
      }
    }
    const shield = body.model.shield
    if (shield && !body.shieldDown)
      shield.rotation.y += delta * 0.4
  }

  /** Quelques étincelles sur un ricochet. */
  function spawnSparks(point: THREE.Vector3) {
    const count = 14
    const positions = new Float32Array(count * 3)
    const velocities = Array.from({ length: count }, () => new THREE.Vector3(randomSpread(2), randomSpread(2), randomSpread(2)).normalize().multiplyScalar(THREE.MathUtils.randFloat(6, 18)))
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = sparkMaterialOf({
      map: sparkTexture,
      color: 0xFFE2A0,
      size: 1.8,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    material.toneMapped = false
    const points = new THREE.Points(geometry, material)
    points.position.copy(point)
    points.frustumCulled = false
    scene.add(points)
    let age = 0
    fxList.push({
      update(delta) {
        age += delta
        for (let i = 0; i < count; i++) {
          positions[i * 3] = velocities[i].x * age
          positions[i * 3 + 1] = velocities[i].y * age - 9 * age * age
          positions[i * 3 + 2] = velocities[i].z * age
        }
        geometry.attributes.position.needsUpdate = true
        material.opacity = Math.max(0, 1 - age / 0.5)
        return age < 0.5
      },
      dispose() {
        scene.remove(points)
        geometry.dispose()
        material.dispose()
      },
    })
  }

  const shipLook = new THREE.Vector3()

  /** Vol en formation : la trajectoire commune donne la place, la direction du nez et l'inclinaison. */
  function moveFighter(body: ShipBody, squadron: Squadron, delta: number) {
    if (body.held)
      return
    const group = body.model.group
    body.looseness += (squadron.downed / squadron.total - body.looseness) * Math.min(1, delta * 0.8)
    const pose = squadronPose(squadron.path, body.slot, body.age, body.looseness, squadron.width)
    if (body.age > delta && delta > 0)
      body.velocity.copy(pose.position).sub(group.position).divideScalar(delta)
    group.position.copy(pose.position)
    // Le nez pointe vers -Z alors que lookAt oriente +Z : on vise derrière soi.
    group.lookAt(shipLook.copy(pose.position).sub(pose.heading))
    group.rotateZ(pose.roll)
  }

  function moveShip(body: ShipBody, delta: number) {
    if (body.delay > 0) {
      body.delay -= delta
      return
    }
    body.age += delta
    const group = body.model.group
    group.visible = true
    if (body.squadron) {
      moveFighter(body, body.squadron, delta)
    }
    else {
      const pose = motherPose(body.age, body.side, THREE.MathUtils.clamp(camera.aspect / 1.6, 0.45, 1))
      group.position.set(pose.x, body.baseY + Math.sin(body.age * 0.6) * 1.2, pose.z)
      group.rotation.y = pose.yaw
      // Le croiseur penche son pont vers le joueur : on voit ses étages et ses tourelles.
      if (body.variant === 'cruiser')
        group.rotation.z = body.side * (0.15 + pose.hold * 0.5)
    }
    body.model.spinners.forEach((spinner) => {
      spinner.rotation.y += delta * 0.5
    })
    updateWeak(body, delta)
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
      squadron: finished.squadron && { downed: finished.squadron.downed, total: finished.squadron.total },
    })
  }

  function startEvent(kind: LaboratoryEventKind, forcedVariant?: MotherVariant) {
    if (activeEvent)
      return
    const side: -1 | 1 = Math.random() < 0.5
      ? -1
      : 1
    if (kind === 'squadron') {
      const width = THREE.MathUtils.clamp(camera.aspect / 1.6, 0.45, 1)
      const squadron: Squadron = {
        path: createSquadronPath(Math.floor(Math.random() * SQUADRON_ROUTES), side, width),
        width,
        total: SQUADRON_SIZE,
        downed: 0,
      }
      for (let i = 0; i < SQUADRON_SIZE; i++)
        addShip('fighter', side, undefined, squadronLag(i), i, squadron)
      activeEvent = { kind, timeLeft: 40, squadron }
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
      // La ceinture arrive du lointain : on ne déplace que ce qui n'est pas encore visible, le reste suit au recyclage.
      beltLeft = BELT_ROCKS
      for (const body of planets) {
        if (body.type !== 'relic' && body.group.position.z < -APPEAR_FAR)
          randomizePlanet(body, false)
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
      if (body.age >= body.life && !body.held) {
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
    if (activeEvent?.kind !== 'belt')
      beltLeft = 0
    if (activeEvent) {
      activeEvent.timeLeft -= delta
      const squadronOver = activeEvent.kind === 'squadron' && !ships.some(ship => ship.kind === 'fighter')
      if (squadronOver || (activeEvent.kind !== 'mother' && activeEvent.kind !== 'squadron' && activeEvent.timeLeft <= 0)
        || (activeEvent.kind === 'squadron' && activeEvent.timeLeft <= 0)) {
        const squadron = activeEvent.squadron
        endEvent(!!squadron && squadron.downed === squadron.total)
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
    return ships.filter(ship => !ship.dying && ship.model.group.visible).flatMap(ship => ship.model.hulls.filter(hull => hull.visible))
  }

  type ShipDeathCause = 'laser' | 'nuke' | 'hole'

  function destroyShip(body: ShipBody, point: THREE.Vector3, cause: ShipDeathCause = 'laser') {
    body.dying = true
    if (body.kind === 'fighter') {
      destroyFighter(body, point, cause)
      return
    }
    const group = body.model.group
    const bursts = 14
    let age = 0
    let fired = 0
    endEvent(true)
    spawnLootBurst(group.position.clone())
    spawnExplosion(point.clone(), 'relic', 14)
    fxList.push({
      update(delta) {
        age += delta
        while (fired < bursts && age >= fired * 0.14) {
          fired++
          const offset = new THREE.Vector3(randomSpread(30), randomSpread(12), randomSpread(30))
          spawnExplosion(group.position.clone().add(offset), Math.random() < 0.5
            ? 'relic'
            : 'rock', 9)
        }
        group.scale.multiplyScalar(1 - delta * 0.25)
        if (age >= bursts * 0.14 + 0.2) {
          spawnExplosion(group.position.clone(), 'golden', 34)
          spawnExplosion(group.position.clone(), 'relic', 24)
          shakeLeft = 1.4
          shakePower = 1.6
          flashLevel = 0.8
          return false
        }
        return true
      },
      dispose() {
        removeShip(body)
      },
    })
  }

  /** Caisses de butin qui jaillissent de l'épave d'un vaisseau puis filent vers le vaisseau du joueur. */
  function spawnLootBurst(origin: THREE.Vector3, count = 9) {
    const geometry = new THREE.BoxGeometry(2.6, 2.6, 2.6)
    const materials = [0xFFD34D, 0xB07CFF, 0x5AE0FF].map((color) => {
      const material = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })
      return material
    })
    const crates = Array.from({ length: count }, (_, index) => {
      const mesh = new THREE.Mesh(geometry, materials[index % materials.length])
      mesh.position.copy(origin)
      scene.add(mesh)
      const velocity = new THREE.Vector3(randomSpread(46), randomSpread(26), randomSpread(30) + 14)
      return {
        mesh,
        velocity,
        delay: index * 0.07,
        spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      }
    })
    const target = new THREE.Vector3()
    let age = 0
    fxList.push({
      update(delta) {
        age += delta
        let alive = 0
        for (const crate of crates) {
          if (!crate.mesh.visible)
            continue
          if (age < crate.delay) {
            alive++
            continue
          }
          const t = age - crate.delay
          crate.mesh.rotation.x += crate.spin.x * delta
          crate.mesh.rotation.y += crate.spin.y * delta
          target.set(camera.position.x, camera.position.y - 2, camera.position.z - 6)
          if (t < 0.9) {
            crate.velocity.multiplyScalar(1 - delta * 2.2)
            crate.mesh.position.addScaledVector(crate.velocity, delta)
            alive++
          }
          else {
            const pull = Math.min(1, (t - 0.9) * 1.6)
            crate.mesh.position.lerp(target, 1 - Math.exp(-delta * (2 + pull * 10)))
            // Taille à l'écran à peu près constante : sinon la caisse devient un bloc aveuglant en approchant.
            crate.mesh.scale.setScalar(THREE.MathUtils.clamp(crate.mesh.position.distanceTo(target) / 90, 0.04, 1))
            if (crate.mesh.position.distanceTo(target) < 4) {
              spawnExplosion(crate.mesh.position.clone(), 'golden', 2.4)
              crate.mesh.visible = false
              continue
            }
            alive++
          }
        }
        return alive > 0 && age < 6
      },
      dispose() {
        crates.forEach(crate => scene.remove(crate.mesh))
        geometry.dispose()
        materials.forEach(material => material.dispose())
      },
    })
  }

  function hitShip(hit: THREE.Intersection): LaboratoryShotResult | null {
    const body = shipOfHull.get(hit.object)
    if (!body)
      return null
    spawnLaser(hit.point)
    const base = { type: 'rock' as const, rewardMultiplier: 1, chain: [] as LaboratoryShotResult['chain'] }
    const ratio = () => Math.max(0, body.hp / body.maxHp)
    const mother = body.kind === 'mother'
    const weak = weakOf.get(hit.object)
    if (mother && (!weak || !isWeakActive(body, weak))) {
      body.flash = 0.35
      spawnSparks(hit.point)
      return {
        ...base,
        ship: {
          kind: body.kind,
          variant: body.variant,
          destroyed: false,
          hullRatio: ratio(),
          deflected: true,
        },
      }
    }
    return {
      ...base,
      ship: damageShip(body, weak, hit.point),
    }
  }

  /** Un coup porté : point faible, bouclier, coque, puis destruction. */
  function damageShip(body: ShipBody, weak: WeakPoint | undefined, point: THREE.Vector3, cause: ShipDeathCause = 'laser'): LaboratoryShipHit {
    const mother = body.kind === 'mother'
    body.flash = 1
    let podBroken = false
    let shieldDown = false
    if (mother && weak) {
      body.hp -= 1
      weak.hp -= 1
      if (weak.kind === 'light') {
        body.lit.delete(weak)
        body.weakClock = 0.45
      }
      else if (weak.kind === 'hatch') {
        // Refermées un court instant. Ne pas toucher à `age` : c'est lui qui place le vaisseau.
        body.hatchOpen = false
        body.hatchClock = HATCH_CYCLE - 0.7
      }
      if (weak.hp <= 0 && weak.kind !== 'light' && weak.kind !== 'hatch') {
        weak.alive = false
        weak.mesh.visible = false
        if (weak.kind === 'pod') {
          podBroken = true
          spawnExplosion(weak.mesh.getWorldPosition(new THREE.Vector3()), 'relic', 6)
          if (!body.weak.some(other => other.kind === 'pod' && other.alive)) {
            body.shieldDown = true
            shieldDown = true
            if (body.model.shield)
              body.model.shield.visible = false
            if (body.model.shell)
              body.model.shell.visible = false
            spawnExplosion(body.model.group.position.clone(), 'golden', 16)
          }
        }
      }
    }
    else {
      body.hp -= 1
    }
    const destroyed = body.hp <= 0
    if (destroyed)
      destroyShip(body, point, cause)
    else
      spawnExplosion(point.clone(), 'rock', 5)
    return {
      kind: body.kind,
      variant: body.variant,
      destroyed,
      hullRatio: Math.max(0, body.hp / body.maxHp),
      podBroken,
      shieldDown,
      squadron: body.squadron && { downed: body.squadron.downed, total: body.squadron.total },
    }
  }

  /** Arme spéciale sur un vaisseau mère : plusieurs coups d'affilée, nacelles d'abord, puis noyau ou coque. */
  function blastMother(body: ShipBody, damage: number) {
    const total: LaboratoryShipHit = {
      kind: 'mother',
      variant: body.variant,
      destroyed: false,
      hullRatio: 1,
    }
    for (let i = 0; i < damage && !body.dying; i++) {
      const weak = body.weak.find(item => item.alive && item.kind === 'pod')
        ?? body.weak.find(item => item.alive && item.kind === 'core')
      const point = weak
        ? weak.mesh.getWorldPosition(new THREE.Vector3())
        : body.model.group.position.clone().add(new THREE.Vector3(randomSpread(30), randomSpread(6), 8))
      const hit = damageShip(body, weak, point)
      total.destroyed = hit.destroyed
      total.hullRatio = hit.hullRatio
      total.podBroken ||= hit.podBroken
      total.shieldDown ||= hit.shieldDown
    }
    shipHitListener?.(total)
  }

  /** Vaisseaux en vol et visibles, donc exposés aux armes spéciales. */
  function shipsInFlight(): ShipBody[] {
    return ships.filter(body => !body.dying && body.model.group.visible)
  }

  function onShipHit(listener: ((hit: LaboratoryShipHit) => void) | null) {
    shipHitListener = listener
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

  // Explosion : boule de feu irrégulière, onde de choc, éclats de roche qui tournoient et étincelles.
  const fireCanvas = document.createElement('canvas')
  fireCanvas.width = 128
  fireCanvas.height = 128
  const fireContext = fireCanvas.getContext('2d')!
  const fireBase = fireContext.createRadialGradient(64, 64, 4, 64, 64, 62)
  fireBase.addColorStop(0, 'rgba(255,255,240,1)')
  fireBase.addColorStop(0.25, 'rgba(255,214,120,0.95)')
  fireBase.addColorStop(0.6, 'rgba(255,110,30,0.6)')
  fireBase.addColorStop(1, 'rgba(120,20,0,0)')
  fireContext.fillStyle = fireBase
  fireContext.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 16; i++) {
    const bx = 64 + (Math.random() - 0.5) * 70
    const by = 64 + (Math.random() - 0.5) * 70
    const blob = fireContext.createRadialGradient(bx, by, 1, bx, by, 14 + Math.random() * 14)
    blob.addColorStop(0, 'rgba(255,170,60,0.55)')
    blob.addColorStop(1, 'rgba(255,90,10,0)')
    fireContext.fillStyle = blob
    fireContext.fillRect(0, 0, 128, 128)
  }
  const fireTexture = new THREE.CanvasTexture(fireCanvas)
  const shockTexture = makeThinRingTexture()
  const debrisMaterials: Record<AsteroidType, THREE.MeshStandardMaterial> = {
    rock: new THREE.MeshStandardMaterial({
      map: planetAssets.surfaces.rock.map,
      bumpMap: planetAssets.surfaces.rock.bump,
      bumpScale: 3,
      roughness: 0.9,
      metalness: 0.05,
    }),
    relic: new THREE.MeshStandardMaterial({
      map: planetAssets.surfaces.crystal.map,
      emissive: 0x6A5CFF,
      emissiveMap: planetAssets.surfaces.crystal.map,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
    golden: new THREE.MeshStandardMaterial({
      map: planetAssets.surfaces.gold.map,
      emissive: 0xFFB000,
      emissiveMap: planetAssets.surfaces.gold.map,
      emissiveIntensity: 0.4,
      metalness: 0.8,
      roughness: 0.3,
    }),
    volatile: new THREE.MeshStandardMaterial({
      map: planetAssets.surfaces.lava.map,
      emissive: 0xFFFFFF,
      emissiveMap: planetAssets.surfaces.lava.map,
      emissiveIntensity: 1,
      roughness: 0.8,
    }),
  }
  const sparkGeometry = new THREE.BufferGeometry()
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3))
  cleanupCallbacks.push(() => {
    fireTexture.dispose()
    shockTexture.dispose()
    Object.values(debrisMaterials).forEach(material => material.dispose())
    sparkGeometry.dispose()
  })

  function spawnExplosion(position: THREE.Vector3, type: AsteroidType, size: number, mix: ExplosionMix = {}) {
    if (!motionAnimationsEnabled)
      return
    // Beaucoup d'explosions à la fois : les suivantes gardent la boule de feu mais moins d'éclats.
    const detail = activeExplosions >= RICH_EXPLOSION_LIMIT
      ? 0.4
      : 1
    const { fire: fireMix = 1, debris: debrisMix = 1, sparks: sparksMix = 1, shock: shockMix = 1 } = mix
    activeExplosions++
    const radius = Math.max(2.5, size) * 1.35
    const tint = type === 'relic'
      ? 0xA8B8FF
      : type === 'golden'
        ? 0xFFD060
        : 0xFFFFFF
    const group = new THREE.Group()
    group.position.copy(position)
    scene.add(group)
    const materials: THREE.Material[] = []
    const sprite = (map: THREE.Texture, color: number) => {
      const material = new THREE.SpriteMaterial({
        map,
        color,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
        rotation: Math.random() * 6.28,
      })
      material.toneMapped = false
      materials.push(material)
      const mesh = new THREE.Sprite(material)
      group.add(mesh)
      return mesh
    }
    const fire = sprite(fireTexture, tint)
    const core = sprite(fireTexture, 0xFFFFFF)
    const shock = sprite(shockTexture, tint)

    const debrisCount = Math.round(Math.min(16, 7 + radius * 0.9) * debrisMix * detail)
    const debris = Array.from({ length: debrisCount }, () => {
      const mesh = new THREE.Mesh(planetAssets.moonGeometry, debrisMaterials[type])
      const chunk = radius * THREE.MathUtils.randFloat(0.07, 0.2)
      mesh.scale.setScalar(chunk)
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      group.add(mesh)
      const direction = new THREE.Vector3(randomSpread(2), randomSpread(2), randomSpread(2)).normalize()
      return {
        mesh,
        base: chunk,
        velocity: direction.multiplyScalar(radius * THREE.MathUtils.randFloat(3, 8)),
        spin: new THREE.Vector3(randomSpread(9), randomSpread(9), randomSpread(9)),
      }
    })

    const sparkCount = Math.max(1, Math.round(26 * sparksMix * detail))
    const sparkPositions = new Float32Array(sparkCount * 3)
    const sparkVelocities = Array.from({ length: sparkCount }, () => new THREE.Vector3(randomSpread(2), randomSpread(2), randomSpread(2)).normalize().multiplyScalar(radius * THREE.MathUtils.randFloat(5, 13)))
    const sparkTrail = new THREE.BufferGeometry()
    sparkTrail.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3))
    const sparkMaterial = sparkMaterialOf({
      map: sparkTexture,
      color: 0xFFD9A0,
      size: 2,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    sparkMaterial.toneMapped = false
    const sparks = new THREE.Points(sparkTrail, sparkMaterial)
    sparks.frustumCulled = false
    group.add(sparks)

    const duration = 1.25
    let age = 0
    fxList.push({
      update(delta) {
        age += delta
        const t = Math.min(1, age / duration)
        const burst = Math.min(1, age / 0.5)
        const ease = 1 - (1 - burst) ** 3
        fire.scale.setScalar(radius * (0.6 + ease * 2.6))
        fire.material.opacity = Math.max(0, 1 - age / 0.7) * fireMix
        core.scale.setScalar(radius * (0.4 + ease * 1.3))
        core.material.opacity = Math.max(0, 1 - age / 0.32) * fireMix
        shock.scale.setScalar(radius * (0.5 + ease * 5.5 * Math.max(1, shockMix)))
        shock.material.opacity = Math.max(0, 0.9 - age / 0.55) * Math.min(1, shockMix)
        for (const piece of debris) {
          piece.velocity.multiplyScalar(1 - delta * 1.4)
          piece.mesh.position.addScaledVector(piece.velocity, delta)
          piece.mesh.rotation.x += piece.spin.x * delta
          piece.mesh.rotation.y += piece.spin.y * delta
          piece.mesh.scale.setScalar(piece.base * Math.max(0.001, 1 - Math.max(0, t - 0.55) / 0.45))
        }
        for (let i = 0; i < sparkCount; i++) {
          sparkPositions[i * 3] = sparkVelocities[i].x * age
          sparkPositions[i * 3 + 1] = sparkVelocities[i].y * age - 6 * age * age
          sparkPositions[i * 3 + 2] = sparkVelocities[i].z * age
        }
        sparkTrail.attributes.position.needsUpdate = true
        sparkMaterial.opacity = Math.max(0, 1 - t * 1.2)
        return age < duration
      },
      dispose() {
        activeExplosions--
        scene.remove(group)
        materials.forEach(material => material.dispose())
        sparkTrail.dispose()
        sparkMaterial.dispose()
      },
    })
  }

  /** Traînée de feu derrière une pièce qui tombe : quelques lueurs recyclées, qui gonflent puis s'éteignent. */
  function createFireTrail(count: number) {
    const puffs = Array.from({ length: count }, () => {
      const material = new THREE.SpriteMaterial({
        map: fireTexture,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0,
        fog: false,
        rotation: Math.random() * 6.28,
      })
      material.toneMapped = false
      const sprite = new THREE.Sprite(material)
      sprite.visible = false
      scene.add(sprite)
      return { sprite, material, age: 1 }
    })
    let next = 0
    return {
      drop(position: THREE.Vector3) {
        const puff = puffs[next]
        next = (next + 1) % count
        puff.sprite.position.copy(position)
        puff.sprite.visible = true
        puff.age = 0
      },
      update(delta: number) {
        for (const puff of puffs) {
          puff.age += delta
          const t = Math.min(1, puff.age / 0.55)
          puff.sprite.visible = t < 1
          puff.sprite.scale.setScalar(4 + t * 6)
          puff.material.opacity = (1 - t) * 0.8
          puff.material.color.setRGB(1, 1 - t * 0.6, 1 - t * 0.9)
        }
      },
      dispose() {
        for (const puff of puffs) {
          scene.remove(puff.sprite)
          puff.material.dispose()
        }
      },
    }
  }

  /**
   * Mort d'un chasseur. Au laser : soit il explose net, soit il part en vrille en feu avant d'exploser.
   * La bombe le disloque et souffle ses morceaux, le trou noir le broie.
   */
  function destroyFighter(body: ShipBody, point: THREE.Vector3, cause: ShipDeathCause) {
    const squadron = body.squadron
    if (squadron)
      squadron.downed++
    const group = body.model.group
    if (cause === 'hole') {
      spawnExplosion(group.position.clone(), 'relic', 5, { debris: 0.4, shock: 0.6 })
      removeShip(body)
      return
    }
    const cleared = !!squadron && squadron.downed === squadron.total
    if (!motionAnimationsEnabled) {
      spawnLootBurst(group.position.clone(), cleared ? 7 : 2)
      removeShip(body)
      return
    }
    const velocity = body.velocity.clone()
    if (cause === 'nuke')
      velocity.multiplyScalar(0.4).add(group.position.clone().sub(point).setZ(-10).normalize().multiplyScalar(46))
    spawnExplosion(point.clone(), 'golden', cause === 'nuke'
      ? 5
      : 3, { debris: 0.4 })
    const fall = cause === 'laser' && Math.random() < 0.55
      ? THREE.MathUtils.randFloat(0.7, 1.05)
      : 0
    const spin = randomSpread(2) < 0
      ? -9
      : 9
    const trail = createFireTrail(26)
    const pieces: Array<{ mesh: THREE.Object3D, velocity: THREE.Vector3, spin: THREE.Vector3 }> = []
    const world = new THREE.Vector3()
    let age = 0
    let dropClock = 0
    let blown = false

    function blow() {
      blown = true
      const centre = group.position.clone()
      spawnExplosion(centre, 'volatile', 8, { shock: 1.2 })
      spawnExplosion(centre.clone().add(new THREE.Vector3(randomSpread(8), randomSpread(6), 2)), 'golden', 5, { debris: 0.5 })
      shakeLeft = Math.max(shakeLeft, 0.3)
      shakePower = Math.max(shakeLeft > 0.3
        ? shakePower
        : 0, 0.45)
      spawnLootBurst(centre, cleared ? 7 : 2)
      // Nez, fuselage et ailes se détachent et gardent l'élan du chasseur ; feux et tuyères s'éteignent.
      const parts = new Set<THREE.Object3D>(body.model.hulls)
      for (const mesh of group.children.slice()) {
        const material = (mesh as THREE.Mesh).material as THREE.Material
        if (!parts.has(mesh) || !material.visible) {
          mesh.visible = false
          continue
        }
        scene.attach(mesh)
        pieces.push({
          mesh,
          velocity: velocity.clone().multiplyScalar(0.55).add(new THREE.Vector3(randomSpread(2), randomSpread(2), randomSpread(2)).normalize().multiplyScalar(THREE.MathUtils.randFloat(12, 26))),
          spin: new THREE.Vector3(randomSpread(16), randomSpread(16), randomSpread(16)),
        })
      }
    }

    fxList.push({
      update(delta) {
        age += delta
        dropClock -= delta
        const drop = dropClock <= 0
        if (drop)
          dropClock = 0.06
        trail.update(delta)
        if (!blown) {
          velocity.y -= 34 * delta
          group.position.addScaledVector(velocity, delta)
          group.rotateZ(spin * delta)
          group.rotateX(-1.1 * delta)
          if (drop)
            trail.drop(group.position)
          if (age >= fall)
            blow()
          return true
        }
        const t = age - fall
        const shrink = Math.max(0.001, 1 - Math.max(0, t - 0.7) / 0.6)
        pieces.forEach((piece, index) => {
          piece.mesh.position.addScaledVector(piece.velocity, delta)
          piece.mesh.rotation.x += piece.spin.x * delta
          piece.mesh.rotation.y += piece.spin.y * delta
          piece.mesh.rotation.z += piece.spin.z * delta
          if (t > 0.7)
            piece.mesh.scale.setScalar(2.4 * shrink)
          if (drop && t < 0.8 && index % 2 === 0)
            trail.drop(piece.mesh.getWorldPosition(world))
        })
        return t < 1.3
      },
      dispose() {
        pieces.forEach(({ mesh }) => scene.remove(mesh))
        trail.dispose()
        removeShip(body)
      },
    })
  }

  let relicBoost = false
  let relicSuppressed = false

  function randomizePlanet(body: PlanetBody, initial: boolean) {
    body.life++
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
    const kinds: SurfaceKind[] = ['rock', 'rock', 'rust', 'ice', 'gas']
    const kind: SurfaceKind = isRelic
      ? 'crystal'
      : type === 'golden'
        ? 'gold'
        : type === 'volatile'
          ? 'lava'
          : kinds[Math.floor(Math.random() * kinds.length)]
    const surface = planetAssets.surfaces[kind]
    body.surface = kind
    coreMaterial.map = surface.map
    coreMaterial.bumpMap = surface.bump
    coreMaterial.emissiveMap = surface.map
    coreMaterial.color.setHex(0xFFFFFF)
    coreMaterial.emissive.setHex(0xFFFFFF)
    coreMaterial.emissiveIntensity = isRelic
      ? 0.45
      : type === 'golden'
        ? 0.3
        : type === 'volatile'
          ? 0.9
          : 0
    coreMaterial.metalness = type === 'golden'
      ? 0.85
      : isRelic
        ? 0.4
        : 0.08
    coreMaterial.roughness = type === 'golden'
      ? 0.28
      : isRelic
        ? 0.25
        : kind === 'ice'
          ? 0.45
          : 0.88
    coreMaterial.bumpScale = type === 'golden'
      ? 1.2
      : 3.2
    body.core.geometry = isRelic
      ? taurusGeometry
      : type === 'golden' || type === 'volatile'
        ? planetAssets.crystalGeometry
        : planetAssets.rockGeometries[Math.floor(Math.random() * planetAssets.rockGeometries.length)]
    body.core.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
    body.hit.scale.setScalar(isRelic ? 1 : 0.0001)
    body.halo.visible = isRelic
    const haloMaterial = body.halo.material as THREE.SpriteMaterial
    haloMaterial.opacity = 0.6

    // Satellites : de petites lunes en orbite, surtout autour des gros astéroïdes et des Taurus.
    const moonCount = isRelic
      ? 1
      : type === 'rock' && Math.random() < 0.34
        ? (Math.random() < 0.25
            ? 2
            : 1)
        : type === 'golden' && Math.random() < 0.5
          ? 1
          : 0
    body.moons.forEach((moon, index) => {
      moon.tilt.visible = index < moonCount
      if (index >= moonCount)
        return
      moon.tilt.rotation.set(THREE.MathUtils.randFloatSpread(1.1), 0, THREE.MathUtils.randFloatSpread(1.1))
      const distance = (isRelic ? 2.3 : 1.7) + index * 0.55 + Math.random() * 0.5
      const size = THREE.MathUtils.randFloat(0.16, 0.3) * (type === 'golden'
        ? 1.1
        : 1)
      moon.mesh.position.set(distance, 0, 0)
      moon.mesh.scale.setScalar(size)
      moon.pivot.rotation.y = Math.random() * 6.28
      moon.speed = (Math.random() < 0.5
        ? -1
        : 1) * THREE.MathUtils.randFloat(0.7, 1.6)
    })

    if (body.ring) {
      body.ring.visible = isRelic
      const ringMaterial = body.ring.material as THREE.MeshStandardMaterial
      ringMaterial.color.copy(isRelic
        ? new THREE.Color(0xC4B5FD)
        : new THREE.Color(0x0D0D16))
      ringMaterial.emissiveIntensity = isRelic ? 0.3 : 0.05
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
      -(initial
        ? Math.random() * PLANET_DEPTH + 260
        : APPEAR_FAR + Math.random() * 280),
    )

    body.speed = THREE.MathUtils.randFloat(28, 56) + (type === 'golden'
      ? GOLDEN_SPEED_BONUS
      : 0)
    if (!initial && beltLeft > 0 && !isRelic) {
      beltLeft--
      body.group.position.y = randomSpread(26)
      body.speed = THREE.MathUtils.randFloat(18, 30)
    }
    if (isRelic) {
      // Un Taurus passe à côté du vaisseau, jamais en plein dans le pare-brise.
      const side = Math.sign(body.group.position.x) || 1
      body.group.position.x = side * Math.max(20, Math.abs(body.group.position.x))
    }
    body.group.scale.setScalar(Math.max(0.001, scale * THREE.MathUtils.smoothstep(body.group.position.z, -APPEAR_FAR, -APPEAR_NEAR)))
    body.rotation.set(
      THREE.MathUtils.randFloat(0.05, 0.2),
      THREE.MathUtils.randFloat(0.04, 0.18),
      THREE.MathUtils.randFloat(0.02, 0.12),
    )
  }

  /** Taille apparente selon la distance : nulle au loin, pleine à l'approche. Rien ne surgit d'un coup. */
  function appearRatio(z: number): number {
    return THREE.MathUtils.smoothstep(z, -APPEAR_FAR, -APPEAR_NEAR)
  }

  /** Détruit un astéroïde : anime sa mort selon l'arme, puis le renvoie au loin. */
  function killPlanet(body: PlanetBody, cause: DeathCause, sizeFactor = 1): DeathStyle {
    const style = pickDeathStyle(cause, body.type)
    if (motionAnimationsEnabled)
      deaths?.play(body, style, sizeFactor)
    randomizePlanet(body, false)
    return style
  }

  for (let i = 0; i < PLANET_COUNT; i++) {
    const material = new THREE.MeshStandardMaterial({
      color: 0xFFFFFF,
      map: planetAssets.surfaces.rock.map,
      bumpMap: planetAssets.surfaces.rock.bump,
      bumpScale: 3,
      emissive: 0xFFFFFF,
      emissiveMap: planetAssets.surfaces.rock.map,
      emissiveIntensity: 0,
      metalness: 0.08,
      roughness: 0.88,
    })

    const core = new THREE.Mesh(planetAssets.rockGeometries[0], material)
    const hit = new THREE.Mesh(hitGeometry, hitMaterial)

    const group = new THREE.Group()
    group.add(core)
    group.add(hit)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: taurusHaloTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
    }))
    halo.scale.setScalar(3.1)
    halo.material.toneMapped = false
    group.add(halo)
    const moons: Moon[] = []
    for (let m = 0; m < 2; m++) {
      const tilt = new THREE.Group()
      const pivot = new THREE.Group()
      const mesh = new THREE.Mesh(planetAssets.moonGeometry, moonMaterial)
      pivot.add(mesh)
      tilt.add(pivot)
      tilt.visible = false
      group.add(tilt)
      moons.push({ tilt, pivot, mesh, speed: 1 })
    }

    let ringMesh: THREE.Mesh | undefined
    if (Math.random() < 0.5) {
      const ringMaterial = new THREE.MeshStandardMaterial({
        color: 0xFDE68A,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
        emissive: 0x8B5CF6,
        emissiveIntensity: 0.22,
      })
      ringMesh = new THREE.Mesh(torusGeometry, ringMaterial)
      ringMesh.rotation.x = Math.PI / 2
      group.add(ringMesh)
      cleanupCallbacks.push(() => {
        ringMaterial.dispose()
      })
    }

    scene.add(group)

    const body: PlanetBody = {
      group,
      core,
      hit,
      halo,
      moons,
      ring: ringMesh,
      ringSpin: ringMesh
        ? new THREE.Vector3()
        : undefined,
      speed: 0,
      rotation: new THREE.Vector3(),
      type: 'rock',
      scale: 1,
      rewardMultiplier: 1,
      surface: 'rock',
      life: 0,
    }

    randomizePlanet(body, true)
    planets.push(body)
    colliderMap.set(core, body)
    colliderMap.set(hit, body)

    cleanupCallbacks.push(() => {
      scene.remove(group)
      material.dispose()
      ;(halo.material as THREE.SpriteMaterial).dispose()
    })
  }

  deaths = createDeathAnimator({
    scene,
    sliceable: [...planetAssets.rockGeometries, planetAssets.crystalGeometry],
    template: planets[0].core.material as THREE.MeshStandardMaterial,
    explode: spawnExplosion,
    forwardSpeed: FORWARD_SPEED,
  })
  cleanupCallbacks.push(() => deaths?.dispose())

  const laserGeometry = new THREE.CylinderGeometry(0.05, 0.015, 1, 12)
  cleanupCallbacks.push(() => {
    laserGeometry.dispose()
  })
  const lasers: LaserShot[] = []
  // Nombre de lumières constant : en ajouter ou en retirer en plein tir recompile les shaders de toute la scène (saccades).
  const lightPool: THREE.PointLight[] = []
  for (let i = 0; i < 3; i++) {
    const light = new THREE.PointLight(0x7DD3FC, 0, LASER_LIGHT_DISTANCE, 1.8)
    scene.add(light)
    lightPool.push(light)
  }
  cleanupCallbacks.push(() => {
    lightPool.forEach((light) => {
      scene.remove(light)
      light.dispose()
    })
  })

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
    gatlingBase.set(Math.min(6.4, halfWidth * 0.8), halfHeight * 0.4, -7)
    gatling.group.scale.setScalar(Math.min(0.42, 0.2 + camera.aspect * 0.14))
    renderer.setSize(clientWidth, clientHeight)
    composer.setSize(clientWidth, clientHeight)
    bloomPass.setSize(Math.round(clientWidth * bloomScale), Math.round(clientHeight * bloomScale))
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
      color: frenzyOn
        ? 0xFFB347
        : goldenLasers ? 0xFFD54A : 0x7DD3FC,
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
    const light = lightPool.pop() ?? null
    if (light) {
      light.position.copy(origin)
      light.intensity = LASER_LIGHT_INTENSITY * 0.65
    }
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

  /** Traits longs des armes à rafale : cœur presque blanc et halo coloré, partagés par tous les tirs. */
  const boltCoreGeometry = new THREE.CylinderGeometry(0.16, 0.16, 1, 6)
  const boltGlowGeometry = new THREE.CylinderGeometry(0.55, 0.55, 1, 8, 1, true)
  const makeBoltMaterial = (color: number, opacity: number) => {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    material.toneMapped = false
    return material
  }
  const boltMaterials = {
    red: {
      core: makeBoltMaterial(0xFFC2B0, 1),
      glow: makeBoltMaterial(0xFF1414, 0.75),
    },
    green: {
      core: makeBoltMaterial(0xE6FFD8, 1),
      glow: makeBoltMaterial(0x35FF2A, 0.7),
    },
  }
  cleanupCallbacks.push(() => {
    boltCoreGeometry.dispose()
    boltGlowGeometry.dispose()
    Object.values(boltMaterials).forEach(({ core, glow }) => {
      core.dispose()
      glow.dispose()
    })
  })
  const BOLT_LENGTH = 75

  /** Un trait part de `origin` et suit sa cible ; `target` renvoie null quand elle a disparu en route. */
  function spawnBolt(color: keyof typeof boltMaterials, origin: THREE.Vector3, target: () => THREE.Vector3 | null, onHit: () => void) {
    const start = origin.clone()
    const end = (target() ?? origin).clone()
    const direction = new THREE.Vector3()
    const group = new THREE.Group()
    group.add(new THREE.Mesh(boltCoreGeometry, boltMaterials[color].core))
    group.add(new THREE.Mesh(boltGlowGeometry, boltMaterials[color].glow))
    group.visible = false
    scene.add(group)
    const travel = THREE.MathUtils.clamp(start.distanceTo(end) / 460, 0.14, 0.42)
    let age = 0
    let hit = false
    fxList.push({
      update(delta) {
        age += delta
        end.copy(target() ?? end)
        direction.subVectors(end, start)
        const distance = direction.length()
        if (distance < 0.01)
          return false
        direction.divideScalar(distance)
        const head = (age / travel) * distance
        const from = Math.max(0, head - BOLT_LENGTH)
        const to = Math.min(distance, head)
        if (!hit && head >= distance) {
          hit = true
          onHit()
        }
        if (from >= distance)
          return false
        group.visible = true
        group.position.copy(start).addScaledVector(direction, (from + to) / 2)
        group.quaternion.setFromUnitVectors(laserUpAxis, direction)
        // Près de la bouche le trait est fin : à cette distance il couvrirait l'écran.
        const width = THREE.MathUtils.clamp(((from + to) / 2) / 55, 0.16, 1.15)
        group.scale.set(width, Math.max(0.001, to - from), width)
        return true
      },
      dispose() {
        scene.remove(group)
      },
    })
  }

  let frameTimeSum = 0
  let frameCount = 0
  /** Image qui saccade : on baisse la définition de rendu par paliers plutôt que de laisser le jeu ramer. */
  function adaptQuality(delta: number) {
    frameTimeSum += Math.min(delta, 0.25)
    frameCount++
    if (frameCount < (lite ? 45 : 90))
      return
    const average = frameTimeSum / frameCount
    frameTimeSum = 0
    frameCount = 0
    if (average > 0.028 && pixelRatio > minPixelRatio) {
      pixelRatio = Math.max(minPixelRatio, pixelRatio - 0.25)
      renderer.setPixelRatio(pixelRatio)
      composer.setPixelRatio(pixelRatio)
      resize()
    }
    else if (average > 0.04 && bloomScale > 0.25) {
      bloomScale = 0.25
      resize()
    }
  }

  /**
   * Garde les shaders compilés. Sans ça, three.js jette un programme dès que son
   * dernier matériau est libéré (laser, étincelles d'une explosion) et le recompile
   * au tir suivant : sur téléphone, chaque tir figeait l'image.
   */
  const pinnedPrograms = new WeakSet<object>()
  function pinPrograms() {
    for (const program of renderer.info.programs ?? []) {
      if (pinnedPrograms.has(program))
        continue
      pinnedPrograms.add(program)
      program.usedTimes++
    }
  }

  function animate() {
    const frameDelta = clock.getDelta()
    const delta = Math.min(MAX_FRAME_DELTA, frameDelta)
    const elapsed = clock.elapsedTime
    adaptQuality(delta)

    // Pilotage : le vaisseau glisse et s'incline vers la visée (très atténué si les animations sont réduites).
    const pilot = motionAnimationsEnabled ? 1 : 0.25
    const follow = Math.min(1, delta * 3)
    ship.x += (aimNdc.x - ship.x) * follow
    ship.y += (aimNdc.y - ship.y) * follow
    camera.position.x = cameraBasePosition.x + Math.sin(elapsed * 0.22) * 0.7 + ship.x * 12 * pilot
    camera.position.y = cameraBasePosition.y + Math.sin(elapsed * 0.31) * 0.5 + ship.y * 7 * pilot
    if (shakeLeft > 0) {
      shakeLeft = Math.max(0, shakeLeft - delta)
      const strength = shakePower * Math.min(1, shakeLeft / 0.6) * (motionAnimationsEnabled ? 1 : 0.2)
      camera.position.x += (Math.random() - 0.5) * strength
      camera.position.y += (Math.random() - 0.5) * strength
    }
    flashLevel = Math.max(0, flashLevel - delta * 1.6)
    ;(flashPlane.material as THREE.MeshBasicMaterial).opacity = flashLevel * (motionAnimationsEnabled ? 0.9 : 0.25)
    camera.lookAt(...pilotLookTarget(camera.position, ship, pilot))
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
      flashMaterial.opacity = Math.max(frenzyGlow * (0.45 + 0.25 * Math.sin(elapsed * 18)), flashMaterial.opacity - delta * 9)
    }
    gatlingOut += ((gatlingWanted || gatlingBursts > 0
      ? 1
      : 0) - gatlingOut) * Math.min(1, delta * 3.2)
    gatling.group.visible = gatlingOut > 0.01
    if (gatling.group.visible) {
      if (gatlingBursts === 0)
        gatlingAim.copy(aimPoint)
      gatlingLook.lerp(gatlingAim, Math.min(1, delta * (gatlingBursts > 0
        ? 16
        : 2.5)))
      gatling.group.position.copy(gatlingBase)
      gatling.group.position.x += (1 - gatlingOut) * 5 + Math.sin(elapsed * 0.9) * 0.08
      gatling.group.position.y += Math.sin(elapsed * 1.4) * 0.1
      gatling.group.lookAt(gatlingLook)
      gatling.update(delta)
    }
    frenzyGlow += ((frenzyOn ? 1 : 0) - frenzyGlow) * Math.min(1, delta * 6)
    cannonMetal.emissive.setHex(frenzyOn ? 0xFF8A1E : 0x000000)
    cannonMetal.emissiveIntensity = frenzyGlow * (0.8 + 0.4 * Math.sin(elapsed * 14))
    bloomPass.strength = 1.25 + frenzyGlow * 0.5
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
      const farness = THREE.MathUtils.clamp((-group.position.z - APPEAR_NEAR) / 120, 0, 1)
      group.position.z += (speed + FORWARD_SPEED) * (1 + farness * FAR_SPEED_BOOST) * delta
      group.scale.setScalar(Math.max(0.001, planet.scale * appearRatio(group.position.z)))
      group.rotation.x += rotation.x * delta
      group.rotation.y += rotation.y * delta
      group.rotation.z += rotation.z * delta
      // De près, le halo du Taurus s'efface : il ne doit jamais éblouir ni masquer le champ.
      if (planet.halo.visible)
        (planet.halo.material as THREE.SpriteMaterial).opacity = 0.6 * THREE.MathUtils.clamp((-group.position.z - 25) / 130, 0, 1)
      for (const moon of planet.moons) {
        if (moon.tilt.visible)
          moon.pivot.rotation.y += moon.speed * delta
      }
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
        if (shot.light) {
          shot.light.position.copy(laserTip)
          shot.light.intensity = LASER_LIGHT_INTENSITY * Math.max(0.4, progress)
        }
        if (progress >= 1) {
          shot.hasReachedTarget = true
          shot.ttl = LASER_LIFETIME
        }
        continue
      }

      shot.ttl -= delta
      const lifeRatio = Math.max(0, shot.ttl / LASER_LIFETIME)
      shot.material.opacity = lifeRatio
      if (shot.light)
        shot.light.intensity = LASER_LIGHT_INTENSITY * lifeRatio
      if (lifeRatio <= 0) {
        scene.remove(shot.mesh)
        if (shot.light) {
          shot.light.intensity = 0
          lightPool.push(shot.light)
        }
        shot.material.dispose()
        lasers.splice(i, 1)
      }
    }

    updateEvents(delta)
    deaths?.update(delta)
    for (let i = fxList.length - 1; i >= 0; i--) {
      if (!fxList[i].update(delta)) {
        fxList[i].dispose()
        fxList.splice(i, 1)
      }
    }
    publishRelicMarker()

    composer.render()
    pinPrograms()
    animationFrame = requestAnimationFrame(animate)
  }

  animate()

  const resizeObserver = new ResizeObserver(() => resize())
  resizeObserver.observe(container)

  function shoot(ndcX: number, ndcY: number): LaboratoryShotResult | null {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    const objects = planets.flatMap(p => [p.core, p.hit])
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
    const surface = body.surface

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
        killPlanet(other, 'chain')
      }
    }

    const death = killPlanet(body, 'laser')
    return {
      type: destroyedType,
      rewardMultiplier,
      chain,
      death,
      surface,
    }
  }

  function aim(ndcX: number, ndcY: number) {
    aimNdc.x = THREE.MathUtils.clamp(ndcX, -1, 1)
    aimNdc.y = THREE.MathUtils.clamp(ndcY, -1, 1)
  }

  function probe(ndcX: number, ndcY: number): boolean {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    return raycaster.intersectObjects(planets.flatMap(p => [p.core, p.hit]), false).length > 0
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
    // Chasseurs et points faibles allumés : prioritaires sur les astéroïdes voisins, sinon un doigt ne les attrape jamais.
    for (const body of shipsInFlight()) {
      const targets = body.kind === 'fighter'
        ? [body.model.group]
        : body.weak.filter(weak => isWeakActive(body, weak)).map(weak => weak.mesh)
      for (const target of targets) {
        target.getWorldPosition(nearestProjected).project(camera)
        if (Math.abs(nearestProjected.x) > 1 || Math.abs(nearestProjected.y) > 1)
          continue
        const distance = Math.hypot((nearestProjected.x - ndcX) * camera.aspect, nearestProjected.y - ndcY) * 0.6
        if (distance < bestDistance) {
          bestDistance = distance
          best = { x: nearestProjected.x, y: nearestProjected.y, type: 'rock' }
        }
      }
    }
    return best
  }

  function setFrenzy(active: boolean) {
    frenzyOn = active
    cannons.forEach((cannon) => {
      ;(cannon.flash.material as THREE.SpriteMaterial).color.setHex(active ? 0xFFB347 : 0xFFFFFF)
    })
  }

  function setGoldenLasers(active: boolean) {
    goldenLasers = active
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
        killPlanet(body, 'auto')
      else
        randomizePlanet(body, false)
    }
  }

  const AUTO_AVOID_RADIUS = 0.22
  const projected = new THREE.Vector3()
  const BURST_INTERVAL = 0.075
  const BURST_SPIN_UP = 0.35
  /** Profondeur des cibles : plus près, elles dépasseraient le vaisseau avant la fin de la rafale. */
  const BURST_NEAR = -80
  const BURST_FAR = -320

  function setAutoWeapon(deployed: boolean) {
    gatlingWanted = deployed
  }

  function onTurret(listener: ((pan: number) => void) | null) {
    turretListener = listener
  }

  function autoBurst(count: number, avoid: { x: number, y: number } | null, onEnd: (kills: LaboratoryKill[]) => void, onShot?: (index: number, pan: number) => void) {
    const targets = planets
      .filter((p) => {
        if (!isAutoTarget(p.type) || p.group.position.z >= BURST_NEAR || p.group.position.z <= BURST_FAR)
          return false
        projected.copy(p.group.position).project(camera)
        if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1)
          return false
        return !avoid || Math.hypot(projected.x - avoid.x, projected.y - avoid.y) > AUTO_AVOID_RADIUS
      })
      .sort((a, b) => b.group.position.z - a.group.position.z)
      .slice(0, Math.max(0, count))
      .map(body => ({
        body,
        life: body.life,
        x: projected.copy(body.group.position).project(camera).x,
      }))
      // De la droite, où vole le drone, vers la gauche : la rafale balaye le ciel d'un seul geste.
      .sort((a, b) => b.x - a.x)
    const plan = planBurst(targets.length)
    /** Cible détruite ou dépassée avant son tour : la rafale se reporte sur un autre astéroïde. */
    const refresh = (entry: typeof targets[number]) => {
      if (entry.body.life === entry.life && entry.body.group.position.z < -8)
        return
      const spare = planets.find(p => isAutoTarget(p.type) && p.group.position.z < BURST_NEAR && p.group.position.z > BURST_FAR
        && !targets.some(other => other.body === p))
      if (spare) {
        entry.body = spare
        entry.life = spare.life
      }
    }
    const kills: LaboratoryKill[] = []
    const muzzle = new THREE.Vector3()
    const wild = new THREE.Vector3()
    let age = -BURST_SPIN_UP
    let fired = 0
    let landed = 0
    gatlingBursts++
    gatling.setSpinning(true)
    // Tir raté : la rafale part quand même, dans un coin vide du ciel.
    const missSide = Math.random() < 0.5
      ? -1
      : 1
    const wildPoint = (index: number) => raycasterPoint(missSide * (0.35 + index * 0.05), 0.45 - index * 0.03, wild)

    const current = (index: number) => {
      const entry = targets[plan[index].target]
      if (!entry)
        return wildPoint(index).clone()
      return entry.body.life === entry.life
        ? entry.body.group.position
        : null
    }
    gatlingAim.copy(current(0) ?? aimPoint)

    let finished = false
    fxList.push({
      update(delta) {
        age += delta
        while (fired < plan.length && age >= fired * BURST_INTERVAL) {
          const index = fired++
          const shotPlan = plan[index]
          const entry = targets[shotPlan.target]
          if (entry)
            refresh(entry)
          // Huit traits quoi qu'il arrive : sans cible valable, le trait file dans le vide.
          const point = current(index) ?? wildPoint(index).clone()
          gatlingAim.copy(point)
          gatling.kick()
          gatling.muzzle(muzzle)
          onShot?.(index, THREE.MathUtils.clamp(projected.copy(point).project(camera).x, -1, 1))
          const fixed = entry
            ? null
            : point
          spawnBolt('red', muzzle, () => fixed ?? current(index), () => {
            landed++
            if (!entry || entry.body.life !== entry.life)
              return
            if (shotPlan.lethal) {
              kills.push({ type: entry.body.type, rewardMultiplier: entry.body.rewardMultiplier })
              killPlanet(entry.body, 'auto')
            }
            else {
              spawnSparks(entry.body.group.position)
            }
          })
        }
        if (fired < plan.length || (landed < plan.length && age < plan.length * BURST_INTERVAL + 0.6))
          return true
        finished = true
        return false
      },
      dispose() {
        gatlingBursts--
        if (gatlingBursts === 0)
          gatling.setSpinning(false)
        if (finished)
          onEnd(kills)
      },
    })
  }

  /** Point du ciel à 170 unités, dans la direction d'un point de l'écran. */
  function raycasterPoint(ndcX: number, ndcY: number, out: THREE.Vector3): THREE.Vector3 {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    return raycaster.ray.at(170, out)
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

  const smokeColor = new THREE.Color(0x8A8A92)

  /** Projectile d'arme spéciale : part d'un canon, suit une courbe jusqu'à la cible, laisse une traînée. */
  function launchProjectile(kind: 'nuke' | 'hole', target: THREE.Vector3, onArrive: () => void) {
    const cannon = cannons[kind === 'nuke'
      ? 1
      : 0]
    const start = cannon.flash.getWorldPosition(new THREE.Vector3())
    const control = start.clone().lerp(target, 0.5)
    control.x -= cannon.side * 16
    control.y += 22
    const duration = kind === 'nuke'
      ? 1.15
      : 0.95
    const group = new THREE.Group()
    scene.add(group)
    const geometries: THREE.BufferGeometry[] = []
    const materials: THREE.Material[] = []
    const mat = <T extends THREE.Material>(material: T) => {
      materials.push(material)
      return material
    }
    const geo = <T extends THREE.BufferGeometry>(geometry: T) => {
      geometries.push(geometry)
      return geometry
    }
    let flame: THREE.Sprite | null = null
    let orbGlow: THREE.Sprite | null = null
    if (kind === 'nuke') {
      const steel = mat(new THREE.MeshStandardMaterial({
        color: 0xC9CED8,
        metalness: 0.6,
        roughness: 0.35,
        emissive: 0x303642,
        emissiveIntensity: 0.6,
      }))
      const red = mat(new THREE.MeshStandardMaterial({ color: 0xE03A2E, emissive: 0x801008, emissiveIntensity: 0.8 }))
      const yellow = mat(new THREE.MeshBasicMaterial({ color: 0xFFD23A, fog: false }))
      const body = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.55, 0.55, 4.2, 16)), steel)
      body.rotation.x = Math.PI / 2
      const nose = new THREE.Mesh(geo(new THREE.ConeGeometry(0.55, 1.5, 16)), red)
      nose.rotation.x = Math.PI / 2
      nose.position.z = 2.85
      const band = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.57, 0.57, 0.35, 16)), yellow)
      band.rotation.x = Math.PI / 2
      band.position.z = 0.8
      group.add(body, nose, band)
      for (let i = 0; i < 4; i++) {
        const fin = new THREE.Mesh(geo(new THREE.BoxGeometry(0.08, 1.1, 1.1)), red)
        fin.position.z = -1.7
        const holder = new THREE.Group()
        holder.rotation.z = (i * Math.PI) / 2
        fin.position.y = 0.8
        holder.add(fin)
        group.add(holder)
      }
      flame = new THREE.Sprite(mat(new THREE.SpriteMaterial({
        map: fireTexture,
        color: 0xFFB060,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
      })))
      flame.position.z = -2.8
      flame.scale.setScalar(4)
      group.add(flame)
      group.scale.setScalar(1.3)
    }
    else {
      const orb = new THREE.Mesh(geo(new THREE.SphereGeometry(1.1, 20, 14)), mat(new THREE.MeshBasicMaterial({ color: 0x050010, fog: false })))
      const ring = new THREE.Mesh(geo(new THREE.TorusGeometry(1.7, 0.07, 8, 40)), mat(new THREE.MeshBasicMaterial({ color: 0xC59BFF, fog: false })))
      ring.rotation.x = 1.2
      ring.userData.spin = true
      orbGlow = new THREE.Sprite(mat(new THREE.SpriteMaterial({
        map: haloTexture,
        color: 0xA070FF,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
      })))
      orbGlow.scale.setScalar(8)
      group.add(orb, ring, orbGlow)
    }

    interface Puff { sprite: THREE.Sprite, age: number, life: number, grow: number, fire: boolean }
    const puffs: Puff[] = []
    let puffClock = 0
    const position = new THREE.Vector3()
    const ahead = new THREE.Vector3()
    const bezier = (u: number, out: THREE.Vector3) => out.set(
      (1 - u) ** 2 * start.x + 2 * (1 - u) * u * control.x + u * u * target.x,
      (1 - u) ** 2 * start.y + 2 * (1 - u) * u * control.y + u * u * target.y,
      (1 - u) ** 2 * start.z + 2 * (1 - u) * u * control.z + u * u * target.z,
    )
    let age = 0
    let arrived = false
    const spawnPuff = (at: THREE.Vector3, fire: boolean) => {
      const material = new THREE.SpriteMaterial({
        map: fireTexture,
        color: fire
          ? (kind === 'nuke'
              ? 0xFFA040
              : 0xA070FF)
          : smokeColor,
        blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
        opacity: fire ? 0.9 : 0.45,
        rotation: Math.random() * 6.28,
      })
      material.toneMapped = false
      const sprite = new THREE.Sprite(material)
      sprite.position.copy(at)
      sprite.scale.setScalar(fire ? 2.4 : 1.6)
      scene.add(sprite)
      puffs.push({
        sprite,
        age: 0,
        life: fire ? 0.35 : 1.3,
        grow: fire ? 1.5 : 7,
        fire,
      })
    }
    fxList.push({
      update(delta) {
        age += delta
        if (!arrived) {
          const t = Math.min(1, age / duration)
          const u = kind === 'nuke'
            ? t ** 1.7
            : THREE.MathUtils.smootherstep(t, 0, 1)
          bezier(u, position)
          bezier(Math.min(1, u + 0.02), ahead)
          group.position.copy(position)
          group.lookAt(ahead)
          if (flame)
            flame.scale.setScalar(3.4 + Math.random() * 1.6)
          if (orbGlow)
            orbGlow.scale.setScalar(7 + Math.sin(age * 30) * 1)
          group.children.forEach((child) => {
            if (child.userData.spin)
              child.rotation.z += delta * 8
          })
          puffClock += delta
          while (puffClock > 0.022) {
            puffClock -= 0.022
            const behind = position.clone().addScaledVector(ahead.clone().sub(position).normalize(), kind === 'nuke'
              ? -3.4
              : -1.2)
            spawnPuff(behind, true)
            if (kind === 'nuke')
              spawnPuff(behind, false)
          }
          if (t >= 1) {
            arrived = true
            group.visible = false
            onArrive()
          }
        }
        for (let i = puffs.length - 1; i >= 0; i--) {
          const puff = puffs[i]
          puff.age += delta
          const k = puff.age / puff.life
          puff.sprite.scale.setScalar((puff.fire ? 2.4 : 1.6) + puff.age * puff.grow)
          ;(puff.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, (puff.fire ? 0.9 : 0.45) * (1 - k))
          if (k >= 1) {
            scene.remove(puff.sprite)
            puff.sprite.material.dispose()
            puffs.splice(i, 1)
          }
        }
        return !arrived || puffs.length > 0
      },
      dispose() {
        scene.remove(group)
        puffs.forEach((puff) => {
          scene.remove(puff.sprite)
          puff.sprite.material.dispose()
        })
        geometries.forEach(geometry => geometry.dispose())
        materials.forEach(material => material.dispose())
        if (!arrived)
          onArrive()
      },
    })
  }

  function nuke(ndcX: number, ndcY: number, onImpact: (result: LaboratoryNukeResult) => void) {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    const target = raycaster.ray.at(110, new THREE.Vector3())
    launchProjectile('nuke', target, () => onImpact(detonateNuke(ndcX, ndcY)))
  }

  function detonateNuke(ndcX: number, ndcY: number): LaboratoryNukeResult {
    const side = galacticSide()
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    const blastPoint = raycaster.ray.at(110, new THREE.Vector3())
    spawnExplosion(blastPoint, 'volatile', 30)
    spawnExplosion(blastPoint.clone().add(new THREE.Vector3(0, 8, -6)), 'golden', 20)
    shakeLeft = 1.8
    shakePower = 1.4
    flashLevel = 1
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 20),
      new THREE.MeshBasicMaterial({
        color: 0xFFB060,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    )
    ;(dome.material as THREE.MeshBasicMaterial).toneMapped = false
    dome.position.copy(blastPoint)
    scene.add(dome)
    let domeAge = 0
    fxList.push({
      update(delta) {
        domeAge += delta
        dome.scale.setScalar(2 + domeAge * 90)
        ;(dome.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 - domeAge * 0.45)
        return domeAge < 1.2
      },
      dispose() {
        scene.remove(dome)
        dome.geometry.dispose()
        ;(dome.material as THREE.Material).dispose()
      },
    })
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
    // Les vaisseaux encaissent un souffle plus large que les astéroïdes : une bombe doit coucher une escadrille.
    const shipsPending: Array<{ body: ShipBody, delay: number }> = []
    for (const body of shipsInFlight()) {
      bodyPoint.copy(body.model.group.position).project(camera)
      const distance = Math.hypot(bodyPoint.x - origin.x, bodyPoint.y - origin.y)
      const swept = (bodyPoint.x - origin.x) * side > -0.2 && Math.abs(bodyPoint.y - origin.y) < 0.8
      if (distance < 1 || (swept && Math.abs(bodyPoint.x) < 1.3))
        shipsPending.push({ body, delay: 0.12 + distance * 0.5 })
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
    // Front d'onde à bords doux : un simple rectangle uni se voyait comme une boîte à l'écran.
    const waveCanvas = document.createElement('canvas')
    waveCanvas.width = 256
    waveCanvas.height = 256
    const waveContext = waveCanvas.getContext('2d')!
    const along = waveContext.createLinearGradient(0, 0, 256, 0)
    along.addColorStop(0, 'rgba(255,120,40,0)')
    along.addColorStop(0.7, 'rgba(255,170,80,0.5)')
    along.addColorStop(0.94, 'rgba(255,245,220,1)')
    along.addColorStop(1, 'rgba(255,200,120,0)')
    waveContext.fillStyle = along
    waveContext.fillRect(0, 0, 256, 256)
    waveContext.globalCompositeOperation = 'destination-in'
    const across = waveContext.createRadialGradient(128, 128, 10, 128, 128, 128)
    across.addColorStop(0, 'rgba(0,0,0,1)')
    across.addColorStop(0.55, 'rgba(0,0,0,0.9)')
    across.addColorStop(1, 'rgba(0,0,0,0)')
    waveContext.fillStyle = across
    waveContext.fillRect(0, 0, 256, 256)
    const waveTexture = new THREE.CanvasTexture(waveCanvas)
    const waveMaterial = new THREE.MeshBasicMaterial({
      map: waveTexture,
      color: 0xFFFFFF,
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    waveMaterial.toneMapped = false
    materials.push(waveMaterial)
    const waveGeometry = new THREE.PlaneGeometry(1, 1)
    const wave = new THREE.Mesh(waveGeometry, waveMaterial)
    wave.scale.set(halfWidth * 0.06, halfHeight * 1.9, 1)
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
        wave.scale.x = side * Math.max(halfWidth * 0.06, reach)
        waveMaterial.opacity = (1 - t) * 0.9
        for (let i = pending.length - 1; i >= 0; i--) {
          pending[i].delay -= delta
          if (pending[i].delay > 0)
            continue
          const { body } = pending[i]
          killPlanet(body, 'nuke', 1.6)
          pending.splice(i, 1)
        }
        for (let i = shipsPending.length - 1; i >= 0; i--) {
          shipsPending[i].delay -= delta
          if (shipsPending[i].delay > 0)
            continue
          const [{ body }] = shipsPending.splice(i, 1)
          if (body.dying || !ships.includes(body))
            continue
          if (body.kind === 'mother')
            blastMother(body, NUKE_MOTHER_DAMAGE)
          else
            shipHitListener?.(damageShip(body, undefined, blastPoint, 'nuke'))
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
        waveTexture.dispose()
      },
    })
    return {
      kills: kills.slice(0, 40),
      side,
    }
  }

  const HOLE_DURATION = 5.5
  const HOLE_DEPTH = 235
  const HOLE_SPEED = FORWARD_SPEED * 0.4
  const HOLE_RADIUS = 90
  const HOLE_SHIP_RADIUS = 190
  const HOLE_MAX_KILLS = 16
  const HOLE_SCALE = 7
  const HOLE_PARTICLES = 240
  const worldUp = new THREE.Vector3(0, 1, 0)

  /** Disque d'accrétion : dégradé radial du blanc au rouge et bras spiralés. */
  function makeDiskTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 512
    const g = c.getContext('2d')!
    const radial = g.createRadialGradient(256, 256, 70, 256, 256, 256)
    radial.addColorStop(0, 'rgba(255,255,230,1)')
    radial.addColorStop(0.18, 'rgba(255,200,120,0.95)')
    radial.addColorStop(0.5, 'rgba(255,110,40,0.5)')
    radial.addColorStop(1, 'rgba(160,30,0,0)')
    g.fillStyle = radial
    g.fillRect(0, 0, 512, 512)
    g.globalCompositeOperation = 'destination-out'
    g.translate(256, 256)
    for (let arm = 0; arm < 4; arm++) {
      g.beginPath()
      for (let t = 0; t < 1; t += 0.02) {
        const angle = arm * (Math.PI / 2) + t * 4.2
        const radius = 70 + t * 186
        g.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
      }
      g.strokeStyle = 'rgba(0,0,0,0.5)'
      g.lineWidth = 26
      g.stroke()
    }
    return new THREE.CanvasTexture(c)
  }

  /** Anneau fin et lumineux : l'anneau de photons, aussi utilisé pour l'onde de choc finale. */
  function makeThinRingTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 256
    const g = c.getContext('2d')!
    const gradient = g.createRadialGradient(128, 128, 96, 128, 128, 126)
    gradient.addColorStop(0, 'rgba(255,255,255,0)')
    gradient.addColorStop(0.7, 'rgba(255,230,190,0.95)')
    gradient.addColorStop(1, 'rgba(255,150,60,0)')
    g.fillStyle = gradient
    g.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(c)
  }

  function blackHole(ndcX: number, ndcY: number, onEnd: (kills: LaboratoryKill[]) => void, onDeploy?: () => void) {
    pointer.set(ndcX, ndcY)
    raycaster.setFromCamera(pointer, camera)
    const centre = raycaster.ray.at(HOLE_DEPTH, new THREE.Vector3())
    launchProjectile('hole', centre, () => {
      onDeploy?.()
      deployHole(centre, onEnd)
    })
  }

  function deployHole(centre: THREE.Vector3, onEnd: (kills: LaboratoryKill[]) => void) {
    const group = new THREE.Group()
    group.position.copy(centre)
    group.rotation.set(1.05, 0, THREE.MathUtils.randFloatSpread(0.5))
    scene.add(group)

    const diskTexture = makeDiskTexture()
    const ringTexture = makeThinRingTexture()
    const disposables: Array<{ dispose: () => void }> = [diskTexture, ringTexture]
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item)
      return item
    }
    const diskGeometry = track(new THREE.PlaneGeometry(9.6, 9.6))
    const makeDisk = (scale: number, opacity: number) => {
      const material = track(new THREE.MeshBasicMaterial({
        map: diskTexture,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }))
      material.toneMapped = false
      const spinner = new THREE.Group()
      const plane = new THREE.Mesh(diskGeometry, material)
      plane.rotation.x = -Math.PI / 2
      plane.scale.setScalar(scale)
      spinner.add(plane)
      group.add(spinner)
      return { spinner, material }
    }
    const diskA = makeDisk(1, 0.7)
    const diskB = makeDisk(0.72, 0.5)
    const coreGeometry = track(new THREE.SphereGeometry(1, 28, 20))
    const coreMaterial = track(new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }))
    group.add(new THREE.Mesh(coreGeometry, coreMaterial))
    const photonGeometry = track(new THREE.TorusGeometry(1.12, 0.05, 8, 64))
    const photonMaterial = track(new THREE.MeshBasicMaterial({ color: 0xFFEFD0, fog: false }))
    photonMaterial.toneMapped = false
    const photon = new THREE.Mesh(photonGeometry, photonMaterial)
    photon.rotation.x = Math.PI / 2
    group.add(photon)

    // Lentille gravitationnelle : un anneau qui fait toujours face à l'écran, plus un halo rouge.
    const lensMaterial = track(new THREE.SpriteMaterial({
      map: ringTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
    }))
    lensMaterial.toneMapped = false
    const lens = new THREE.Sprite(lensMaterial)
    lens.scale.setScalar(5.2)
    group.add(lens)
    const glowMaterial = track(new THREE.SpriteMaterial({
      map: haloTexture,
      color: 0xFF6A2A,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.55,
      fog: false,
    }))
    glowMaterial.toneMapped = false
    const glow = new THREE.Sprite(glowMaterial)
    glow.scale.setScalar(16)
    group.add(glow)

    // Matière aspirée en spirale vers l'horizon.
    const radii = new Float32Array(HOLE_PARTICLES)
    const angles = new Float32Array(HOLE_PARTICLES)
    const positions = new Float32Array(HOLE_PARTICLES * 3)
    for (let i = 0; i < HOLE_PARTICLES; i++) {
      radii[i] = 1.3 + Math.random() * 3.6
      angles[i] = Math.random() * Math.PI * 2
    }
    const particleGeometry = track(new THREE.BufferGeometry())
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const particleMaterial = track(sparkMaterialOf({
      map: sparkTexture,
      color: 0xFFD9A8,
      size: 1.5,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }))
    particleMaterial.toneMapped = false
    const particles = new THREE.Points(particleGeometry, particleMaterial)
    particles.frustumCulled = false
    group.add(particles)

    // Flash et onde de choc de l'effondrement.
    const flashMaterial = track(new THREE.SpriteMaterial({
      map: haloTexture,
      color: 0xFFFFFF,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0,
      fog: false,
    }))
    flashMaterial.toneMapped = false
    const flash = new THREE.Sprite(flashMaterial)
    scene.add(flash)
    const shockMaterial = track(new THREE.SpriteMaterial({
      map: ringTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0,
      fog: false,
    }))
    shockMaterial.toneMapped = false
    const shock = new THREE.Sprite(shockMaterial)
    scene.add(shock)

    const captured = new Set<PlanetBody>()
    const caughtShips = new Map<ShipBody, number>()
    const relative = new THREE.Vector3()
    let age = 0
    let finished = false
    fxList.push({
      update(delta) {
        age += delta
        const collapsing = age > HOLE_DURATION
        const collapseAge = Math.max(0, age - HOLE_DURATION)
        const grow = THREE.MathUtils.smootherstep(Math.min(1, age / 1.1), 0, 1)
        const squeeze = collapsing
          ? Math.max(0, 1 - collapseAge / 0.4) ** 2
          : 1
        // La zone avance avec le champ : le trou noir ne reste pas collé à l'écran.
        centre.z += HOLE_SPEED * delta
        group.position.copy(centre)
        group.scale.setScalar(Math.max(0.001, HOLE_SCALE * grow * squeeze))
        const spin = delta * (collapsing
          ? 9
          : 1.6 + age * 0.25)
        diskA.spinner.rotation.y += spin
        diskB.spinner.rotation.y -= spin * 1.7
        photonMaterial.color.setHSL(0.09, 0.8, 0.8 + 0.1 * Math.sin(age * 9))
        for (let i = 0; i < HOLE_PARTICLES; i++) {
          radii[i] -= (0.5 + 3.2 / radii[i]) * delta
          angles[i] += (4.2 / radii[i]) * delta * (collapsing ? 3 : 1)
          if (radii[i] < 1.1) {
            radii[i] = 4.2 + Math.random() * 1.2
            angles[i] = Math.random() * Math.PI * 2
          }
          positions[i * 3] = Math.cos(angles[i]) * radii[i]
          positions[i * 3 + 1] = Math.sin(angles[i] * 3 + i) * 0.06
          positions[i * 3 + 2] = Math.sin(angles[i]) * radii[i]
        }
        particleGeometry.attributes.position.needsUpdate = true

        if (!collapsing) {
          for (const body of visibleTargets()) {
            if (captured.size >= HOLE_MAX_KILLS)
              break
            if (body.group.position.distanceTo(centre) < HOLE_RADIUS)
              captured.add(body)
          }
          const strength = 0.55 + age * 0.55
          for (const body of captured) {
            body.speed = -FORWARD_SPEED * 0.9
            relative.copy(body.group.position).sub(centre)
            const distance = relative.length()
            const closeness = 1 - Math.min(1, distance / HOLE_RADIUS)
            relative.applyAxisAngle(worldUp, delta * (0.6 + closeness * 5))
            relative.multiplyScalar(Math.max(0, 1 - (1 - Math.exp(-delta * strength)) * (0.6 + closeness)))
            body.group.position.copy(centre).add(relative)
            body.group.scale.setScalar(Math.max(0.15, body.scale * (1 - closeness * 0.8)))
            body.group.rotation.z += delta * closeness * 6
          }
          // Chasseurs : ils perdent le contrôle, tournoient en se rapprochant et finissent broyés.
          for (const body of shipsInFlight()) {
            if (body.kind === 'fighter' && !caughtShips.has(body) && age > 0.5 && body.model.group.position.distanceTo(centre) < HOLE_SHIP_RADIUS) {
              caughtShips.set(body, 0)
              body.held = true
            }
          }
          for (const [body, since] of caughtShips) {
            const time = since + delta
            caughtShips.set(body, time)
            const shipGroup = body.model.group
            relative.copy(shipGroup.position).sub(centre)
            const distance = relative.length()
            const grip = Math.min(1, time / 1.2)
            relative.applyAxisAngle(worldUp, delta * grip * (0.5 + 40 / Math.max(20, distance)))
            relative.multiplyScalar(Math.exp(-delta * grip * (0.7 + time * 0.5)))
            // L'élan du chasseur s'épuise au lieu de s'arrêter net.
            relative.addScaledVector(body.velocity, delta * (1 - grip))
            shipGroup.position.copy(centre).add(relative)
            shipGroup.rotateZ(delta * grip * 7)
            shipGroup.rotateX(delta * grip * 2)
            shipGroup.scale.setScalar(2.4 * THREE.MathUtils.clamp(distance / 45, 0.25, 1))
            if (distance < HOLE_SCALE * 1.6) {
              caughtShips.delete(body)
              shipHitListener?.(damageShip(body, undefined, shipGroup.position, 'hole'))
            }
          }
        }
        else if (!finished) {
          finished = true
          const kills: LaboratoryKill[] = []
          for (const body of captured) {
            kills.push({ type: body.type, rewardMultiplier: body.rewardMultiplier })
            killPlanet(body, 'hole', 1.2)
          }
          captured.clear()
          for (const body of caughtShips.keys())
            shipHitListener?.(damageShip(body, undefined, body.model.group.position, 'hole'))
          caughtShips.clear()
          for (const body of shipsInFlight()) {
            if (body.kind !== 'mother')
              continue
            relative.copy(body.model.group.position).project(camera)
            nearestProjected.copy(centre).project(camera)
            if (Math.hypot(relative.x - nearestProjected.x, relative.y - nearestProjected.y) < 0.8)
              blastMother(body, HOLE_MOTHER_DAMAGE)
          }
          spawnExplosion(centre.clone(), 'relic', 14)
          onEnd(kills)
        }
        if (collapsing) {
          flash.position.copy(centre)
          shock.position.copy(centre)
          flash.scale.setScalar(10 + collapseAge * 120)
          flashMaterial.opacity = Math.max(0, 1 - collapseAge / 0.55)
          shock.scale.setScalar(6 + collapseAge * 190)
          shockMaterial.opacity = Math.max(0, 0.9 - collapseAge / 0.9)
        }
        return collapseAge < 1
      },
      dispose() {
        captured.forEach(body => randomizePlanet(body, false))
        if (!finished)
          onEnd([])
        scene.remove(group)
        scene.remove(flash)
        scene.remove(shock)
        disposables.forEach(item => item.dispose())
      },
    })
  }

  function cleanup() {
    relicMarkerListener = null
    eventListener = null
    shipHitListener = null
    turretListener = null
    ships.slice().forEach(removeShip)
    fxList.forEach(fx => fx.dispose())
    fxList.length = 0
    cancelAnimationFrame(animationFrame)
    resizeObserver.disconnect()

    lasers.forEach((shot) => {
      scene.remove(shot.mesh)
      shot.material.dispose()
    })
    lasers.length = 0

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
    autoBurst,
    setAutoWeapon,
    onTurret,
    setFrenzy,
    setGoldenLasers,
    onRelicMarker,
    nuke,
    blackHole,
    onEvent,
    onShipHit,
    setEventsEnabled,
    triggerEvent,
  }
}
