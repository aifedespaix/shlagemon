import { defineStore } from 'pinia'
import { PC_FOUND_FOLDER, pcDocument, pcDocuments } from '~/data/pc/documents'
import { pcAssetImages } from '~/data/pc/images'
import { notifyAchievement } from '~/stores/achievements'
import { cleanName, PC_LIMITS, pixelsWeight, uniqueName } from '~/utils/pcFiles'

export type PcNodeKind = 'folder' | 'text' | 'image'

/** A file or a folder of the player. */
export interface PcNode {
  id: string
  kind: PcNodeKind
  name: string
  /** Id of the folder that holds it: a system folder or `trash`. */
  parent: string
  /** Content of a text file. */
  text?: string
  /** Drawing of an image, see `encodePixels`. */
  pixels?: string
  /** Folder it was in before the trash. */
  from?: string
  /** A program left by another customer: running it has consequences. */
  program?: boolean
  /** A found file never opened. */
  unread?: boolean
}

/** Cell of the desktop grid. */
export interface PcSlot {
  col: number
  row: number
}

/** Folders that cannot be renamed, moved or deleted. */
export const PC_SYSTEM_FOLDERS = ['desktop', 'documents', 'images'] as const
export type PcSystemFolder = typeof PC_SYSTEM_FOLDERS[number]
export const PC_TRASH = 'trash'
const ASSET_PREFIX = 'asset:'
const DOC_PREFIX = 'doc:'

export function isSystemFolder(id: string): id is PcSystemFolder {
  return (PC_SYSTEM_FOLDERS as readonly string[]).includes(id)
}

/**
 * The virtual disk shared by every cybercafé computer: folders, texts and
 * Paint drawings, plus the wallpaper and the place of the desktop icons.
 * Pictures that come with the game are listed in `images` but never stored.
 */
export const usePcFilesStore = defineStore('pcFiles', () => {
  const nodes = ref<Record<string, PcNode>>({})
  /** Id of the wallpaper picture, or null for the one of the village. */
  const wallpaper = ref<string | null>(null)
  /** Cell of each desktop icon (app id or file id). */
  const slots = ref<Record<string, PcSlot>>({})
  let counter = 0

  /** A picture of the game, as a node. */
  function assetNode(id: string): PcNode | undefined {
    const asset = pcAssetImages.find(a => `${ASSET_PREFIX}${a.id}` === id)
    return asset
      ? {
          id,
          kind: 'image',
          name: asset.name,
          parent: 'images',
        }
      : undefined
  }

  /** A file that comes with the game (picture or found file): read only. */
  function isAsset(id: string) {
    return id.startsWith(ASSET_PREFIX) || id.startsWith(DOC_PREFIX)
  }

  /** A file (or the folder) left by other customers, once it has appeared. */
  function docNode(id: string): PcNode | undefined {
    if (!id.startsWith(DOC_PREFIX))
      return undefined
    const locale = useLocaleStore().locale
    if (id === PC_FOUND_FOLDER) {
      return {
        id,
        kind: 'folder',
        name: locale === 'fr'
          ? 'Oubliés par les clients'
          : 'Left behind',
        parent: 'documents',
      }
    }
    const secrets = usePcSecretsStore()
    const entry = pcDocument(id)
    return entry && secrets.found[id]
      ? {
          id,
          kind: entry.kind === 'photo'
            ? 'image'
            : 'text',
          name: entry.name[locale],
          parent: entry.folder,
          program: entry.kind === 'program',
          unread: !secrets.read[id],
        }
      : undefined
  }

  /** Url of a picture of the game (undefined for the drawings). */
  function assetSrc(id: string): string | undefined {
    return pcAssetImages.find(a => `${ASSET_PREFIX}${a.id}` === id)?.src
  }

  function get(id: string): PcNode | undefined {
    return nodes.value[id] ?? assetNode(id) ?? docNode(id)
  }

  /** Content of a folder: folders first, then by name. */
  function children(parent: string): PcNode[] {
    const own = Object.values(nodes.value).filter(n => n.parent === parent)
    const assets = parent === 'images'
      ? pcAssetImages.map(a => assetNode(`${ASSET_PREFIX}${a.id}`)!)
      : []
    const docs = [
      ...(parent === 'documents'
        ? [PC_FOUND_FOLDER]
        : []),
      ...pcDocuments.filter(d => d.folder === parent).map(d => d.id),
    ].flatMap(id => docNode(id) ?? [])
    return [
      ...own,
      ...assets,
      ...docs,
    ].sort((a, b) =>
      (a.kind === 'folder'
        ? 0
        : 1) - (b.kind === 'folder'
        ? 0
        : 1)
      || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
    )
  }

  const trashed = computed(() => children(PC_TRASH))

  /** Folders from the root down to `id` (the id itself included). */
  function chain(id: string): string[] {
    const ids: string[] = []
    for (let cur = id, guard = 0; cur && guard < 20; guard++) {
      ids.unshift(cur)
      cur = get(cur)?.parent ?? ''
    }
    return ids
  }

  function isInside(id: string, ancestor: string) {
    return chain(id).includes(ancestor)
  }

  /** Levels of folders under `id`, itself included. */
  function height(id: string): number {
    const subs = children(id).filter(n => n.kind === 'folder')
    return 1 + Math.max(0, ...subs.map(n => height(n.id)))
  }

  const usage = computed(() => Object.values(nodes.value).reduce(
    (sum, n) => sum + (n.text?.length ?? 0) + (n.pixels
      ? pixelsWeight(n.pixels)
      : 0),
    0,
  ))
  const count = computed(() => Object.keys(nodes.value).length)

  function isFolder(id: string) {
    return isSystemFolder(id) || get(id)?.kind === 'folder'
  }

  /** Whether `extra` more bytes and `more` more nodes fit. */
  function hasRoom(extra = 0, more = 1) {
    return usage.value + extra <= PC_LIMITS.disk && count.value + more <= PC_LIMITS.nodes
  }

  type AddResult = { ok: true, id: string } | { ok: false, reason: 'full' | 'depth' | 'missing' }

  function add(kind: PcNodeKind, parent: string, rawName: string, extra: Partial<PcNode> = {}): AddResult {
    if (!isFolder(parent) || parent === PC_TRASH || isAsset(parent))
      return { ok: false, reason: 'missing' }
    const weight = (extra.text?.length ?? 0) + (extra.pixels
      ? pixelsWeight(extra.pixels)
      : 0)
    if (!hasRoom(weight))
      return { ok: false, reason: 'full' }
    if (kind === 'folder' && chain(parent).length + 1 > PC_LIMITS.depth)
      return { ok: false, reason: 'depth' }
    const name = uniqueName(cleanName(rawName) || '?', children(parent).map(n => n.name))
    const id = `f${Date.now().toString(36)}${(counter++).toString(36)}`
    nodes.value[id] = { id, kind, name, parent, ...extra }
    return { ok: true, id }
  }

  const createFolder = (parent: string, name: string) => add('folder', parent, name)
  const createText = (parent: string, name: string, text = '') =>
    add('text', parent, name, {
      text: text.slice(0, PC_LIMITS.textLength),
    })
  const createImage = (parent: string, name: string, pixels: string) =>
    add('image', parent, name, { pixels })

  /** Replaces the content of a text file. False when the disk is full. */
  function writeText(id: string, text: string): boolean {
    const node = nodes.value[id]
    if (!node || node.kind !== 'text')
      return false
    const next = text.slice(0, PC_LIMITS.textLength)
    if (!hasRoom(next.length - (node.text?.length ?? 0), 0))
      return false
    node.text = next
    return true
  }

  function writeImage(id: string, pixels: string): boolean {
    const node = nodes.value[id]
    if (!node || node.kind !== 'image')
      return false
    if (!hasRoom(pixelsWeight(pixels) - pixelsWeight(node.pixels ?? ''), 0))
      return false
    node.pixels = pixels
    return true
  }

  function rename(id: string, rawName: string) {
    const node = nodes.value[id]
    const name = cleanName(rawName)
    if (!node || !name)
      return
    node.name = uniqueName(name, children(node.parent).filter(n => n.id !== id).map(n => n.name))
  }

  /** Moves a node into a folder. False when that is not possible. */
  function move(id: string, to: string): boolean {
    const node = nodes.value[id]
    if (!node || !isFolder(to) || isAsset(to) || to === PC_TRASH || node.parent === to || isInside(to, id))
      return false
    if (node.kind === 'folder' && chain(to).length + height(id) > PC_LIMITS.depth)
      return false
    node.parent = to
    node.name = uniqueName(node.name, children(to).filter(n => n.id !== id).map(n => n.name))
    delete node.from
    return true
  }

  function duplicate(id: string): AddResult | undefined {
    const node = nodes.value[id]
    if (!node || node.kind === 'folder')
      return undefined
    return add(node.kind, node.parent, node.name, { text: node.text, pixels: node.pixels })
  }

  function trash(id: string) {
    const node = nodes.value[id]
    if (!node)
      return
    node.from = node.parent
    node.parent = PC_TRASH
    if (wallpaper.value === id)
      wallpaper.value = null
    delete slots.value[id]
  }

  /** Back to its folder, or to Documents when that folder is gone. */
  function restore(id: string) {
    const node = nodes.value[id]
    if (!node || node.parent !== PC_TRASH)
      return
    const back = node.from && node.from !== PC_TRASH && isFolder(node.from) && get(node.from)?.parent !== PC_TRASH
      ? node.from
      : 'documents'
    node.parent = back
    node.name = uniqueName(node.name, children(back).filter(n => n.id !== id).map(n => n.name))
    delete node.from
  }

  function purge(id: string) {
    for (const child of Object.values(nodes.value).filter(n => n.parent === id))
      purge(child.id)
    delete nodes.value[id]
    delete slots.value[id]
    if (wallpaper.value === id)
      wallpaper.value = null
  }

  /** Deletes everything in the trash for good; returns how many items went. */
  function emptyTrash() {
    const ids = trashed.value.map(n => n.id)
    ids.forEach(purge)
    if (ids.length)
      notifyAchievement({ type: 'tally', key: 'trash' })
    return ids.length
  }

  function setWallpaper(id: string | null) {
    // `tag:` : une affiche de la galerie du Village F, gardée hors du disque virtuel.
    wallpaper.value = id && (id.startsWith('tag:') || (!id.startsWith(DOC_PREFIX) && get(id)?.kind === 'image'))
      ? id
      : null
  }

  function placeIcon(id: string, slot: PcSlot) {
    slots.value[id] = slot
  }

  function reset() {
    nodes.value = {}
    wallpaper.value = null
    slots.value = {}
  }

  return {
    nodes,
    wallpaper,
    slots,
    trashed,
    usage,
    count,
    get,
    isAsset,
    assetSrc,
    children,
    chain,
    isInside,
    isFolder,
    hasRoom,
    createFolder,
    createText,
    createImage,
    writeText,
    writeImage,
    rename,
    move,
    duplicate,
    trash,
    restore,
    purge,
    emptyTrash,
    setWallpaper,
    placeIcon,
    reset,
  }
}, {
  persist: {
    pick: ['nodes', 'wallpaper', 'slots'],
  },
})
