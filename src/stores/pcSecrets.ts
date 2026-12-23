import type { PcVirusId } from '~/data/pc/viruses'
import { defineStore } from 'pinia'
import { pcDocuments } from '~/data/pc/documents'
import { PC_VIRUS_IDS } from '~/data/pc/viruses'
import { notifyAchievement } from '~/stores/achievements'

/**
 * What the computers hide: the files left by other customers (which ones have
 * appeared and been read) and the viruses caught, until the antivirus removes
 * them.
 */
export const usePcSecretsStore = defineStore('pcSecrets', () => {
  /** Ids of the found files that appeared: they stay even if progress goes down. */
  const found = ref<Record<string, true>>({})
  const read = ref<Record<string, true>>({})
  const infections = ref<Partial<Record<PcVirusId, true>>>({})

  const infected = computed(() => PC_VIRUS_IDS.filter(id => infections.value[id]))
  const readCount = computed(() => Object.keys(read.value).length)

  /** Adds the files the player's progress now reveals. */
  function discover() {
    const ctx = useBarStore().currentContext
    for (const entry of pcDocuments) {
      if (!found.value[entry.id] && entry.isUnlocked(ctx))
        found.value[entry.id] = true
    }
  }

  function markRead(id: string) {
    read.value[id] = true
  }

  /** False when the virus was already there. */
  function infect(id: PcVirusId): boolean {
    if (infections.value[id])
      return false
    infections.value[id] = true
    return true
  }

  /** Removes every virus; returns how many there were. */
  function clean(): number {
    const count = infected.value.length
    infections.value = {}
    if (count)
      notifyAchievement({ type: 'tally', key: 'virus', n: count })
    return count
  }

  function reset() {
    found.value = {}
    read.value = {}
    infections.value = {}
  }

  return {
    found,
    read,
    infections,
    infected,
    readCount,
    discover,
    markRead,
    infect,
    clean,
    reset,
  }
}, {
  persist: {
    pick: ['found', 'read', 'infections'],
  },
})
