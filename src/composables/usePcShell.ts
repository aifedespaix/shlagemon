import type { InjectionKey } from 'vue'
import type { PcMenuEntry } from '~/composables/usePcContextMenu'
import type { PcVirusId } from '~/data/pc/viruses'

/** What the apps of the computer can ask of the desktop (open windows...). */
export interface PcShell {
  openExplorer: (folder?: string) => void
  /** Opens a text file, or a new document that will be saved in `parent`. */
  openNotepad: (target?: { file?: string, parent?: string }) => void
  openPaint: (target?: { file?: string, parent?: string }) => void
  openViewer: (file: string) => void
  /** Closes the windows that show this file (it went to the trash). */
  closeFor: (file: string) => void
  /** The computer catches a virus. */
  infect: (virus: PcVirusId) => void
  /** The file of the trash that opens Oignon. */
  launchOignon: () => void
  /** Whether Oignon is known (Clito Land reached). */
  hasOignon: () => boolean
}

export interface PcDialogs {
  ask: (o: { title: string, value?: string, confirm: string, label?: string }) => Promise<string | null>
  confirm: (o: { title: string, text: string, confirm: string, danger?: boolean }) => Promise<boolean>
  /** Folder picker: `exclude` is a folder and its content, that cannot be chosen. */
  pickFolder: (o: { title: string, exclude?: string }) => Promise<string | null>
  /** Text file picker. */
  pickFile: (o: { title: string }) => Promise<string | null>
  toast: (text: string) => void
}

/** Everything a file can be asked: menus and operations, shared by the explorer and the desktop. */
export interface PcFileActions {
  /** Opens a file or a folder (folders: in the explorer). */
  open: (id: string) => void
  nodeMenu: (id: string) => PcMenuEntry[]
  /** Menu of the bare background of a folder. */
  folderMenu: (folder: string) => PcMenuEntry[]
  trashMenu: () => PcMenuEntry[]
  newFolder: (parent: string) => Promise<void>
  newText: (parent: string) => Promise<void>
  newDrawing: (parent: string) => void
  rename: (id: string) => Promise<void>
  moveTo: (id: string) => Promise<void>
  trash: (id: string) => void
  /** Moves by drag and drop; says why when it fails. */
  drop: (id: string, folder: string) => void
  emptyTrash: () => Promise<void>
}

export const pcShellKey: InjectionKey<PcShell> = Symbol('pcShell')
export const pcDialogsKey: InjectionKey<PcDialogs> = Symbol('pcDialogs')
export const pcActionsKey: InjectionKey<PcFileActions> = Symbol('pcActions')

export function usePcShell(): PcShell {
  const v = inject(pcShellKey)
  if (!v)
    throw new Error('usePcShell outside the computer')
  return v
}
export function usePcDialogs(): PcDialogs {
  const v = inject(pcDialogsKey)
  if (!v)
    throw new Error('usePcDialogs outside the computer')
  return v
}
export function usePcActions(): PcFileActions {
  const v = inject(pcActionsKey)
  if (!v)
    throw new Error('usePcActions outside the computer')
  return v
}

/** The window an app lives in: it can name it, mark it unsaved, or guard its closing. */
export interface PcWindowControl {
  close: () => void
  setTitle: (title: string) => void
  setDirty: (dirty: boolean) => void
  /** `check` answers false to keep the window open. */
  beforeClose: (check: () => boolean | Promise<boolean>) => void
}

export function usePcWindow(): PcWindowControl {
  return inject<PcWindowControl>('pcWindow', {
    close: () => {},
    setTitle: () => {},
    setDirty: () => {},
    beforeClose: () => {},
  })
}
