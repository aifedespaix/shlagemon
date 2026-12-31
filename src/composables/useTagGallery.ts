/** Une affiche taguée gardée sur l'appareil. */
export interface TagShot {
  id: string
  /** JPEG en data URL. */
  src: string
  at: number
  fav: boolean
}

/** Au-delà, la plus vieille affiche sans étoile laisse sa place. */
export const TAG_GALLERY_MAX = 30

const DB = 'shlagemon-tags'
const STORE = 'shots'
const shots = shallowRef<TagShot[]>([])
let loading: Promise<void> | null = null

/** Les images sont trop lourdes pour la sauvegarde : elles vivent dans IndexedDB. */
function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined')
      return resolve(undefined)
    const open = indexedDB.open(DB, 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'id' })
    open.onerror = () => resolve(undefined)
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode)
      const request = action(tx.objectStore(STORE))
      tx.oncomplete = () => {
        open.result.close()
        resolve(request.result)
      }
      tx.onabort = () => {
        open.result.close()
        resolve(undefined)
      }
    }
  })
}

const sorted = (list: TagShot[]) => [...list].sort((a, b) => b.at - a.at)

export function useTagGallery() {
  loading ??= run<TagShot[]>('readonly', store => store.getAll()).then((list) => {
    shots.value = sorted([
      ...shots.value,
      ...(list ?? []).filter(s => !shots.value.some(o => o.id === s.id)),
    ])
  })

  /** Enregistre, ou met à jour l'affiche de même identifiant. */
  async function save(id: string, src: string) {
    await loading
    const previous = shots.value.find(s => s.id === id)
    const shot: TagShot = {
      id,
      src,
      at: Date.now(),
      fav: previous?.fav ?? false,
    }
    let next = sorted([
      shot,
      ...shots.value.filter(s => s.id !== id),
    ])
    const extra = next.length > TAG_GALLERY_MAX
      ? [...next].reverse().find(s => !s.fav && s.id !== id)
      : undefined
    if (extra) {
      next = next.filter(s => s !== extra)
      await run('readwrite', store => store.delete(extra.id))
    }
    else if (next.length > TAG_GALLERY_MAX) {
      // Que des favoris : on ne jette rien de ce que le joueur a marqué.
      return
    }
    shots.value = next
    await run('readwrite', store => store.put(shot))
  }

  async function favorite(id: string) {
    const shot = shots.value.find(s => s.id === id)
    if (!shot)
      return
    const next = { ...shot, fav: !shot.fav }
    shots.value = shots.value.map(s => s.id === id
      ? next
      : s)
    await run('readwrite', store => store.put(next))
  }

  async function remove(id: string) {
    shots.value = shots.value.filter(s => s.id !== id)
    await run('readwrite', store => store.delete(id))
  }

  return {
    shots: readonly(shots),
    save,
    favorite,
    remove,
  }
}
