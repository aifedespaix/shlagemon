import { StorageSerializers } from '@vueuse/core'
import CryptoJS from 'crypto-js'
import lzString from 'lz-string'

const { compressToUint8Array, decompressFromUint8Array } = lzString

export const DEFAULT_SAVE_KEY = 'shlagemon-save-key'

export const PERSISTED_STORE_KEYS = [
  'achievements',
  'achievementsFilter',
  'ambush',
  'anomaly',
  'appeau',
  'autoPotion',
  'autoShooter',
  'badgeBox',
  'ball',
  'bar',
  'battleStats',
  'breeding',
  'casino',
  'combos',
  'couch',
  'cosmetics',
  'deckFilter',
  'dexFinished',
  'dexFilter',
  'dialog',
  'disease',
  'dojo',
  'egg',
  'eggBox',
  'eggPity',
  'emmosuce',
  'equipment',
  'etron',
  'factory',
  'festival',
  'finalBoss',
  'game',
  'gameState',
  'inventory',
  'inventoryFilter',
  'itemUsage',
  'kingPotion',
  'laboratory',
  'laboratoryExpedition',
  'lootBox',
  'loginCalendar',
  'mainPanel',
  'manualAttackStats',
  'miniGame',
  'multiExp',
  'multiExpAuto',
  'musicLibrary',
  'nightclub',
  'pcApps',
  'pcFiles',
  'pcGames',
  'pcSecrets',
  'player',
  'playtime',
  'potionInfo',
  'quests',
  'resistance',
  'shlagedex',
  'shlinder',
  'room',
  'shopFilter',
  'shortcuts',
  'slipRoad',
  'spaceCroa',
  'splotireichy',
  'stats',
  'throwables',
  'villageF',
  'workbench',
  'zone',
  'zoneFavorite',
  'zoneProgress',
  'zoneVisit',
] as const

export type PersistedStoreId = typeof PERSISTED_STORE_KEYS[number]
export type GameSave = Partial<Record<PersistedStoreId, unknown>>

const BASE62_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const BASE62 = BASE62_ALPHABET.length

// Conversion « diviser pour régner » en BigInt : la version octet par octet était
// quadratique et figeait le téléphone plusieurs dizaines de secondes sur une grosse partie.
const BASE62_LEAF = 32

/** 62^(32·2^i), jusqu'à couvrir la longueur demandée. */
function base62Powers(digits: number): bigint[] {
  const powers = [BigInt(BASE62) ** BigInt(BASE62_LEAF)]
  for (let width = BASE62_LEAF * 2; width < digits; width *= 2)
    powers.push(powers[powers.length - 1] * powers[powers.length - 1])
  return powers
}

export function base62Encode(bytes: Uint8Array): string {
  if (bytes.length === 0)
    return ''
  const value = BigInt(`0x${Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')}`)
  // Un octet donne au plus 1,35 caractère.
  const powers = base62Powers(Math.ceil(bytes.length * 1.35) + 1)
  const base = BigInt(BASE62)

  function digits(n: bigint, level: number): string {
    if (level < 0) {
      let out = ''
      for (let i = 0; i < BASE62_LEAF; i++) {
        out = BASE62_ALPHABET[Number(n % base)] + out
        n /= base
      }
      return out
    }
    return digits(n / powers[level], level - 1) + digits(n % powers[level], level - 1)
  }

  return digits(value, powers.length - 1).replace(/^0+(?=.)/, '')
}

export function base62Decode(str: string): Uint8Array {
  if (!str)
    return new Uint8Array(0)
  const powers = base62Powers(str.length)
  const base = BigInt(BASE62)

  function read(start: number, end: number): bigint {
    if (end - start <= BASE62_LEAF) {
      let n = 0n
      for (let i = start; i < end; i++) {
        const digit = BASE62_ALPHABET.indexOf(str[i])
        if (digit === -1)
          throw new Error('Invalid character')
        n = n * base + BigInt(digit)
      }
      return n
    }
    let level = 0
    while (BASE62_LEAF * 2 ** (level + 1) < end - start)
      level++
    const split = end - BASE62_LEAF * 2 ** level
    return read(start, split) * powers[level] + read(split, end)
  }

  let hex = read(0, str.length).toString(16)
  if (hex.length % 2)
    hex = `0${hex}`
  return Uint8Array.from({ length: hex.length / 2 }, (_, i) => Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16))
}

function uint8ArrayToWordArray(u8: Uint8Array): CryptoJS.lib.WordArray {
  const words: number[] = []
  for (let i = 0; i < u8.length; i++)
    words[i >>> 2] |= u8[i] << (24 - (i % 4) * 8)
  return CryptoJS.lib.WordArray.create(words, u8.length)
}

function wordArrayToUint8Array(wordArray: CryptoJS.lib.WordArray): Uint8Array {
  const { words, sigBytes } = wordArray
  const result = new Uint8Array(sigBytes)
  for (let i = 0; i < sigBytes; i++)
    result[i] = (words[i >>> 2] >>> (24 - (i % 4) * 8)) & 0xFF
  return result
}

export function collectSave(): GameSave {
  const save: GameSave = {}
  for (const key of PERSISTED_STORE_KEYS) {
    const stored = useStorage<string | null>(key, null, undefined, {
      serializer: StorageSerializers.string,
      writeDefaults: false,
    })
    const raw = stored.value
    if (raw !== null) {
      try {
        save[key] = JSON.parse(raw)
      }
      catch {
        save[key] = raw
      }
    }
  }
  return save
}

export function applySave(save: GameSave): void {
  // Une sauvegarde d'avant les quêtes ne doit pas hériter de celles en cours :
  // elles seront relues depuis la partie importée.
  // Même chose pour les applications du PC, déduites de la partie.
  for (const key of ['quests', 'pcApps']) {
    if (!(key in save))
      useStorage<string | null>(key, null, undefined, { flush: 'sync' }).value = null
  }
  for (const [key, value] of Object.entries(save) as [PersistedStoreId, unknown][]) {
    useStorage<string | null>(key, null, undefined, {
      serializer: StorageSerializers.string,
    }).value = JSON.stringify(value)
  }
}

/** Étapes de la génération : chaque `yield` donne la part accomplie (0 à 1). */
function* exportSteps(save: GameSave, secret: string): Generator<number, string> {
  const json = JSON.stringify(save)
  yield 0.1
  const compressed = compressToUint8Array(json)
  yield 0.45
  const hash = CryptoJS.MD5(uint8ArrayToWordArray(compressed))
  const hashBytes = wordArrayToUint8Array(hash)
  const payload = new Uint8Array(compressed.length + hashBytes.length)
  payload.set(compressed)
  payload.set(hashBytes, compressed.length)
  const key = CryptoJS.SHA256(secret)
  const iv = CryptoJS.enc.Hex.parse('00000000000000000000000000000000')
  const encrypted = CryptoJS.AES.encrypt(
    uint8ArrayToWordArray(payload),
    key,
    { iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 },
  ).ciphertext
  const encryptedBytes = wordArrayToUint8Array(encrypted)
  yield 0.75
  return base62Encode(encryptedBytes)
}

export function exportSave(save: GameSave, secret = DEFAULT_SAVE_KEY): string {
  const steps = exportSteps(save, secret)
  let step = steps.next()
  while (!step.done)
    step = steps.next()
  return step.value
}

/** Comme `exportSave`, en laissant l'écran se redessiner entre les étapes. */
export async function exportSaveWithProgress(save: GameSave, onProgress: (ratio: number) => void, secret = DEFAULT_SAVE_KEY): Promise<string> {
  const paint = () => new Promise<void>(resolve => setTimeout(resolve, 60))
  const steps = exportSteps(save, secret)
  onProgress(0)
  await paint()
  let step = steps.next()
  while (!step.done) {
    onProgress(step.value)
    await paint()
    step = steps.next()
  }
  onProgress(1)
  return step.value
}

export function importSave(code: string, secret = DEFAULT_SAVE_KEY): GameSave | null {
  try {
    const decoded = base62Decode(code.trim())
    // La conversion perd les octets nuls de tête : on les rend (le chiffré est un multiple de 16).
    const encryptedBytes = new Uint8Array(Math.ceil(decoded.length / 16) * 16)
    encryptedBytes.set(decoded, encryptedBytes.length - decoded.length)
    const key = CryptoJS.SHA256(secret)
    const iv = CryptoJS.enc.Hex.parse('00000000000000000000000000000000')
    const decrypted = CryptoJS.AES.decrypt(
      {
        ciphertext: uint8ArrayToWordArray(encryptedBytes),
      } as CryptoJS.lib.CipherParams,
      key,
      { iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 },
    )
    const payload = wordArrayToUint8Array(decrypted)
    if (payload.length <= 16)
      return null
    const data = payload.slice(0, -16)
    const storedHash = payload.slice(-16)
    const actualHash = wordArrayToUint8Array(CryptoJS.MD5(uint8ArrayToWordArray(data)))
    for (let i = 0; i < 16; i++) {
      if (storedHash[i] !== actualHash[i])
        return null
    }
    const json = decompressFromUint8Array(data)
    if (!json)
      return null
    return JSON.parse(json) as GameSave
  }
  catch {
    return null
  }
}
