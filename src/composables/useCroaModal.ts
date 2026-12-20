/** Ouverture partagée de la modale du Croa de l'espace (header, inventaire, laboratoire). */
const open = ref(false)

export function useCroaModal() {
  return {
    open,
    show: () => { open.value = true },
  }
}
