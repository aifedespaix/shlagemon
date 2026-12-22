/**
 * Formes et textures procédurales des astéroïdes et planètes du labo : surfaces
 * rocheuses cratérisées, rouille, glace, gaz en bandes, lave, or et cristal, sur
 * des sphères irrégulières. Tout est généré une fois au lancement de la scène.
 */
import * as THREE from 'three'

export type SurfaceKind = 'rock' | 'rust' | 'ice' | 'gas' | 'lava' | 'gold' | 'crystal'

export interface Surface {
  map: THREE.CanvasTexture
  bump: THREE.CanvasTexture
}

export interface PlanetAssets {
  surfaces: Record<SurfaceKind, Surface>
  /** Sphères irrégulières des roches et planètes. */
  rockGeometries: THREE.BufferGeometry[]
  /** Forme anguleuse des astéroïdes dorés et volatils. */
  crystalGeometry: THREE.BufferGeometry
  /** Sphère lisse des Taurus. */
  smoothGeometry: THREE.BufferGeometry
  moonGeometry: THREE.BufferGeometry
  dispose: () => void
}

const TEXTURE_WIDTH = 384
const TEXTURE_HEIGHT = 192

function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

const smooth = (t: number) => t * t * (3 - 2 * t)

function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const xf = smooth(x - xi)
  const yf = smooth(y - yi)
  const zf = smooth(z - zi)
  const lerp = THREE.MathUtils.lerp
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz)
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), xf), lerp(c(0, 1, 0), c(1, 1, 0), xf), yf),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), xf), lerp(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  )
}

function fbm(x: number, y: number, z: number, octaves = 4): number {
  let sum = 0
  let amplitude = 0.5
  let total = 0
  let frequency = 1
  for (let i = 0; i < octaves; i++) {
    sum += noise3(x * frequency, y * frequency, z * frequency) * amplitude
    total += amplitude
    amplitude *= 0.5
    frequency *= 2.05
  }
  return sum / total
}

type Rgb = [number, number, number]

function hex(value: number): Rgb {
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const k = THREE.MathUtils.clamp(t, 0, 1)
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
}

/** Renvoie la couleur et la hauteur (0..1) en un point de la surface (coordonnées cylindriques sans couture). */
type Painter = (x: number, y: number, z: number, v: number) => { color: Rgb, height: number }

function paint(painter: Painter, craters: number): Surface {
  const map = document.createElement('canvas')
  map.width = TEXTURE_WIDTH
  map.height = TEXTURE_HEIGHT
  const bump = document.createElement('canvas')
  bump.width = TEXTURE_WIDTH
  bump.height = TEXTURE_HEIGHT
  const mapContext = map.getContext('2d')!
  const bumpContext = bump.getContext('2d')!
  const colors = mapContext.createImageData(TEXTURE_WIDTH, TEXTURE_HEIGHT)
  const heights = bumpContext.createImageData(TEXTURE_WIDTH, TEXTURE_HEIGHT)
  const seed = Math.random() * 100
  for (let py = 0; py < TEXTURE_HEIGHT; py++) {
    const v = py / (TEXTURE_HEIGHT - 1)
    for (let px = 0; px < TEXTURE_WIDTH; px++) {
      const angle = (px / TEXTURE_WIDTH) * Math.PI * 2
      const { color, height } = painter(Math.cos(angle) * 1.4 + seed, Math.sin(angle) * 1.4 + seed, (v - 0.5) * 2.4 + seed, v)
      const index = (py * TEXTURE_WIDTH + px) * 4
      colors.data[index] = color[0]
      colors.data[index + 1] = color[1]
      colors.data[index + 2] = color[2]
      colors.data[index + 3] = 255
      const grey = Math.round(THREE.MathUtils.clamp(height, 0, 1) * 255)
      heights.data[index] = grey
      heights.data[index + 1] = grey
      heights.data[index + 2] = grey
      heights.data[index + 3] = 255
    }
  }
  mapContext.putImageData(colors, 0, 0)
  bumpContext.putImageData(heights, 0, 0)
  for (let i = 0; i < craters; i++) {
    const cx = Math.random() * TEXTURE_WIDTH
    const cy = TEXTURE_HEIGHT * (0.12 + Math.random() * 0.76)
    const radius = 3 + Math.random() ** 2.2 * 26
    const stretch = 1 / Math.max(0.35, Math.sin((cy / TEXTURE_HEIGHT) * Math.PI))
    for (const [context, rim, inner] of [
      [mapContext, 'rgba(255,255,255,0.22)', 'rgba(0,0,0,0.38)'],
      [bumpContext, 'rgba(255,255,255,0.55)', 'rgba(0,0,0,0.7)'],
    ] as const) {
      const gradient = context.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius)
      gradient.addColorStop(0, inner)
      gradient.addColorStop(0.78, 'rgba(0,0,0,0.05)')
      gradient.addColorStop(0.92, rim)
      gradient.addColorStop(1, 'rgba(0,0,0,0)')
      context.save()
      context.translate(cx, cy)
      context.scale(stretch, 1)
      context.translate(-cx, -cy)
      context.fillStyle = gradient
      context.beginPath()
      context.arc(cx, cy, radius, 0, Math.PI * 2)
      context.fill()
      context.restore()
    }
  }
  const mapTexture = new THREE.CanvasTexture(map)
  mapTexture.colorSpace = THREE.SRGBColorSpace
  mapTexture.wrapS = THREE.RepeatWrapping
  mapTexture.anisotropy = 4
  const bumpTexture = new THREE.CanvasTexture(bump)
  bumpTexture.wrapS = THREE.RepeatWrapping
  return { map: mapTexture, bump: bumpTexture }
}

const ridged = (value: number) => 1 - Math.abs(2 * value - 1)

function buildSurfaces(): Record<SurfaceKind, Surface> {
  const rockLow = hex(0x4A423B)
  const rockHigh = hex(0x9A8F84)
  const rustLow = hex(0x4F2A1D)
  const rustHigh = hex(0xC2703F)
  const iceLow = hex(0x6C86A6)
  const iceHigh = hex(0xEAF4FF)
  return {
    rock: paint((x, y, z) => {
      const h = fbm(x * 1.6, y * 1.6, z * 1.6, 5)
      const detail = fbm(x * 9, y * 9, z * 9, 3)
      const height = h * 0.7 + detail * 0.3
      return {
        color: mix(rockLow, rockHigh, height * 1.25 - 0.1),
        height,
      }
    }, 46),
    rust: paint((x, y, z) => {
      const h = fbm(x * 1.4, y * 1.4, z * 1.4, 5)
      const canyon = ridged(fbm(x * 2.4 + 7, y * 2.4, z * 2.4, 3))
      const height = h * 0.6 + (1 - canyon ** 3) * 0.4
      return {
        color: mix(rustLow, rustHigh, height * 1.2 - canyon * 0.18),
        height,
      }
    }, 30),
    ice: paint((x, y, z) => {
      const h = fbm(x * 1.8, y * 1.8, z * 1.8, 4)
      const crack = ridged(fbm(x * 3.1, y * 3.1 + 3, z * 3.1, 3))
      const dark = Math.max(0, crack - 0.88) * 7
      return {
        color: mix(mix(iceLow, iceHigh, h * 1.3), hex(0x2B3F5C), dark),
        height: h * 0.8 - dark * 0.3,
      }
    }, 24),
    gas: paint((x, y, z, v) => {
      const turbulence = fbm(x * 1.2, y * 1.2, z * 0.6, 4)
      const band = 0.5 + 0.5 * Math.sin((v * 9 + turbulence * 2.6) * Math.PI * 2)
      const base = mix(hex(0xE6CFA2), hex(0x9C5B38), band)
      return {
        color: mix(base, hex(0xF6EBD0), fbm(x * 4, y * 4, z * 2, 3) * 0.35),
        height: 0.5 + band * 0.05,
      }
    }, 0),
    lava: paint((x, y, z) => {
      const h = fbm(x * 1.8, y * 1.8, z * 1.8, 4)
      const crack = ridged(fbm(x * 2.8, y * 2.8, z * 2.8, 4))
      const glow = THREE.MathUtils.smoothstep(crack, 0.84, 0.97)
      const crust = mix(hex(0x160A08), hex(0x4A2118), h)
      return {
        color: mix(crust, mix(hex(0xFF5A14), hex(0xFFD36A), glow), glow),
        height: h * (1 - glow * 0.6),
      }
    }, 0),
    gold: paint((x, y, z) => {
      const h = fbm(x * 2, y * 2, z * 2, 5)
      const vein = THREE.MathUtils.smoothstep(ridged(fbm(x * 3.3, y * 3.3, z * 3.3, 3)), 0.8, 0.96)
      return {
        color: mix(mix(hex(0x8A5A12), hex(0xFFC93C), h * 1.3), hex(0xFFF3B0), vein),
        height: h * 0.7 + vein * 0.3,
      }
    }, 10),
    crystal: paint((x, y, z) => {
      const h = fbm(x * 2, y * 2, z * 2, 4)
      const vein = THREE.MathUtils.smoothstep(ridged(fbm(x * 3, y * 3 + 5, z * 3, 3)), 0.78, 0.95)
      return {
        color: mix(mix(hex(0x232A7A), hex(0x8CB6FF), h * 1.2), hex(0xB8FFFF), vein),
        height: h * 0.6 + vein * 0.4,
      }
    }, 0),
  }
}

/** Sphère déformée par du bruit : normales lissées, y compris sur la couture des textures. */
function lumpyGeometry(seed: number, amplitude: number, widthSegments: number, heightSegments: number, stretch: THREE.Vector3): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, widthSegments, heightSegments)
  const position = geometry.attributes.position as THREE.BufferAttribute
  const vertex = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i)
    const direction = vertex.clone().normalize()
    const lump = fbm(direction.x * 1.9 + seed, direction.y * 1.9 + seed, direction.z * 1.9 + seed, 4)
    const small = fbm(direction.x * 6 + seed, direction.y * 6, direction.z * 6, 2)
    const radius = 1 + amplitude * ((lump - 0.5) * 2 + (small - 0.5) * 0.5)
    vertex.copy(direction).multiplyScalar(radius).multiply(stretch)
    position.setXYZ(i, vertex.x, vertex.y, vertex.z)
  }
  geometry.computeVertexNormals()
  const normal = geometry.attributes.normal as THREE.BufferAttribute
  const shared = new Map<string, THREE.Vector3>()
  const key = (index: number) => `${position.getX(index).toFixed(4)},${position.getY(index).toFixed(4)},${position.getZ(index).toFixed(4)}`
  for (let i = 0; i < position.count; i++) {
    const k = key(i)
    const sum = shared.get(k) ?? new THREE.Vector3()
    sum.add(vertex.fromBufferAttribute(normal, i))
    shared.set(k, sum)
  }
  for (let i = 0; i < position.count; i++) {
    const sum = shared.get(key(i))!.clone().normalize()
    normal.setXYZ(i, sum.x, sum.y, sum.z)
  }
  return geometry
}

/** Fabrique les formes et textures partagées par tous les astéroïdes de la scène. */
export function createPlanetAssets(): PlanetAssets {
  const surfaces = buildSurfaces()
  const rockGeometries = [
    lumpyGeometry(1.3, 0.22, 36, 26, new THREE.Vector3(1, 0.9, 1.05)),
    lumpyGeometry(7.1, 0.3, 36, 26, new THREE.Vector3(1.12, 0.85, 0.95)),
    lumpyGeometry(13.7, 0.16, 36, 26, new THREE.Vector3(0.95, 1, 1)),
    lumpyGeometry(21.4, 0.36, 36, 26, new THREE.Vector3(1.2, 0.8, 1)),
    lumpyGeometry(29.9, 0.1, 36, 26, new THREE.Vector3(1, 1, 1)),
  ]
  const crystalGeometry = new THREE.IcosahedronGeometry(1, 1)
  const crystalPosition = crystalGeometry.attributes.position as THREE.BufferAttribute
  const point = new THREE.Vector3()
  for (let i = 0; i < crystalPosition.count; i++) {
    point.fromBufferAttribute(crystalPosition, i)
    const radius = 0.85 + hash(Math.round(point.x * 100), Math.round(point.y * 100), Math.round(point.z * 100)) * 0.4
    point.normalize().multiplyScalar(radius)
    crystalPosition.setXYZ(i, point.x, point.y, point.z)
  }
  crystalGeometry.computeVertexNormals()
  const smoothGeometry = new THREE.SphereGeometry(1, 40, 28)
  const moonGeometry = lumpyGeometry(41.2, 0.28, 16, 12, new THREE.Vector3(1, 1, 1))
  return {
    surfaces,
    rockGeometries,
    crystalGeometry,
    smoothGeometry,
    moonGeometry,
    dispose() {
      Object.values(surfaces).forEach((surface) => {
        surface.map.dispose()
        surface.bump.dispose()
      })
      rockGeometries.forEach(geometry => geometry.dispose())
      crystalGeometry.dispose()
      smoothGeometry.dispose()
      moonGeometry.dispose()
    },
  }
}
