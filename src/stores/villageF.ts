import type { VfMissionId } from '~/data/villageF'
import { defineStore } from 'pinia'
import { VF_CAPTURES_NEEDED, VF_GUARDS_SWING, VF_MISSIONS, VF_WINS_NEEDED, vfWildZone } from '~/data/villageF'
import { zonesData } from '~/data/zones'

type PerMission = Partial<Record<VfMissionId, number>>

/**
 * Village F : la Résistance. On capte une émission (mission débloquée), on
 * remplit les objectifs sur la carte, puis on infiltre pour libérer la zone.
 * Chaque mini-jeu peut être rejoué : seul le meilleur résultat reste.
 */
export const useVillageFStore = defineStore('villageF', () => {
  /** Étoiles du meilleur message capté, par mission. */
  const radio = ref<PerMission>({})
  const wins = ref<PerMission>({})
  const captures = ref<PerMission>({})
  /** Étoiles de la meilleure infiltration réussie : la zone est libérée. */
  const raid = ref<PerMission>({})

  /** Meilleur service à la douane : contacts admis moins fachos admis. */
  const customs = ref<PerMission>({})

  const freedCount = computed(() => Object.keys(raid.value).length)

  function keepBest(target: Ref<PerMission>, id: VfMissionId, stars: number) {
    target.value = {
      ...target.value,
      [id]: Math.max(stars, target.value[id] ?? -Infinity),
    }
  }
  const captureRadio = (id: VfMissionId, stars: number) => keepBest(radio, id, stars)
  const winRaid = (id: VfMissionId, stars: number) => keepBest(raid, id, stars)

  const winCustoms = (id: VfMissionId, bonus: number) =>
    keepBest(customs, id, Math.max(-VF_GUARDS_SWING, Math.min(VF_GUARDS_SWING, bonus)))

  /** Un combat ou une capture ne compte que pour une mission captée et pas encore libérée. */
  function count(target: Ref<PerMission>, max: number, zoneId: string) {
    for (const { id } of VF_MISSIONS) {
      const value = target.value[id] ?? 0
      if (radio.value[id] && !raid.value[id] && value < max && vfWildZone(id, zonesData) === zoneId)
        target.value = { ...target.value, [id]: value + 1 }
    }
  }
  const trackWin = (zoneId: string) => count(wins, VF_WINS_NEEDED, zoneId)
  const trackCapture = (zoneId: string) => count(captures, VF_CAPTURES_NEEDED, zoneId)

  /** La mission est prête pour l'infiltration. */
  function ready(id: VfMissionId) {
    return !!radio.value[id]
      && (wins.value[id] ?? 0) >= VF_WINS_NEEDED
      && (captures.value[id] ?? 0) >= VF_CAPTURES_NEEDED
  }

  function reset() {
    radio.value = {}
    wins.value = {}
    captures.value = {}
    raid.value = {}
    customs.value = {}
  }

  return {
    customs,
    winCustoms,
    radio,
    wins,
    captures,
    raid,
    freedCount,
    captureRadio,
    winRaid,
    trackWin,
    trackCapture,
    ready,
    reset,
  }
}, {
  persist: true,
})
