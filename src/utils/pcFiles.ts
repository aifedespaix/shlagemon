/**
 * Pure helpers of the virtual disk of the cybercafé computers ("Shlag'Drive"):
 * limits, file names, and the compact format of the Paint drawings.
 */

export const PC_LIMITS = {
  /** Files and folders the player can have. */
  nodes: 200,
  /** Characters of one text file. */
  textLength: 20_000,
  /** Total weight of the texts and the drawings, in bytes. */
  disk: 200 * 1024,
  /** Characters of a file or folder name. */
  nameLength: 40,
  /** Depth of the folders, the system folders being level 1. */
  depth: 6,
} as const

/** Size of a Paint drawing, in pixels. */
export const PAINT_WIDTH = 96
export const PAINT_HEIGHT = 64

/** The 16 colours of Paint: a drawing only stores the index of each pixel. */
export const PAINT_COLORS = [
  '#000000',
  '#ffffff',
  '#7f7f7f',
  '#c3c3c3',
  '#b91c1c',
  '#f97316',
  '#facc15',
  '#16a34a',
  '#0ea5e9',
  '#1d4ed8',
  '#7c3aed',
  '#db2777',
  '#78350f',
  '#fcd9b6',
  '#14532d',
  '#0f172a',
] as const

/** Name without slashes, trimmed and cut: empty when nothing is left. */
export function cleanName(raw: string): string {
  return raw.replace(/[\\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, PC_LIMITS.nameLength)
}

/** `name` made unique among `siblings` by adding " (2)", " (3)" before the extension. */
export function uniqueName(name: string, siblings: readonly string[]): string {
  const taken = new Set(siblings.map(s => s.toLowerCase()))
  if (!taken.has(name.toLowerCase()))
    return name
  const dot = name.lastIndexOf('.')
  const hasExt = dot > 0
  const base = hasExt
    ? name.slice(0, dot)
    : name
  const ext = hasExt
    ? name.slice(dot)
    : ''
  for (let i = 2; ; i++) {
    const candidate = `${base} (${i})${ext}`
    if (!taken.has(candidate.toLowerCase()))
      return candidate
  }
}

/** Adds `ext` (with its dot) when the name does not end with it already. */
export function withExtension(name: string, ext: string): string {
  return name.toLowerCase().endsWith(ext)
    ? name
    : `${name.slice(0, PC_LIMITS.nameLength - ext.length)}${ext}`
}

/**
 * Encodes the colour index (0-15) of each pixel as runs: a letter `a`-`p` for the
 * colour followed by the length of the run, e.g. `a12b3`.
 */
export function encodePixels(indexes: ArrayLike<number>): string {
  let out = ''
  let i = 0
  while (i < indexes.length) {
    const color = indexes[i]
    let run = 1
    while (i + run < indexes.length && indexes[i + run] === color)
      run++
    out += String.fromCharCode(97 + color) + run
    i += run
  }
  return out
}

/** Reverse of {@link encodePixels}. Anything unexpected gives a white drawing. */
export function decodePixels(code: string, length = PAINT_WIDTH * PAINT_HEIGHT): Uint8Array {
  const pixels = new Uint8Array(length).fill(1)
  const re = /([a-p])(\d+)/g
  let pos = 0
  let match = re.exec(code)
  while (match && pos < length) {
    const color = match[1].charCodeAt(0) - 97
    const run = Math.min(Number(match[2]), length - pos)
    pixels.fill(color, pos, pos + run)
    pos += run
    match = re.exec(code)
  }
  return pixels
}

/** Weight of a drawing in the save, in bytes. */
export function pixelsWeight(code: string): number {
  return code.length
}

/** A blank drawing. */
export function blankPixels(): Uint8Array {
  return new Uint8Array(PAINT_WIDTH * PAINT_HEIGHT).fill(1)
}
