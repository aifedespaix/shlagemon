import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { PC_LIMITS } from '~/utils/pcFiles'
import { usePcFilesStore } from './pcFiles'

describe('pc files store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('creates files with unique names', () => {
    const files = usePcFilesStore()
    files.createText('documents', 'a.txt', 'x')
    const second = files.createText('documents', 'A.txt', 'y')
    expect(second.ok && files.get(second.id)?.name).toBe('A (2).txt')
  })

  it('lists the pictures of the game in Images without storing them', () => {
    const files = usePcFilesStore()
    expect(files.children('images').length).toBeGreaterThan(0)
    expect(files.count).toBe(0)
    files.setWallpaper('asset:village-paume')
    expect(files.wallpaper).toBe('asset:village-paume')
  })

  it('moves to the trash, restores and purges', () => {
    const files = usePcFilesStore()
    const folder = files.createFolder('documents', 'Dossier')
    if (!folder.ok)
      throw new Error('folder')
    const file = files.createText(folder.id, 'n.txt')
    if (!file.ok)
      throw new Error('file')
    files.trash(folder.id)
    expect(files.trashed.map(n => n.id)).toEqual([folder.id])
    files.restore(folder.id)
    expect(files.get(folder.id)?.parent).toBe('documents')
    files.trash(folder.id)
    expect(files.emptyTrash()).toBe(1)
    expect(files.get(file.id)).toBeUndefined()
  })

  it('refuses to move a folder into itself', () => {
    const files = usePcFilesStore()
    const a = files.createFolder('documents', 'a')
    if (!a.ok)
      throw new Error('a')
    const b = files.createFolder(a.id, 'b')
    if (!b.ok)
      throw new Error('b')
    expect(files.move(a.id, b.id)).toBe(false)
    expect(files.move(b.id, 'desktop')).toBe(true)
  })

  it('limits the depth, the number and the weight', () => {
    const files = usePcFilesStore()
    let parent = 'documents'
    for (let i = 0; i < PC_LIMITS.depth - 1; i++) {
      const r = files.createFolder(parent, `d${i}`)
      if (!r.ok)
        throw new Error('depth')
      parent = r.id
    }
    expect(files.createFolder(parent, 'too deep')).toEqual({ ok: false, reason: 'depth' })
    const big = 'x'.repeat(PC_LIMITS.textLength)
    let result = files.createText('desktop', 't0', big)
    for (let i = 1; i < 12 && result.ok; i++)
      result = files.createText('desktop', `t${i}`, big)
    expect(result).toEqual({ ok: false, reason: 'full' })
    expect(files.usage).toBeLessThanOrEqual(PC_LIMITS.disk)
  })

  it('forgets the wallpaper and the icon of a deleted file', () => {
    const files = usePcFilesStore()
    const img = files.createImage('images', 'd.png', 'a6144')
    if (!img.ok)
      throw new Error('img')
    files.setWallpaper(img.id)
    files.placeIcon(img.id, { col: 1, row: 1 })
    files.trash(img.id)
    expect(files.wallpaper).toBeNull()
    expect(files.slots[img.id]).toBeUndefined()
  })
})
