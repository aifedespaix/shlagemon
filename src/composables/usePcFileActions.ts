import type { PcMenuEntry } from '~/composables/usePcContextMenu'
import type { PcDialogs, PcFileActions, PcShell } from '~/composables/usePcShell'
import { pcDocument } from '~/data/pc/documents'
import { isSystemFolder, PC_TRASH, usePcFilesStore } from '~/stores/pcFiles'
import { withExtension } from '~/utils/pcFiles'

/**
 * Operations and menus of the files of the computer, shared by the explorer
 * and the desktop. Built once by the screen of the computer.
 */
export function createPcFileActions(
  shell: PcShell,
  dialogs: PcDialogs,
  t: (key: string, named?: Record<string, unknown>) => string,
): PcFileActions {
  const files = usePcFilesStore()
  const pcApps = usePcAppsStore()
  const k = (key: string) => `composables.usePcFileActions.${key}`

  /** Says why an addition failed. */
  function report(result: { ok: boolean, reason?: string }) {
    if (result.ok)
      return
    dialogs.toast(t(k(`fail.${result.reason}`)))
  }

  function open(id: string) {
    const node = files.get(id)
    if (!node || node.parent === PC_TRASH)
      return
    const entry = pcDocument(id)
    if (node.kind === 'folder') {
      shell.openExplorer(id)
    }
    else if (entry) {
      const secrets = usePcSecretsStore()
      secrets.markRead(id)
      if (entry.virus)
        shell.infect(entry.virus)
      else
        shell.openViewer(id)
    }
    else if (node.kind === 'text') {
      shell.openNotepad({ file: id })
    }
    else {
      shell.openViewer(id)
    }
  }

  async function newFolder(parent: string) {
    const name = await dialogs.ask({
      title: t(k('newFolder.title')),
      value: t(k('newFolder.name')),
      confirm: t(k('create')),
    })
    if (name)
      report(files.createFolder(parent, name))
  }

  async function newText(parent: string) {
    const name = await dialogs.ask({
      title: t(k('newText.title')),
      value: t(k('newText.name')),
      confirm: t(k('create')),
    })
    if (!name)
      return
    const made = files.createText(parent, withExtension(name, '.txt'))
    report(made)
    if (made.ok)
      shell.openNotepad({ file: made.id })
  }

  function newDrawing(parent: string) {
    shell.openPaint({ parent })
  }

  async function rename(id: string) {
    const node = files.get(id)
    if (!node || files.isAsset(id) || isSystemFolder(id))
      return
    const name = await dialogs.ask({
      title: t(k('rename.title')),
      value: node.name,
      confirm: t(k('rename.confirm')),
    })
    if (name)
      files.rename(id, name)
  }

  async function moveTo(id: string) {
    if (files.isAsset(id) || isSystemFolder(id))
      return
    const dest = await dialogs.pickFolder({
      title: t(k('move.title')),
      exclude: id,
    })
    if (dest)
      drop(id, dest)
  }

  function trash(id: string) {
    if (files.isAsset(id) || isSystemFolder(id))
      return
    shell.closeFor(id)
    files.trash(id)
    dialogs.toast(t(k('trashed')))
  }

  function drop(id: string, folder: string) {
    if (folder === PC_TRASH)
      return trash(id)
    if (files.isAsset(id) || isSystemFolder(id) || files.get(id)?.parent === folder)
      return
    if (files.move(id, folder))
      dialogs.toast(t(k('moved'), { folder: files.get(folder)?.name ?? t(`components.pc.Explorer.places.${folder}`) }))
    else
      dialogs.toast(t(k('fail.move')))
  }

  async function emptyTrash() {
    const mine = files.trashed.length
    if (!mine) {
      dialogs.toast(t(k('refusedOnly')))
      return
    }
    const ok = await dialogs.confirm({
      title: t(k('empty.title')),
      text: t(k('empty.text'), { n: mine }),
      confirm: t(k('empty.confirm')),
      danger: true,
    })
    if (ok) {
      files.emptyTrash()
      dialogs.toast(t(k('refusedSome')))
    }
  }

  function newMenu(parent: string): PcMenuEntry {
    return {
      id: 'new',
      label: t(k('new')),
      icon: 'i-carbon:add',
      children: [
        {
          id: 'new-folder',
          label: t(k('newFolder.menu')),
          icon: 'i-carbon:folder-add',
          run: () => void newFolder(parent),
        },
        // Pas de document d'un genre dont l'application n'est pas arrivée.
        ...(pcApps.isOpen('notepad')
          ? [
              {
                id: 'new-text',
                label: t(k('newText.menu')),
                icon: 'i-carbon:document-add',
                run: () => void newText(parent),
              },
            ]
          : []),
        ...(pcApps.isOpen('paint')
          ? [
              {
                id: 'new-drawing',
                label: t(k('newDrawing')),
                icon: 'i-carbon:paint-brush',
                run: () => newDrawing(parent),
              },
            ]
          : []),
      ],
    }
  }

  function folderMenu(folder: string): PcMenuEntry[] {
    if (folder === 'root' || files.isAsset(folder))
      return []
    return [
      newMenu(folder),
    ]
  }

  function nodeMenu(id: string): PcMenuEntry[] {
    const node = files.get(id)
    if (!node)
      return []
    if (node.parent === PC_TRASH) {
      return [
        {
          id: 'restore',
          label: t(k('restore')),
          icon: 'i-carbon:undo',
          run: () => files.restore(id),
        },
        {
          id: 'purge',
          label: t(k('purge')),
          icon: 'i-carbon:trash-can',
          danger: true,
          run: () => files.purge(id),
        },
      ]
    }
    const menu: PcMenuEntry[] = [
      {
        id: 'open',
        label: t(k('open')),
        icon: 'i-carbon:launch',
        run: () => open(id),
      },
    ]
    if (node.kind === 'image' && !pcDocument(id)) {
      menu.push({
        id: 'wallpaper',
        label: t(k('wallpaper')),
        icon: 'i-carbon:image',
        run: () => {
          files.setWallpaper(id)
          dialogs.toast(t(k('wallpaperSet')))
        },
      })
      if (!files.isAsset(id) && pcApps.isOpen('paint')) {
        menu.push({
          id: 'edit',
          label: t(k('editPaint')),
          icon: 'i-carbon:paint-brush',
          run: () => shell.openPaint({ file: id }),
        })
      }
    }
    if (node.kind === 'folder' && !files.isAsset(id))
      menu.push(newMenu(id))
    if (files.isAsset(id) || isSystemFolder(id))
      return menu
    menu.push(
      'separator',
      {
        id: 'rename',
        label: t(k('rename.menu')),
        icon: 'i-carbon:edit',
        run: () => void rename(id),
      },
      {
        id: 'move',
        label: t(k('move.menu')),
        icon: 'i-carbon:folder-move-to',
        run: () => void moveTo(id),
      },
    )
    if (node.kind !== 'folder') {
      menu.push({
        id: 'duplicate',
        label: t(k('duplicate')),
        icon: 'i-carbon:copy',
        run: () => report(files.duplicate(id) ?? { ok: false, reason: 'missing' }),
      })
    }
    menu.push('separator', {
      id: 'trash',
      label: t(k('toTrash')),
      icon: 'i-carbon:trash-can',
      danger: true,
      run: () => trash(id),
    })
    return menu
  }

  function trashMenu(): PcMenuEntry[] {
    return [
      {
        id: 'empty',
        label: t(k('empty.menu')),
        icon: 'i-carbon:trash-can',
        danger: true,
        run: () => void emptyTrash(),
      },
    ]
  }

  return {
    open,
    nodeMenu,
    folderMenu,
    trashMenu,
    newFolder,
    newText,
    newDrawing,
    rename,
    moveTo,
    trash,
    drop,
    emptyTrash,
  }
}
