import { defineStore } from 'pinia'

/**
 * Achievement a shortcut asks to show: the panel scrolls to it and opens it, and
 * `highlightId` stays set for a short while so the line can pulse.
 */
export const useAchievementFocusStore = defineStore('achievementFocus', () => {
  const pendingId = ref<string | null>(null)
  const highlightId = ref<string | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined

  function request(id: string) {
    pendingId.value = id
  }

  /** Called by the panel once it has scrolled to the line. */
  function consume(): string | null {
    const id = pendingId.value
    pendingId.value = null
    if (!id)
      return null
    highlightId.value = id
    clearTimeout(timer)
    timer = setTimeout(() => (highlightId.value = null), 2200)
    return id
  }

  return {
    pendingId,
    highlightId,
    request,
    consume,
  }
})
