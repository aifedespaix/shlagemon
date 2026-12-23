<script setup lang="ts">
import type { PcNode } from '~/stores/pcFiles'
import { usePcContextMenu, usePcContextMenuHost } from '~/composables/usePcContextMenu'
import { usePcActions, usePcDialogs, usePcShell } from '~/composables/usePcShell'
import { isSystemFolder, PC_TRASH, usePcFilesStore } from '~/stores/pcFiles'
import { PC_LIMITS } from '~/utils/pcFiles'
import { pixelsToDataUrl } from '~/utils/pcImage'

/**
 * File explorer of the computer: the four places (Desktop, Documents, Images,
 * Trash), folders and sub-folders, a menu on each item, drag and drop on a
 * wide screen and "Move to…" on a touch screen.
 */
const props = defineProps<{
  /** Folder to show first: a place, or a folder. */
  start?: string
}>()

const { t } = useI18n()
const files = usePcFilesStore()
const actions = usePcActions()
const dialogs = usePcDialogs()
const shell = usePcShell()
const { handlers } = usePcContextMenu()
const menuHost = usePcContextMenuHost()

/** `root` is the list of the places. */
const cwd = ref(props.start ?? 'root')
const selected = ref<string | null>(null)
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const narrow = computed(() => width.value > 0 && width.value < 560)
const touch = useMediaQuery('(pointer: coarse)')

watch(() => props.start, (s) => {
  if (s) {
    cwd.value = s
    selected.value = null
  }
})

/** Places, with their icon. */
const places = [
  { id: 'desktop', icon: 'i-carbon:screen' },
  { id: 'documents', icon: 'i-carbon:document' },
  { id: 'images', icon: 'i-carbon:image' },
  { id: PC_TRASH, icon: 'i-carbon:trash-can' },
] as const

const inTrash = computed(() => cwd.value === PC_TRASH)
const atRoot = computed(() => cwd.value === 'root')

/** A line of the list: a node of the disk, a place, or a file of the story in the trash. */
interface Row {
  id: string
  name: string
  kind: PcNode['kind'] | 'place' | 'lore'
  note?: string
  icon?: string
  thumb?: string
  unread?: boolean
  draggable: boolean
  droppable: boolean
}

function nodeRow(n: PcNode): Row {
  return {
    id: n.id,
    name: n.name,
    kind: n.kind,
    icon: n.program ? 'i-carbon:application' : undefined,
    unread: n.unread,
    thumb: n.kind === 'image' && !n.id.startsWith('doc:')
      ? (files.assetSrc(n.id) ?? pixelsToDataUrl(n.pixels ?? ''))
      : undefined,
    draggable: !files.isAsset(n.id) && !isSystemFolder(n.id) && n.parent !== PC_TRASH,
    droppable: n.kind === 'folder' && n.parent !== PC_TRASH,
  }
}

const lore = computed(() => [
  'program',
  'apology',
  'tab',
  'holidays',
  ...(shell.hasOignon()
    ? ['oignon']
    : []),
])

const rows = computed<Row[]>(() => {
  if (atRoot.value) {
    return places.map(p => ({
      id: p.id,
      name: t(`components.pc.Explorer.places.${p.id}`),
      kind: 'place' as const,
      icon: p.icon,
      draggable: false,
      droppable: true,
    }))
  }
  const own = files.children(cwd.value).map(nodeRow)
  if (!inTrash.value)
    return own
  return [
    ...own,
    ...lore.value.map(id => ({
      id: `lore:${id}`,
      name: t(`components.pc.Screen.trash.${id}.name`),
      note: t(`components.pc.Screen.trash.${id}.note`),
      kind: 'lore' as const,
      draggable: false,
      droppable: false,
    })),
  ]
})

/** Folders from the places down to the current one. */
const crumbs = computed(() => {
  if (atRoot.value) {
    return [
      {
        id: 'root',
        name: t('components.pc.Explorer.root'),
      },
    ]
  }
  const chain = inTrash.value
    ? [PC_TRASH]
    : files.chain(cwd.value)
  return [
    {
      id: 'root',
      name: t('components.pc.Explorer.root'),
    },
    ...chain.map(id => ({
      id,
      name: places.some(p => p.id === id)
        ? t(`components.pc.Explorer.places.${id}`)
        : (files.get(id)?.name ?? '?'),
    })),
  ]
})

// A folder that disappears (deleted elsewhere) sends the view back up.
watch(() => [cwd.value, files.nodes], () => {
  if (!atRoot.value && !inTrash.value && !isSystemFolder(cwd.value) && !files.get(cwd.value)) {
    cwd.value = 'root'
  }
  else if (!atRoot.value && !inTrash.value && files.get(cwd.value)?.parent === PC_TRASH) {
    cwd.value = 'root'
  }
}, { deep: true })

function go(id: string) {
  cwd.value = id
  selected.value = null
}

function up() {
  if (atRoot.value)
    return
  const parent = inTrash.value || isSystemFolder(cwd.value)
    ? 'root'
    : (files.get(cwd.value)?.parent ?? 'root')
  go(parent)
}

function openRow(row: Row) {
  if (row.kind === 'place') {
    go(row.id)
  }
  else if (row.kind === 'lore') {
    const id = row.id.slice(5)
    if (id === 'oignon') {
      shell.launchOignon()
    }
    else if (id === 'holidays') {
      // The "holiday pictures" of the bin carry a worm.
      shell.infect('patriot')
    }
    else {
      dialogs.toast(row.note ?? '')
    }
  }
  else if (row.kind === 'folder' && !inTrash.value) {
    go(row.id)
  }
  else {
    actions.open(row.id)
  }
}

function onItemClick(row: Row) {
  selected.value = row.id
  if (touch.value)
    openRow(row)
}

function menuOf(row: Row) {
  if (row.kind === 'place') {
    return row.id === PC_TRASH
      ? actions.trashMenu()
      : actions.folderMenu(row.id)
  }
  if (row.kind === 'lore') {
    return row.id === 'lore:oignon'
      ? [
          {
            id: 'launch',
            label: t('components.pc.Screen.trash.launch'),
            icon: 'i-carbon:launch',
            run: shell.launchOignon,
          },
        ]
      : []
  }
  return actions.nodeMenu(row.id)
}

function backgroundMenu() {
  if (inTrash.value)
    return actions.trashMenu()
  return actions.folderMenu(cwd.value)
}

/** Opens a menu under a button: the "…" of an item, or "New". */
function menuUnder(event: MouseEvent, items: ReturnType<typeof backgroundMenu>) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  menuHost.open(rect.right - 160, rect.bottom, items)
}

/* ---------- Drag and drop ---------- */

const dropTarget = ref<string | null>(null)

function onDragStart(event: DragEvent, row: Row) {
  event.dataTransfer?.setData('application/x-pc-node', row.id)
  event.dataTransfer!.effectAllowed = 'move'
}

function canDrop(event: DragEvent) {
  return !!event.dataTransfer?.types.includes('application/x-pc-node')
}

function onDragOver(event: DragEvent, target: string | null) {
  if (!canDrop(event) || !target)
    return
  event.preventDefault()
  dropTarget.value = target
}

function onDrop(event: DragEvent, target: string | null) {
  dropTarget.value = null
  if (!target || !canDrop(event))
    return
  event.preventDefault()
  const id = event.dataTransfer?.getData('application/x-pc-node')
  if (id)
    actions.drop(id, target)
}

/** Folder a drop on the empty space goes to: the one shown, unless it is a list of places. */
const dropHere = computed(() => atRoot.value ? null : cwd.value)

/* ---------- Keyboard ---------- */

function onKeydown(event: KeyboardEvent) {
  const id = selected.value
  if (!id || (event.target as HTMLElement).tagName === 'INPUT')
    return
  const row = rows.value.find(r => r.id === id)
  if (!row)
    return
  if (event.key === 'Enter') {
    openRow(row)
  }
  else if (event.key === 'F2' && row.kind !== 'place' && row.kind !== 'lore') {
    void actions.rename(id)
  }
  else if (event.key === 'Delete' && row.draggable) {
    actions.trash(id)
  }
}

const usedKo = computed(() => (files.usage / 1024).toFixed(1))
const limitKo = PC_LIMITS.disk / 1024
const usedPercent = computed(() => Math.min(100, (files.usage / PC_LIMITS.disk) * 100))
</script>

<template>
  <div
    ref="root"
    class="min-h-0 flex flex-1 flex-col bg-white text-sm text-gray-900 dark:bg-gray-800 dark:text-gray-100"
    tabindex="-1"
    @keydown="onKeydown"
  >
    <!-- Bar -->
    <div class="flex items-center gap-1 border-b border-gray-200 p-1.5 dark:border-gray-700">
      <UiButton
        variant="ghost"
        tone="neutral"
        size="sm"
        native-type="button"
        :disabled="atRoot"
        :aria-label="t('components.pc.Explorer.up')"
        @click="up"
      >
        <span class="i-carbon:arrow-up" aria-hidden="true" />
      </UiButton>
      <nav class="min-w-0 flex flex-1 items-center gap-0.5 overflow-x-auto whitespace-nowrap" :aria-label="t('components.pc.Explorer.path')">
        <template v-for="(c, i) in crumbs" :key="c.id">
          <span v-if="i > 0" class="i-carbon:chevron-right h-3 w-3 shrink-0 text-gray-400" aria-hidden="true" />
          <button
            type="button"
            class="min-h-8 shrink-0 rounded px-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"
            :class="i === crumbs.length - 1 ? 'font-bold' : 'text-gray-600 dark:text-gray-300'"
            @click="go(c.id)"
          >
            {{ c.name }}
          </button>
        </template>
      </nav>
      <UiButton
        v-if="!atRoot && !inTrash"
        variant="tonal"
        tone="brand"
        size="sm"
        native-type="button"
        @click="menuUnder($event, backgroundMenu())"
      >
        <span class="i-carbon:add" aria-hidden="true" />
        {{ t('components.pc.Explorer.new') }}
      </UiButton>
      <UiButton v-if="inTrash" variant="outline" tone="danger" size="sm" native-type="button" @click="actions.emptyTrash()">
        <span class="i-carbon:trash-can" aria-hidden="true" />
        {{ t('components.pc.Explorer.empty') }}
      </UiButton>
    </div>

    <div class="min-h-0 flex flex-1">
      <!-- Places -->
      <nav v-if="!narrow" class="w-40 flex shrink-0 flex-col gap-0.5 border-r border-gray-200 p-1.5 dark:border-gray-700" :aria-label="t('components.pc.Explorer.places.label')">
        <button
          v-for="p in places"
          :key="p.id"
          type="button"
          class="min-h-9 flex items-center gap-2 rounded-md px-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
          :class="[
            (cwd === p.id || (cwd !== 'root' && !inTrash && files.chain(cwd)[0] === p.id)) ? 'bg-gray-100 font-bold dark:bg-gray-700' : '',
            dropTarget === `place:${p.id}` ? 'outline-2 outline-blue-500 outline-dashed' : '',
          ]"
          @click="go(p.id)"
          @dragover="onDragOver($event, `place:${p.id}`)"
          @dragleave="dropTarget = null"
          @drop="onDrop($event, p.id)"
        >
          <span :class="p.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
          <span class="truncate">{{ t(`components.pc.Explorer.places.${p.id}`) }}</span>
        </button>
      </nav>

      <!-- Content -->
      <div
        class="tiny-scrollbar min-w-0 flex-1 overflow-y-auto p-2"
        :class="dropTarget === 'here' ? 'bg-blue-50 dark:bg-blue-950/30' : ''"
        v-bind="handlers(backgroundMenu)"
        @click.self="selected = null"
        @dragover="onDragOver($event, dropHere ? 'here' : null)"
        @dragleave="dropTarget = null"
        @drop="onDrop($event, dropHere)"
      >
        <p v-if="!rows.length" class="py-10 text-center text-gray-500 dark:text-gray-400">
          {{ t(inTrash ? 'components.pc.Explorer.emptyTrash' : 'components.pc.Explorer.emptyFolder') }}
        </p>
        <ul v-else class="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1" role="listbox" :aria-label="crumbs[crumbs.length - 1].name">
          <li v-for="row in rows" :key="row.id" class="relative" role="option" :aria-selected="selected === row.id">
            <button
              type="button"
              class="group w-full flex flex-col items-center gap-1 border border-transparent rounded-lg px-1 py-2 hover:bg-gray-100 dark:hover:bg-gray-700"
              :class="[
                selected === row.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : '',
                dropTarget === row.id ? 'outline-2 outline-blue-500 outline-dashed' : '',
              ]"
              :draggable="row.draggable && !touch"
              v-bind="handlers(() => menuOf(row))"
              @click="onItemClick(row)"
              @dblclick="!touch && openRow(row)"
              @dragstart="onDragStart($event, row)"
              @dragover.stop="onDragOver($event, row.droppable ? row.id : null)"
              @dragleave="dropTarget = null"
              @drop.stop="onDrop($event, row.droppable ? row.id : null)"
            >
              <span class="h-12 w-12 flex items-center justify-center overflow-hidden rounded-lg">
                <img v-if="row.thumb" :src="row.thumb" alt="" class="[image-rendering:pixelated] h-full w-full object-cover" draggable="false">
                <span v-else-if="row.kind === 'place'" :class="row.icon" class="h-9 w-9 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span v-else-if="row.icon" :class="row.icon" class="h-9 w-9 text-violet-500" aria-hidden="true" />
                <span v-else-if="row.kind === 'folder'" class="i-carbon:folder-open h-10 w-10 text-amber-500" aria-hidden="true" />
                <span v-else-if="row.kind === 'text'" class="i-carbon:document h-9 w-9 text-gray-500 dark:text-gray-300" aria-hidden="true" />
                <span v-else-if="row.kind === 'image'" class="i-carbon:image h-9 w-9 text-pink-500" aria-hidden="true" />
                <span v-else class="i-carbon:document-unknown h-9 w-9 text-gray-400" aria-hidden="true" />
              </span>
              <span v-if="row.unread" class="absolute left-1 top-1 h-2 w-2 rounded-full bg-blue-600" aria-hidden="true" />
              <span class="line-clamp-2 break-all text-center text-xs leading-tight">{{ row.name }}</span>
              <span v-if="row.note" class="line-clamp-2 text-center text-[10px] text-gray-500 italic dark:text-gray-400">{{ row.note }}</span>
            </button>
            <button
              v-if="touch && row.kind !== 'place' && menuOf(row).length"
              type="button"
              class="absolute right-0.5 top-0.5 h-8 w-8 flex items-center justify-center rounded-md bg-gray-200/90 dark:bg-gray-700/90"
              :aria-label="t('components.pc.Explorer.actions', { name: row.name })"
              @click.stop="menuUnder($event, menuOf(row))"
            >
              <span class="i-carbon:overflow-menu-horizontal h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>
    </div>

    <!-- Status -->
    <div class="flex items-center gap-2 border-t border-gray-200 px-2 py-1 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
      <span>{{ t('components.pc.Explorer.count', { n: rows.length }, rows.length) }}</span>
      <span class="ml-auto">{{ t('components.pc.Explorer.disk', { used: usedKo, limit: limitKo }) }}</span>
      <span class="h-1.5 w-16 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
        <span class="block h-full bg-fuchsia-600" :style="{ width: `${usedPercent}%` }" />
      </span>
    </div>
  </div>
</template>
