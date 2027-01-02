import type { VfMissionId } from '~/data/villageF'
import { defineStore } from 'pinia'
import { VF_BOTTLE_WINS, VF_GUARDS_SWING, VF_MISSIONS, VF_TAGS_MAX, vfNeeds, vfWildZone } from '~/data/villageF'
import { zonesData } from '~/data/zones'
import { dayKey } from '~/utils/dayKey'

type PerMission = Partial<Record<VfMissionId, number>>
/** Les mini-jeux de l'île, rejouables à l'entraînement. */
export type VfGame = 'radio' | 'douane' | 'wall' | 'raid'

/**
 * Un pochoir fabriqué par le joueur : un tracé dans un carré de 100 (au trait
 * ou plein), ou ses mots dans une écriture.
 */
export interface VfDrawing { id: string, d?: string, line?: number, text?: string[], font?: string }
export const VF_DRAWINGS_MAX = 24
/** Longueur maximale d'un texte enregistré, toutes lignes comprises. */
export const VF_TEXT_CHARS = 40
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
    const tooLong = (drawing.d?.length ?? 0) > VF_DRAWING_CHARS || (drawing.text?.join(' ').length ?? 0) > VF_TEXT_CHARS
    if (drawings.value.length >= VF_DRAWINGS_MAX || tooLong)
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
  /** La fête des sept villages libres a eu lieu. */
  const ended = ref(false)
  /** Villages libérés puis repris par les fachos. */
  const fallen = ref<Partial<Record<VfMissionId, boolean>>>({})
  /** Combien de fois chaque village est retombé : la cour change à chaque fois. */
  const falls = ref<PerMission>({})
  /** Jour déjà compté pour les retombées. */
  const relapseDay = ref('')
  /** Village demandé depuis sa propre rue (jamais sauvegardé). */
  const focus = ref<VfMissionId>()
  /** Partie d'entraînement en cours : rien ne compte (jamais sauvegardé). */
  const practice = ref(false)
  /** Meilleur score d'entraînement : une entrée par jeu. */
  const practiceBest = ref<Partial<Record<VfGame, number>>>({})
  /** Vrai à l'entraînement : le score est noté à part, la campagne ne bouge pas. */
  function trained(game: VfGame, score: number) {
    if (practice.value) {
      practiceBest.value = {
        ...practiceBest.value,
        [game]: Math.max(score, practiceBest.value[game] ?? -Infinity),
      }
    }
    return practice.value
  }

  /** La traversée en bateau ne se joue qu'une fois. */
  const sailed = ref(false)
  // Une partie d'avant la découverte, déjà passée par la radio, connaît l'île.
  const played = computed(() => Object.keys(radio.value).length > 0)
  const found = computed(() => signal.value || played.value)
  const arrived = computed(() => landed.value || played.value)

  /** Libre en ce moment : libéré un jour, et pas retombé depuis. */
  const free = (id: VfMissionId) => raid.value[id] !== undefined && !fallen.value[id]
  const freedCount = computed(() => VF_MISSIONS.filter(m => free(m.id)).length)
  /** Les sept ont été libérés au moins une fois : la fin est acquise. */
  const allFreed = computed(() => VF_MISSIONS.every(m => raid.value[m.id] !== undefined))

  /**
   * Chaque jour passé depuis le dernier compte, même jeu fermé, un village libre
   * retombe. Renvoie ceux qui viennent de retomber.
   */
  function relapse(now = Date.now(), random = Math.random): VfMissionId[] {
    const today = dayKey(now)
    const last = relapseDay.value
    relapseDay.value = today
    if (!last || !useAnomalyStore().active)
      return []
    const days = Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000)
    const held = VF_MISSIONS.map(m => m.id).filter(free)
    const back: VfMissionId[] = []
    for (let i = 0; i < days && held.length; i++)
      back.push(...held.splice(Math.floor(random() * held.length), 1))
    for (const id of back) {
      fallen.value = { ...fallen.value, [id]: true }
      falls.value = { ...falls.value, [id]: (falls.value[id] ?? 0) + 1 }
    }
    return back
  }

  function keepBest(target: Ref<PerMission>, id: VfMissionId, stars: number) {
    target.value = {
      ...target.value,
      [id]: Math.max(stars, target.value[id] ?? -Infinity),
    }
  }
  function captureRadio(id: VfMissionId, stars: number) {
    if (!trained('radio', stars))
      keepBest(radio, id, stars)
  }
  function winRaid(id: VfMissionId, stars: number) {
    if (trained('raid', stars))
      return
    keepBest(raid, id, stars)
    if (!fallen.value[id])
      return
    fallen.value = { ...fallen.value, [id]: false }
    // La reprise du jour rapporte sa boîte, une fois par retombée.
    useLootBoxStore().grant('rare', 'village', `vf:retake:${id}:${falls.value[id]}`)
  }

  function winCustoms(id: VfMissionId, bonus: number) {
    const kept = Math.max(-VF_GUARDS_SWING, Math.min(VF_GUARDS_SWING, bonus))
    if (!trained('douane', kept))
      keepBest(customs, id, kept)
  }

  function winTags(id: VfMissionId, walls: number) {
    const kept = Math.min(VF_TAGS_MAX, walls)
    if (!trained('wall', kept))
      keepBest(tags, id, kept)
  }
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
    // Reprendre un village retombé : le raid suffit.
    if (fallen.value[id])
      return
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
    ended.value = false
    fallen.value = {}
    falls.value = {}
    relapseDay.value = ''
    practice.value = false
    practiceBest.value = {}
  }

  return {
    practice,
    practiceBest,
    bottle,
    signal,
    landed,
    sailed,
    ended,
    focus,
    fallen,
    falls,
    relapseDay,
    relapse,
    free,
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
    omit: ['focus', 'practice'],
  },
})
