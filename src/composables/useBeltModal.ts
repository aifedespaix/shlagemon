/** Ouverture partagée de la modale de la ceinture de l'espace (Shlagédex, laboratoire). */
const open = ref(false)

export function useBeltModal() {
  return {
    open,
    show: () => { open.value = true },
  }
}
