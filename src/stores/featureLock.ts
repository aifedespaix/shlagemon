import { defineStore } from 'pinia'

export const useFeatureLockStore = defineStore('featureLock', () => {
  const inventoryLocked = ref(false)
  const shlagedexLocked = ref(false)
  const shlagedexReadable = ref(false)
  const zonesLocked = ref(false)
  const achievementsLocked = ref(false)

  const isInventoryLocked = computed(() => inventoryLocked.value)
  const isShlagedexLocked = computed(() => shlagedexLocked.value)
  /** Le Shlagédex se consulte : ouvert, ou verrouillé pour les seuls changements. */
  const isShlagedexReadable = computed(() => !shlagedexLocked.value || shlagedexReadable.value)
  const areZonesLocked = computed(() => zonesLocked.value)
  const areAchievementsLocked = computed(() => achievementsLocked.value)

  function lockInventory() {
    inventoryLocked.value = true
  }

  function lockShlagedex() {
    shlagedexLocked.value = true
    shlagedexReadable.value = false
  }

  /** Combat de dresseur : recherche et fiches restent ouvertes, rien ne change. */
  function lockShlagedexChanges() {
    shlagedexLocked.value = true
    shlagedexReadable.value = true
  }

  function lockZones() {
    zonesLocked.value = true
  }

  function lockAchievements() {
    achievementsLocked.value = true
  }

  function lockAll() {
    lockInventory()
    lockShlagedex()
    lockZones()
    lockAchievements()
  }

  function unlockAll() {
    inventoryLocked.value = false
    shlagedexLocked.value = false
    shlagedexReadable.value = false
    zonesLocked.value = false
    achievementsLocked.value = false
  }

  return {
    isInventoryLocked,
    isShlagedexLocked,
    isShlagedexReadable,
    areZonesLocked,
    areAchievementsLocked,
    lockInventory,
    lockShlagedex,
    lockShlagedexChanges,
    lockAchievements,
    lockZones,
    lockAll,
    unlockAll,
  }
})
