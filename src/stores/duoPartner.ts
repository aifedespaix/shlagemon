import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'

/**
 * Partenaire du duo imposé pour les rois de fin de jeu : il prend le relais
 * quand le champion tombe. L'état ne vit que le temps du défi.
 */
export const useDuoPartnerStore = defineStore('duoPartner', () => {
  const dex = useShlagedexStore()

  const required = ref(false)
  const minLevel = ref(1)
  const partnerId = ref<string | null>(null)
  /** Le relais a déjà eu lieu. */
  const relayed = ref(false)
  /** Champion de départ, remis en tête à la fin du défi. */
  const championId = ref<string | null>(null)

  function isEligible(mon: DexShlagemon): boolean {
    return mon.id !== dex.activeShlagemon?.id
      && !mon.busy
      && mon.lvl >= minLevel.value
  }

  const eligible = computed(() => dex.shlagemons.filter(isEligible))
  const partner = computed<DexShlagemon | null>(() => {
    const mon = dex.shlagemons.find(m => m.id === partnerId.value)
    return mon && isEligible(mon)
      ? mon
      : null
  })
  /** Prêt à combattre : pas de duo exigé, ou un partenaire valide. */
  const ready = computed(() => !required.value || relayed.value || !!partner.value)

  function configure(isRequired: boolean, min: number) {
    required.value = isRequired
    minLevel.value = min
    relayed.value = false
    championId.value = null
    if (!isRequired)
      partnerId.value = null
    else
      ensurePartner()
  }

  /** Garde le partenaire s'il est valide, sinon prend le meilleur Shlagémon éligible. */
  function ensurePartner() {
    if (!required.value || partner.value)
      return
    const best = [...eligible.value].sort((a, b) => b.lvl - a.lvl)[0]
    partnerId.value = best?.id ?? null
  }

  function setPartner(mon: DexShlagemon) {
    if (isEligible(mon))
      partnerId.value = mon.id
  }

  /** Début du combat : le champion est mémorisé et le partenaire part à pleine santé. */
  function begin() {
    championId.value = dex.activeShlagemon?.id ?? null
    relayed.value = false
    const mon = partner.value
    if (required.value && mon)
      mon.hpCurrent = dex.maxHp(mon)
  }

  /** Le champion est tombé : le partenaire entre. Faux s'il n'y a personne pour le relayer. */
  function relay(): boolean {
    const mon = partner.value
    if (!required.value || relayed.value || !mon || mon.hpCurrent <= 0)
      return false
    relayed.value = true
    dex.setActiveShlagemon(mon)
    return dex.activeShlagemon?.id === mon.id
  }

  /** Fin du défi : le champion redevient le Shlagémon principal. */
  function restore() {
    const champion = dex.shlagemons.find(m => m.id === championId.value)
    if (champion && dex.activeShlagemon?.id !== champion.id)
      dex.setActiveShlagemon(champion)
    championId.value = null
    relayed.value = false
  }

  function reset() {
    required.value = false
    partnerId.value = null
    relayed.value = false
    championId.value = null
  }

  return {
    required,
    minLevel,
    partnerId,
    relayed,
    partner,
    eligible,
    ready,
    configure,
    ensurePartner,
    setPartner,
    begin,
    relay,
    restore,
    reset,
  }
})
