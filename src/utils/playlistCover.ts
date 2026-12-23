import type { MusicArt } from '~/data/musicArt'
import { getMusicArt } from '~/data/musicArt'
import { pcAssetImages } from '~/data/pc/images'
import { usePcFilesStore } from '~/stores/pcFiles'
import { pixelsToDataUrl } from '~/utils/pcImage'

/**
 * Pictures a playlist can wear. The choice is saved as a short reference:
 * `track:<music id>`, `mon:<shlagemon id>`, `wall:<wallpaper id>` or
 * `file:<drawing id>`.
 */
export function monsterArt(id: string): MusicArt {
  let hue = 0
  for (const ch of id)
    hue = (hue * 31 + ch.charCodeAt(0)) % 360
  return { src: `/shlagemons/${id}/${id}-w512.webp`, fit: 'icon', hue }
}

/**
 * Picture behind a reference, or undefined when it is gone (a drawing that was
 * deleted or thrown away): the playlist then shows its mosaic again.
 */
export function resolvePlaylistCover(ref: string | undefined): MusicArt | undefined {
  if (!ref)
    return undefined
  const cut = ref.indexOf(':')
  const kind = ref.slice(0, cut)
  const id = ref.slice(cut + 1)
  if (kind === 'track')
    return getMusicArt(id)
  if (kind === 'mon')
    return monsterArt(id)
  if (kind === 'wall') {
    const wall = pcAssetImages.find(a => a.id === id)
    return wall
      ? { src: wall.src, fit: 'scene', hue: 0 }
      : undefined
  }
  if (kind !== 'file')
    return undefined
  const files = usePcFilesStore()
  const node = files.get(id)
  if (!node?.pixels || files.isInside(id, 'trash'))
    return undefined
  return {
    src: pixelsToDataUrl(node.pixels),
    fit: 'pixel',
    hue: 0,
  }
}
