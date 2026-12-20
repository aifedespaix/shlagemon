import type { PcDialogs } from '~/composables/usePcShell'
import { pcDialogsKey } from '~/composables/usePcShell'

type Pending
  = | { kind: 'ask', title: string, value: string, confirm: string, resolve: (v: string | null) => void }
    | { kind: 'confirm', title: string, text: string, confirm: string, danger: boolean, resolve: (v: boolean) => void }
    | { kind: 'folder', title: string, exclude?: string, resolve: (v: string | null) => void }
    | { kind: 'file', title: string, resolve: (v: string | null) => void }

/** The dialogs of the computer (name, confirm, pick a folder or a file) and its small toasts. */
export function providePcDialogs() {
  const pending = ref<Pending | null>(null)
  const toastText = ref('')
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  /** A new dialog answers the one still open with "no". */
  function begin<T>(make: (resolve: (v: T) => void) => Pending): Promise<T> {
    return new Promise((resolve) => {
      const current = pending.value
      if (current) {
        (current.resolve as (v: unknown) => void)(current.kind === 'confirm'
          ? false
          : null)
      }
      pending.value = make((v) => {
        pending.value = null
        resolve(v)
      })
    })
  }

  const dialogs: PcDialogs = {
    ask: o => begin<string | null>(resolve => ({
      kind: 'ask',
      title: o.title,
      value: o.value ?? '',
      confirm: o.confirm,
      resolve,
    })),
    confirm: o => begin<boolean>(resolve => ({
      kind: 'confirm',
      title: o.title,
      text: o.text,
      confirm: o.confirm,
      danger: !!o.danger,
      resolve,
    })),
    pickFolder: o => begin<string | null>(resolve => ({
      kind: 'folder',
      title: o.title,
      exclude: o.exclude,
      resolve,
    })),
    pickFile: o => begin<string | null>(resolve => ({ kind: 'file', title: o.title, resolve })),
    toast: (text) => {
      toastText.value = text
      clearTimeout(toastTimer)
      toastTimer = setTimeout(() => {
        toastText.value = ''
      }, 2200)
    },
  }
  provide(pcDialogsKey, dialogs)
  onBeforeUnmount(() => clearTimeout(toastTimer))
  return { dialogs, pending, toastText }
}
export type { Pending as PcPendingDialog }
