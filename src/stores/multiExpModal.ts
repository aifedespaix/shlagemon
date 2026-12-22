import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'

/**
 * Mode Multi-EXP du Shlagédex : la liste devient le choix de l'équipe.
 * (Le nom date de l'ancienne fenêtre ; `open` reste le point d'entrée des
 * notifications, quêtes, dialogues et de la fiche.)
 */
export const useMultiExpModalStore = defineStore('multiExpModal', () => {
  const isVisible = ref(false)
  /** Incrémenté à chaque ouverture : le Shlagédex ferme alors sa fiche. */
  const opened = ref(0)
  /** Panneau ouvert par-dessus le Shlagédex en mode Multi-EXP. */
  const sheet = ref<'settings' | 'swap' | null>(null)
  /** Shlagémon qui attend une place (liste pleine). */
  const swapId = ref<string | null>(null)
  /** Dernier changement d'équipe, annulable depuis la barre. */
  const change = ref<{ before: string[], text: string } | null>(null)
  const mobile = useMobileTabStore()
  const ui = useUIStore()

  /** En plein combat de dresseur, de roi ou d'arène, le Shlagédex est verrouillé. */
  function inFight() {
    const panel = useMainPanelStore().current
    return useArenaStore().inBattle || panel === 'trainerBattle' || panel === 'arena'
  }

  /** Le mode a agrandi le panneau du bas : il le rend à sa taille en sortant. */
  let enlarged = false

  /** Plein écran sur téléphone : la barre d'équipe laisse sinon une carte et demie. */
  async function enlarge() {
    await nextTick()
    const layout = useLayoutStore()
    if (isVisible.value && mobile.current === 'dex' && layout.expanded !== 'dex') {
      layout.toggleExpanded('dex')
      enlarged = true
    }
  }

  function shrink() {
    if (!enlarged)
      return
    enlarged = false
    const layout = useLayoutStore()
    if (layout.expanded === 'dex')
      layout.collapse()
  }

  /** Affiche le Shlagédex : onglet sur téléphone, colonne dépliée sur PC. */
  function showDex() {
    if (ui.isMobile) {
      mobile.set('dex')
      return
    }
    if (!ui.displayDex)
      return
    const notifications = useNotificationsStore()
    if (notifications.dexFolded)
      notifications.toggleDexFold()
  }

  function open() {
    if (inFight()) {
      toast.warning(i18n.global.t('stores.multiExpAuto.inFight'), { category: 'shlagemon', level: 0, pop: true })
      return
    }
    useDexDetailModalStore().close()
    showDex()
    isVisible.value = true
    opened.value += 1
    if (ui.isMobile)
      enlarge()
  }

  function close() {
    isVisible.value = false
    sheet.value = null
    swapId.value = null
    change.value = null
    shrink()
  }

  function askSwap(id: string) {
    swapId.value = id
    sheet.value = 'swap'
  }

  function closeSheet() {
    sheet.value = null
    swapId.value = null
  }

  function toggle() {
    if (isVisible.value)
      close()
    else
      open()
  }

  // Quitter l'onglet Dex sur téléphone rend le Shlagédex normal au retour.
  watch(() => mobile.current, (tab) => {
    if (ui.isMobile && tab !== 'dex')
      close()
  })

  useBackLayer(close, isVisible)
  useBackLayer(closeSheet, () => sheet.value !== null)

  return {
    isVisible,
    opened,
    sheet,
    swapId,
    change,
    open,
    close,
    toggle,
    askSwap,
    closeSheet,
  }
})
