import type { VfMissionId } from '~/data/villageF'
import { defineStore } from 'pinia'
import { VF_BOTTLE_WINS, VF_GUARDS_SWING, VF_MISSIONS, VF_TAGS_MAX, vfNeeds, vfWildZone } from '~/data/villageF'
import { zonesData } from '~/data/zones'

type PerMission = Partial<Record<VfMissionId, number>>

/** Un pochoir dessiné par le joueur : un tracé dans un carré de 100, au trait ou plein. */
export interface VfDrawing { id: string, d: string, line?: number }
export const VF_DRAWINGS_MAX = 12
/** Longueur maximale d'un tracé enregistré : la sauvegarde reste bornée. */
export const VF_DRAWING_CHARS = 4000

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

  /** Murs tagués lors de la meilleure sortie, par mission. */
  const tags = ref<PerMission>({})
  /** Meilleures étoiles de chaque pochoir : une entrée par pochoir au plus. */
  const stencils = ref<Record<string, number>>({})

  /** Pochoirs dessinés par le joueur, le plus récent d'abord. */
  const drawings = ref<VfDrawing[]>([])
  function addDrawing(drawing: VfDrawing) {
    if (drawings.value.length >= VF_DRAWINGS_MAX || drawing.d.length > VF_DRAWING_CHARS)
      return false
    drawings.value = [drawing, ...drawings.value]
    return true
  }
  function removeDrawing(id: string) {
    drawings.value = drawings.value.filter(d => d.id !== id)
  }

  /** Découverte de l'île : la bouteille, le signal capté, la première arrivée. */
  const bottle = ref(0)
  const signal = ref(false)
  const landed = ref(false)
  /** Missions dont l'affiche s'est déjà ouverte toute seule. */
  const briefed = ref<Partial<Record<VfMissionId, boolean>>>({})
  /** La carte de guerre s'est déjà ouverte toute seule. */
  const warSeen = ref(false)
  /** La fête des sept villages libres a eu lieu. */
  const ended = ref(false)
  /** Village demandé depuis sa propre rue (jamais sauvegardé). */
  const focus = ref<VfMissionId>()
  /** La traversée en bateau ne se joue qu'une fois. */
  const sailed = ref(false)
  // Une partie d'avant la découverte, déjà passée par la radio, connaît l'île.
  const played = computed(() => Object.keys(radio.value).length > 0)
  const found = computed(() => signal.value || played.value)
  const arrived = computed(() => landed.value || played.value)

  const freedCount = computed(() => VF_MISSIONS.filter(m => raid.value[m.id]).length)
  const allFreed = computed(() => freedCount.value === VF_MISSIONS.length)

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

  const winTags = (id: VfMissionId, walls: number) => keepBest(tags, id, Math.min(VF_TAGS_MAX, walls))
  /** `known` écarte les textes libres : la sauvegarde reste bornée. */
  function keepStencil(id: string, stars: number, known: boolean) {
    if (known) {
      stencils.value = {
        ...stencils.value,
        [id]: Math.max(stars, stencils.value[id] ?? 0),
      }
    }
  }

  /** Un combat ou une capture ne compte que pour une mission captée et pas encore libérée. */
  function count(target: Ref<PerMission>, need: 'wins' | 'captures', zoneId: string) {
    for (const { id } of VF_MISSIONS) {
      const max = vfNeeds(id)[need] ?? 0
      const value = target.value[id] ?? 0
      if (radio.value[id] && !raid.value[id] && value < max && vfWildZone(id, zonesData) === zoneId)
        target.value = { ...target.value, [id]: value + 1 }
    }
  }
  function trackWin(zoneId: string) {
    // Compté en silence : au bon moment, Merdant vient annoncer la bouteille.
    if (useAnomalyStore().active && bottle.value < VF_BOTTLE_WINS)
      bottle.value++
    count(wins, 'wins', zoneId)
  }
  const trackCapture = (zoneId: string) => count(captures, 'captures', zoneId)

  /** La première chose qui manque avant l'infiltration, ou `undefined` si tout est prêt. */
  function missing(id: VfMissionId): 'radio' | 'ground' | 'wall' | 'douane' | undefined {
    const need = vfNeeds(id)
    if (!radio.value[id])
      return 'radio'
    if ((wins.value[id] ?? 0) < (need.wins ?? 0) || (captures.value[id] ?? 0) < (need.captures ?? 0))
      return 'ground'
    if ((tags.value[id] ?? 0) < (need.tags ?? 0))
      return 'wall'
    if (need.customs && customs.value[id] === undefined)
      return 'douane'
  }

  /** La mission est prête pour l'infiltration. */
  const ready = (id: VfMissionId) => !missing(id)

  function reset() {
    radio.value = {}
    wins.value = {}
    captures.value = {}
    raid.value = {}
    customs.value = {}
    tags.value = {}
    stencils.value = {}
    drawings.value = []
    bottle.value = 0
    signal.value = false
    landed.value = false
    sailed.value = false
    briefed.value = {}
    warSeen.value = false
    ended.value = false
  }

  return {
    bottle,
    signal,
    landed,
    sailed,
    briefed,
    warSeen,
    ended,
    focus,
    allFreed,
    missing,
    found,
    arrived,
    tags,
    stencils,
    winTags,
    drawings,
    addDrawing,
    removeDrawing,
    keepStencil,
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
  persist: {
    omit: ['focus'],
  },
})
