import type { DexShlagemon } from '~/type/shlagemon'

/** Gestes sur l'équipe Multi-EXP depuis le Shlagédex, tous annulables. */
export function useMultiExpTeam() {
  const store = useMultiExpStore()
  const mode = useMultiExpModalStore()
  const auto = useMultiExpAutoStore()
  const { t } = useI18n()

  const percent = (n: number) => Math.round(n * 10) / 10

  function record(before: string[], text: string) {
    auto.applied = false
    mode.change = { before, text }
  }

  function add(mon: DexShlagemon) {
    const before = [...store.memberIds]
    const was = store.sharePercent
    if (!store.add(mon.id))
      return false
    auto.keepByHand(mon)
    const now = store.sharePercent
    const key = was && now < was
      ? 'addedLess'
      : 'added'
    record(before, t(`components.multiExp.Bar.${key}`, {
      name: t(mon.base.name),
      was: percent(was),
      now: percent(now),
    }))
    return true
  }

  function remove(mon: DexShlagemon) {
    const before = [...store.memberIds]
    store.remove(mon.id)
    record(before, t('components.multiExp.Bar.removed', {
      name: t(mon.base.name),
    }))
  }

  /** Activer ou désactiver ; liste pleine, on demande qui remplacer. */
  function toggle(mon: DexShlagemon): 'added' | 'removed' | 'swap' | null {
    if (store.isMember(mon.id)) {
      remove(mon)
      return 'removed'
    }
    if (store.isFull) {
      mode.askSwap(mon.id)
      return 'swap'
    }
    return add(mon)
      ? 'added'
      : null
  }

  function swap(out: DexShlagemon, incoming: DexShlagemon) {
    const before = [...store.memberIds]
    if (store.replace(out.id, incoming.id)) {
      auto.keepByHand(incoming)
      record(before, t('components.multiExp.Bar.swapped', {
        name: t(incoming.base.name),
        out: t(out.base.name),
      }))
    }
    mode.closeSheet()
  }

  function removeIneligible(keepTooLow = false) {
    const before = [...store.memberIds]
    const gone = store.removeIneligible(keepTooLow)
    record(before, t('components.multiExp.Bar.cleaned', {
      names: gone.map(m => t(m.base.name)).join(', '),
    }))
  }

  /** Remplacement demandé depuis la barre, quand l'équipe ne se met pas à jour seule. */
  function replaceFinished() {
    const before = [...store.memberIds]
    const added = auto.replaceFinished()
    record(before, added.length
      ? t('components.multiExp.Bar.replaced', {
          names: added.map(m => t(m.base.name)).join(', '),
        })
      : t('components.multiExp.Bar.freed'))
  }

  function undo() {
    auto.applied = false
    if (mode.change)
      store.setTeam(mode.change.before)
    mode.change = null
  }

  return {
    add,
    remove,
    toggle,
    swap,
    removeIneligible,
    replaceFinished,
    undo,
    percent,
  }
}
