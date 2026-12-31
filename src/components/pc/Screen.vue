<script setup lang="ts">
import type { DesktopEntry } from './DesktopIcons.vue'
import type { PcGameId } from '~/data/pc/games'
import type { PcVirusId } from '~/data/pc/viruses'
import type { PcArticleId } from '~/type/pc'
import type { VillageZoneId } from '~/type/zone'
import { providePcContextMenu, usePcContextMenu } from '~/composables/usePcContextMenu'
import { providePcDialogs } from '~/composables/usePcDialogsHost'
import { createPcFileActions } from '~/composables/usePcFileActions'
import { pcActionsKey, pcShellKey } from '~/composables/usePcShell'
import { etronDecision } from '~/data/etronDecisions'
import { pcGameLooks, pcGames, pcGameSizes, villageGames } from '~/data/pc/games'
import { PC_PATRIOT_SPEAKERS } from '~/data/pc/viruses'
import { PC_TRASH, usePcFilesStore } from '~/stores/pcFiles'
import { usePcSecretsStore } from '~/stores/pcSecrets'
import { usePlayerStore } from '~/stores/player'
import { pixelsToDataUrl } from '~/utils/pcImage'

/**
 * The cybercafé computer: a login screen, then a desktop with its apps
 * (Shlag Messenger, Shlagmail, the counter's group, the trash), floating
 * windows on wide screens, a taskbar with a start menu, and notifications
 * when someone writes.
 */
const props = defineProps<{
  villageId: VillageZoneId
}>()

const emit = defineEmits<{
  /** The player logged out and the shutdown screen is over. */
  loggedOut: []
  /** A game fills the screen: the panel around can drop its own bars. */
  immersive: [on: boolean]
}>()

const { t, locale } = useI18n()
const bar = useBarStore()
const market = useEtronStore()
const player = usePlayerStore()
const chatTime = useChatTime()
const reducedMotion = useReducedMotion()
const { loggedIn: sessionOpen } = usePcSession()
const sfx = usePcSfx()
const music = useMusicPlayerStore()
const slipRoad = useSlipRoadStore()
const contextMenu = providePcContextMenu()
const desktopIcons = ref<{ resetLayout: () => void } | null>(null)

const pseudo = computed(() => player.pseudo || t('components.pc.Screen.guest'))
const files = usePcFilesStore()
const pcApps = usePcAppsStore()
// Une application arrive avec son village, même si le panneau des quêtes n'a rien relu.
usePcApps().sync()
const secrets = usePcSecretsStore()
// Files left by other customers appear as the player progresses.
watchEffect(() => secrets.discover())
const gallery = useTagGallery()
/** Wallpaper chosen by the player (a picture of the game or a drawing), else the village's. */
const chosenWallpaper = computed(() => {
  const id = files.wallpaper
  if (id?.startsWith('tag:')) {
    const shot = gallery.shots.value.find(s => `tag:${s.id}` === id)
    return shot
      ? { src: shot.src, pixelated: false }
      : null
  }
  const node = id
    ? files.get(id)
    : undefined
  if (!id || !node || node.kind !== 'image' || node.parent === PC_TRASH)
    return null
  const src = files.assetSrc(id) ?? pixelsToDataUrl(node.pixels ?? '')
  return src
    ? { src, pixelated: !files.isAsset(id) }
    : null
})
const wallpaper = computed(() => `url(${chosenWallpaper.value?.src ?? `/pc/wallpapers/${props.villageId}.svg`})`)

/* ---------- Windows ---------- */

type AppId = 'messenger' | 'mail' | 'touitere' | 'wiki' | 'player' | 'shlinder' | 'etron' | 'trash' | 'oignon' | 'explorer' | 'notepad' | 'paint' | 'viewer' | 'antivirus' | PcGameId
interface PcWindow {
  /** Identifies the window: the app, or the app and its document. */
  key: string
  app: AppId
  x: number
  y: number
  /** Size of the window: the default one until the player drags an edge. */
  width: number
  height: number
  /** Fills the desktop. Going back to normal restores the default size. */
  maximized: boolean
  z: number
  minimized: boolean
  /** Name given by the app inside (the open file). */
  label?: string
  /** The document has changes that are not saved. */
  dirty?: boolean
  /** Asks the app inside whether the window may close. */
  guard?: () => boolean | Promise<boolean>
  /** Folder the explorer shows. */
  start?: string
  /** File of the editor or viewer, and folder of a new document. */
  file?: string
  parent?: string
}

/** Open windows, in opening order. */
const windows = ref<PcWindow[]>([])
/** Whether the start menu is open. */
const startMenu = ref(false)

/* ---------- Files: what the apps can ask of the desktop ---------- */

let documentSeq = 0
const { dialogs, pending: pendingDialog, toastText } = providePcDialogs()

const shell = {
  openExplorer(folder?: string) {
    const existing = windows.value.find(w => w.key === 'explorer')
    if (existing) {
      // Reset first, so asking for the same folder twice navigates again.
      existing.start = undefined
      nextTick(() => {
        existing.start = folder
      })
    }
    openApp('explorer', undefined, { start: folder })
  },
  openNotepad(target: { file?: string, parent?: string } = {}) {
    openApp('notepad', undefined, {
      ...target,
      key: target.file
        ? `notepad:${target.file}`
        : `notepad:new${++documentSeq}`,
    })
  },
  openPaint(target: { file?: string, parent?: string } = {}) {
    openApp('paint', undefined, {
      ...target,
      key: target.file
        ? `paint:${target.file}`
        : `paint:new${++documentSeq}`,
    })
  },
  openViewer(file: string) {
    openApp('viewer', undefined, { file, key: `viewer:${file}` })
  },
  closeFor(file: string) {
    for (const win of windows.value.filter(w => w.file === file))
      close(win, true)
  },
  infect,
  launchOignon,
  hasOignon: () => bar.context(props.villageId).clitolandUnlocked,
}
const actions = createPcFileActions(shell, dialogs, (key, named) => t(key, named ?? {}))
provide(pcShellKey, shell)
provide(pcActionsKey, actions)

/* ---------- Login ---------- */

const PASSWORD = 'motdepasse123'
const typed = ref(0)
const loggingIn = ref(false)
let typingTimer: ReturnType<typeof setInterval> | undefined

function stopTyping() {
  if (typingTimer)
    clearInterval(typingTimer)
  typingTimer = undefined
}

function login() {
  if (loggingIn.value || sessionOpen.value)
    return
  stopTyping()
  typed.value = PASSWORD.length
  loggingIn.value = true
  sfx.play('pcLogin')
  setTimeout(() => {
    sessionOpen.value = true
    loggingIn.value = false
    welcome()
  }, reducedMotion.value ? 0 : 450)
}

function startTyping() {
  if (reducedMotion.value) {
    typed.value = PASSWORD.length
    return
  }
  typed.value = 0
  typingTimer = setInterval(() => {
    typed.value += 1
    if (typed.value >= PASSWORD.length)
      login()
  }, 70)
}

onMounted(() => {
  if (!sessionOpen.value) {
    sfx.play('pcBoot')
    startTyping()
  }
})
onBeforeUnmount(stopTyping)

const desktop = ref<HTMLElement | null>(null)
const { width: deskWidth, height: deskHeight } = useElementSize(desktop)
/** Windows float only when there is room for them. */
const fill = computed(() => deskWidth.value < 640 || deskHeight.value < 400)

const sizes: Record<AppId, { width: number, height: number }> = {
  ...pcGameSizes,
  messenger: { width: 760, height: 520 },
  mail: { width: 700, height: 480 },
  touitere: { width: 760, height: 560 },
  wiki: { width: 760, height: 560 },
  player: { width: 760, height: 680 },
  shlinder: { width: 420, height: 640 },
  etron: { width: 940, height: 620 },
  trash: { width: 420, height: 320 },
  explorer: { width: 700, height: 460 },
  notepad: { width: 560, height: 420 },
  paint: { width: 640, height: 500 },
  viewer: { width: 560, height: 420 },
  oignon: { width: 940, height: 640 },
  antivirus: { width: 420, height: 440 },
}

/** Look of each app, on the desktop, in the start menu and on its window. */
const appLook: Record<AppId | 'counter', { icon: string, tile: string }> = {
  ...pcGameLooks,
  messenger: { icon: 'i-carbon:chat', tile: 'bg-sky-500' },
  mail: { icon: 'i-carbon:email', tile: 'bg-rose-500' },
  counter: { icon: 'i-game-icons:beer-stein', tile: 'bg-amber-500' },
  touitere: { icon: '/pc/touitere.svg', tile: 'bg-white' },
  wiki: { icon: 'i-mdi:book-open-page-variant', tile: 'bg-gradient-to-br from-gray-100 to-gray-400 text-gray-900' },
  player: { icon: '/pc/splotireichy.svg', tile: 'bg-[#0e100f]' },
  shlinder: { icon: 'i-mdi:fire', tile: 'bg-gradient-to-br from-rose-500 to-orange-500' },
  etron: { icon: 'i-mdi:currency-btc', tile: 'bg-gradient-to-br from-amber-400 to-amber-700' },
  trash: { icon: 'i-carbon:trash-can', tile: 'bg-gray-500' },
  explorer: { icon: 'i-carbon:folder-open', tile: 'bg-amber-500' },
  notepad: { icon: 'i-carbon:document', tile: 'bg-teal-600' },
  paint: { icon: 'i-carbon:paint-brush', tile: 'bg-pink-600' },
  viewer: { icon: 'i-carbon:image', tile: 'bg-sky-600' },
  oignon: { icon: 'i-game-icons:garlic', tile: 'bg-[#5c3373]' },
  antivirus: { icon: 'i-mdi:shield-check', tile: 'bg-emerald-600' },
}

/** Badge of unread items of each app. */
/** The market only writes once its app has arrived. */
const marketMessages = computed(() => pcApps.isOpen('etron')
  ? market.pendingMessages.length
  : 0)
const marketMails = computed(() => pcApps.isOpen('etron')
  ? market.pendingMail.length
  : 0)
const badges = computed<Partial<Record<AppId | 'counter', number>>>(() => ({
  messenger: bar.unreadChats + marketMessages.value,
  mail: bar.unreadMails + marketMails.value,
  counter: bar.groupUnread,
  touitere: bar.unreadPosts,
}))

/** Desktop icons, in order: the games of the village sit before the market. */
const apps = computed(() => ([
  'messenger',
  'mail',
  'counter',
  'touitere',
  'shlinder',
  'wiki',
  'player',
  ...(villageGames[props.villageId as keyof typeof villageGames] ?? []),
  'etron',
  ...(slipRoad.discovered
    ? ['oignon' as const]
    : []),
  'explorer',
  'notepad',
  'paint',
  'antivirus',
  'trash',
] as const).filter(id => pcApps.isOpen(id === 'counter'
  ? 'messenger'
  : id)).map(id => ({
  id,
  fresh: id in pcApps.unseen,
  ...appLook[id],
  label: t(`components.pc.Screen.apps.${id}`),
  badge: badges.value[id] ?? 0,
})))

/** Icons of the desktop grid: the apps, then the files of the Desktop folder. */
const desktopEntries = computed<DesktopEntry[]>(() => [
  ...apps.value.map(app => ({
    id: app.id,
    label: app.label,
    aria: [
      app.label,
      app.fresh
        ? t('components.pc.Screen.fresh')
        : '',
      app.badge
        ? t('components.pc.Screen.unread', { n: app.badge }, app.badge)
        : '',
    ].filter(Boolean).join(', '),
    fresh: app.fresh
      ? t('components.pc.Screen.fresh')
      : undefined,
    icon: app.icon,
    tile: app.tile,
    badge: app.badge,
  })),
  ...files.children('desktop').map((node): DesktopEntry => ({
    id: node.id,
    label: node.name,
    icon: node.kind === 'folder'
      ? 'i-carbon:folder-open'
      : node.kind === 'text'
        ? 'i-carbon:document'
        : pixelsToDataUrl(node.pixels ?? '') || 'i-carbon:image',
    tile: node.kind === 'folder'
      ? 'bg-amber-500'
      : node.kind === 'text'
        ? 'bg-teal-600'
        : 'bg-white',
    menu: () => actions.nodeMenu(node.id),
  })),
])

/** Menu of the bare desktop. */
const { handlers: desktopMenuHandlers } = usePcContextMenu(contextMenu)
const desktopMenu = computed(() => desktopMenuHandlers(() => [
  ...actions.folderMenu('desktop'),
  'separator',
  {
    id: 'wallpaper',
    label: t('components.pc.Screen.menu.wallpaper'),
    icon: 'i-carbon:image',
    run: () => shell.openExplorer('images'),
  },
  {
    id: 'village-wallpaper',
    label: t('components.pc.Screen.menu.villageWallpaper'),
    icon: 'i-carbon:reset',
    disabled: !files.wallpaper,
    run: () => files.setWallpaper(null),
  },
  {
    id: 'arrange',
    label: t('components.pc.Screen.menu.arrange'),
    icon: 'i-carbon:grid',
    run: () => desktopIcons.value?.resetLayout(),
  },
]))

function openEntry(id: string) {
  if (files.get(id))
    actions.open(id)
  else
    launch(id as AppId | 'counter')
}

function onDesktopDrop(event: DragEvent) {
  const id = event.dataTransfer?.getData('application/x-pc-node')
  if (id) {
    event.preventDefault()
    actions.drop(id, 'desktop')
  }
}
function onDesktopDragOver(event: DragEvent) {
  if (event.dataTransfer?.types.includes('application/x-pc-node'))
    event.preventDefault()
}

/** Title and icon of an app's window. */
function titleOf(win: PcWindow) {
  const name = win.label ?? t(`components.pc.Screen.apps.${win.app}`)
  return {
    title: win.dirty
      ? `● ${name}`
      : name,
    icon: appLook[win.app].icon,
  }
}

let topZ = 10
const focused = computed(() => windows.value
  .filter(w => !w.minimized)
  .reduce<PcWindow | undefined>((top, w) => !top || w.z > top.z
    ? w
    : top, undefined))

/** Default size of an app's window, kept inside the desktop. */
function size(app: AppId) {
  const base = sizes[app]
  return {
    width: Math.min(base.width, Math.max(280, deskWidth.value - 24)),
    height: Math.min(base.height, Math.max(240, deskHeight.value - 24)),
  }
}

/** Size a window is drawn with: its own, kept inside the desktop. */
function dims(win: PcWindow) {
  return {
    width: Math.min(win.width, Math.max(280, deskWidth.value - 8)),
    height: Math.min(win.height, Math.max(200, deskHeight.value - 8)),
  }
}

function clamp(win: Pick<PcWindow, 'width'>, x: number, y: number) {
  const { width } = win
  return {
    x: Math.round(Math.min(Math.max(x, 96 - width), deskWidth.value - 96)),
    y: Math.round(Math.min(Math.max(y, 0), deskHeight.value - 36)),
  }
}

function focus(win: PcWindow) {
  win.minimized = false
  if (win.z !== topZ)
    win.z = ++topZ
}

/** Chat to open in the messenger once it is mounted. */
const messengerTarget = ref<string | null>(null)
let messenger: { open: (id: string) => void } | null = null
function setMessenger(el: unknown) {
  messenger = el as typeof messenger
}

function openApp(app: AppId, chat?: string, extra: Partial<Pick<PcWindow, 'start' | 'file' | 'parent'>> & { key?: string } = {}) {
  startMenu.value = false
  pcApps.markSeen(app)
  const key = extra.key ?? app
  const existing = windows.value.find(w => w.key === key)
  if (existing) {
    focus(existing)
  }
  else {
    sfx.play('pcOpen')
    const { width, height } = size(app)
    const offset = windows.value.length * 28
    windows.value.push({
      key,
      app,
      start: extra.start,
      file: extra.file,
      parent: extra.parent,
      width,
      height,
      maximized: false,
      ...clamp({ width }, (deskWidth.value - width) / 2 + offset, Math.max(8, (deskHeight.value - height) / 2 - 16) + offset),
      z: ++topZ,
      minimized: false,
    })
  }
  if (app === 'messenger' && chat) {
    if (existing)
      nextTick(() => messenger?.open(chat))
    else
      messengerTarget.value = chat
  }
}

/** Article the Shlagipédia should show, as asked by a trend of X. */
const wikiArticle = ref<PcArticleId | null>(null)

function openArticle(id: PcArticleId) {
  // Reset first, so asking twice for the same article navigates again.
  wikiArticle.value = null
  nextTick(() => {
    wikiArticle.value = id
  })
  openApp('wiki')
}

function launch(id: AppId | 'counter') {
  if (id === 'counter') {
    openApp('messenger', 'group')
  }
  else if (id === 'trash') {
    notifyAchievement({ type: 'tally', key: 'binopen' })
    shell.openExplorer(PC_TRASH)
  }
  else if (id === 'explorer') {
    shell.openExplorer()
  }
  else if (id === 'notepad') {
    shell.openNotepad()
  }
  else if (id === 'paint') {
    shell.openPaint()
  }
  else {
    openApp(id)
  }
}

/** A game window in front on a narrow screen takes the whole screen, taskbar included. */
const immersive = computed(() => fill.value
  && !!focused.value
  && !focused.value.minimized
  && focused.value.app in pcGames)
watch(immersive, on => emit('immersive', on), { immediate: true })
onBeforeUnmount(() => emit('immersive', false))

async function close(win: PcWindow, force = false) {
  if (!force && win.guard && !(await win.guard()))
    return
  sfx.play('pcClose')
  windows.value = windows.value.filter(w => w !== win)
  if (win.app === 'messenger')
    messengerTarget.value = null
}

function move(win: PcWindow, x: number, y: number) {
  Object.assign(win, clamp(dims(win), x, y))
}

function resize(win: PcWindow, rect: { x: number, y: number, width: number, height: number }) {
  win.width = Math.min(rect.width, deskWidth.value)
  win.height = Math.min(rect.height, deskHeight.value)
  Object.assign(win, clamp(win, rect.x, rect.y))
}

/** Big button / double click: fills the desktop, then goes back to the default size, centered. */
function toggleMaximize(win: PcWindow) {
  focus(win)
  if (!win.maximized) {
    win.maximized = true
    return
  }
  win.maximized = false
  const { width, height } = size(win.app)
  win.width = width
  win.height = height
  Object.assign(win, clamp(win, (deskWidth.value - width) / 2, Math.max(8, (deskHeight.value - height) / 2 - 16)))
}

/** Taskbar button: brings the window up, or hides it when it is on top. */
function toggle(win: PcWindow) {
  if (focused.value === win)
    win.minimized = true
  else
    focus(win)
}

/* ---------- Start menu ---------- */

const startRef = ref<HTMLElement | null>(null)
onClickOutside(startRef, () => {
  startMenu.value = false
})
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && startMenu.value) {
    startMenu.value = false
    event.stopPropagation()
  }
}

/* ---------- Notifications ---------- */

interface Notice {
  id: number
  title: string
  text: string
  icon: string
  open: () => void
}
const notices = ref<Notice[]>([])
let noticeId = 0

function notify(notice: Omit<Notice, 'id'>) {
  // Several messages from the same person at once make a single toast.
  if (notices.value.some(n => n.title === notice.title && n.text === notice.text))
    return
  const id = ++noticeId
  sfx.play('pcNotify')
  notices.value = [
    ...notices.value.slice(-2),
    { ...notice, id },
  ]
  setTimeout(dismiss, 5000, id)
}
function dismiss(id: number) {
  notices.value = notices.value.filter(n => n.id !== id)
}

/** Le lendemain d'un dépôt à Slip Road, quelqu'un cherche le Shlagémon. Une seule fois par dépôt. */
function wantedNotices() {
  for (const d of slipRoad.dueWanted()) {
    slipRoad.markWantedShown(d.id)
    notify({
      title: t('components.pc.Oignon.wanted.author'),
      text: t('components.pc.Oignon.wanted.text', {
        name: t(d.name),
      }),
      icon: '/pc/touitere.svg',
      open: () => {
        slipRoad.wantDeposits = true
        openApp('oignon')
      },
    })
  }
}

function welcome() {
  wantedNotices()
  const arrived = Object.keys(pcApps.unseen) as AppId[]
  if (arrived.length) {
    notify({
      title: t('components.pc.Screen.arrived'),
      text: arrived.map(id => t(`components.pc.Screen.apps.${id}`)).join(', '),
      icon: appLook[arrived[0]].icon,
      open: () => launch(arrived[0]),
    })
  }
  const count = bar.unreadChats + bar.unreadMails + marketMails.value + marketMessages.value
  if (!count)
    return
  notify({
    title: t('components.pc.Screen.welcome', { name: pseudo.value }),
    text: t('components.pc.Screen.unread', { n: count }, count),
    icon: 'i-carbon:notification',
    open: () => openApp(bar.unreadChats ? 'messenger' : 'mail'),
  })
}

const pendingIds = computed(() => bar.contacts.filter(c => c.pendingId).map(c => c.pendingId!))
watch(pendingIds, (ids, before) => {
  if (!sessionOpen.value || !pcApps.isOpen('messenger'))
    return
  for (const id of ids.filter(id => !before.includes(id))) {
    const contact = bar.contacts.find(c => c.pendingId === id)
    if (!contact)
      continue
    notify({
      title: contact.patron.character.name,
      text: t('components.pc.Screen.newMessage'),
      icon: 'i-carbon:chat',
      open: () => openApp('messenger', contact.patron.id),
    })
  }
})

const mailIds = computed(() => bar.inbox.map(m => m.mail.id))
watch(mailIds, (ids, before) => {
  if (!sessionOpen.value)
    return
  for (const id of ids.filter(id => !before.includes(id))) {
    const mail = bar.inbox.find(m => m.mail.id === id)?.mail
    if (!mail || mail.spam)
      continue
    notify({
      title: t('components.pc.Screen.newMail'),
      text: t(mail.subject),
      icon: 'i-carbon:email',
      open: () => openApp('mail'),
    })
  }
})

// The market keeps moving while the PC is open: news and mails arrive here.
market.sync()
useIntervalFn(() => market.sync(), 10_000)

const decisionIds = computed(() => market.decisions.map(d => d.id))
watch(decisionIds, (ids, before) => {
  if (!sessionOpen.value || !pcApps.isOpen('etron'))
    return
  for (const id of ids.filter(id => !before.includes(id))) {
    const def = etronDecision(id)
    if (!def)
      continue
    const mail = def.channel === 'mail'
    notify({
      title: def.from.name,
      text: mail && def.subject
        ? t(def.subject)
        : t('components.pc.Screen.newMessage'),
      icon: mail ? 'i-carbon:email' : 'i-carbon:chat',
      open: () => openApp(mail ? 'mail' : 'messenger'),
    })
  }
})

const postIds = computed(() => bar.feed.map(p => p.post.id))
watch(postIds, (ids, before) => {
  if (!sessionOpen.value || !pcApps.isOpen('touitere'))
    return
  for (const id of ids.filter(id => !before.includes(id))) {
    const post = bar.feed.find(p => p.post.id === id)?.post
    if (!post)
      continue
    notify({
      title: post.author.name,
      text: t('components.pc.Screen.newPost'),
      icon: '/pc/touitere.svg',
      open: () => openApp('touitere'),
    })
  }
})

// A regular finished a chat: another character whispers about it in their own DM.
const asideIds = computed(() => Object.keys(bar.asides))
watch(asideIds, (ids, before) => {
  if (!sessionOpen.value || !pcApps.isOpen('messenger'))
    return
  for (const id of ids.filter(id => !before.includes(id))) {
    const patron = bar.asideSpeaker(id)
    if (!patron)
      continue
    notify({
      title: patron.character.name,
      text: t('components.pc.Screen.newMessage'),
      icon: 'i-carbon:chat',
      open: () => openApp('messenger', patron.id),
    })
  }
})

onMounted(() => {
  if (sessionOpen.value)
    wantedNotices()
})

/* ---------- Viruses ---------- */

function infect(virus: PcVirusId) {
  // Pas de virus tant qu'il n'y a rien pour s'en débarrasser.
  if (!pcApps.isOpen('antivirus'))
    return
  const fresh = secrets.infect(virus)
  sfx.play('gWrong')
  notify({
    title: t('components.pc.Screen.virus.title'),
    text: t(fresh ? 'components.pc.Screen.virus.caught' : 'components.pc.Screen.virus.again'),
    icon: 'i-mdi:shield-alert',
    open: () => openApp('antivirus'),
  })
}

/** The worm writes now and then, as long as it is not removed. */
let propaganda = 0
useIntervalFn(() => {
  if (!sessionOpen.value || !secrets.infections.patriot || immersive.value)
    return
  const i = propaganda++ % PC_PATRIOT_SPEAKERS.length
  notify({
    title: PC_PATRIOT_SPEAKERS[i],
    text: t(`components.pc.Screen.virus.patriot${i + 1}`),
    icon: 'i-mdi:flag',
    open: () => openApp('antivirus'),
  })
}, 30_000)

/* ---------- Logout ---------- */

/** Whether the shutdown screen is showing (the logout is under way). */
const loggingOut = ref(false)
let logoutTimer: ReturnType<typeof setTimeout> | undefined

/** Shows a short "closing session" screen, then resets the PC and leaves. */
function logout() {
  if (loggingOut.value)
    return
  startMenu.value = false
  notices.value = []
  loggingOut.value = true
  sfx.play('pcShutdown')
  logoutTimer = setTimeout(() => {
    logoutTimer = undefined
    windows.value = []
    messengerTarget.value = null
    sessionOpen.value = false
    loggingOut.value = false
    emit('loggedOut')
  }, reducedMotion.value ? 700 : 1600)
}

onBeforeUnmount(() => {
  if (logoutTimer)
    clearTimeout(logoutTimer)
  // Leaving the PC ends the music of the player; the game's own comes back.
  music.stop()
})

/* ---------- Taskbar ---------- */

const now = ref(Date.now())
useIntervalFn(() => {
  now.value = Date.now()
}, 15_000)
const clock = computed(() => chatTime.time(now.value))
const date = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'short' }).format(now.value))
const drunkLabel = computed(() => t(`components.bar.DrunkChip.levels.${bar.drunkLevel}`))

/* ---------- Trash ---------- */

/** Le fichier de la corbeille de Clito Land : il ouvre Oignon et reste sur le bureau. */
function launchOignon() {
  slipRoad.discovered = true
  openApp('oignon')
}
</script>

<template>
  <div
    class="relative h-full min-h-0 w-full flex flex-col overflow-hidden rounded-xl bg-gray-900 bg-cover bg-center text-gray-900 dark:text-gray-100"
    :style="{ backgroundImage: wallpaper, imageRendering: chosenWallpaper?.pixelated ? 'pixelated' : undefined }"
    @keydown="onKeydown"
  >
    <PcContextMenu :sheet="fill" />
    <PcDialogHost :pending="pendingDialog" :toast="toastText" />

    <!-- Logout -->
    <div
      v-if="loggingOut"
      class="absolute inset-0 z-[2000] flex flex-col items-center justify-center gap-3 bg-gray-900 p-4 text-white"
      role="status"
    >
      <span
        class="i-carbon:circle-dash h-10 w-10"
        :class="reducedMotion ? '' : 'animate-spin'"
        aria-hidden="true"
      />
      <p class="text-lg font-bold">
        {{ t('components.pc.Screen.loggingOut') }}
      </p>
      <p class="text-xs text-white/70">
        {{ t('components.pc.Screen.loggingOutHint') }}
      </p>
    </div>

    <!-- Login -->
    <div
      v-if="!sessionOpen"
      class="flex flex-1 flex-col items-center justify-center gap-3 bg-black/35 p-4 text-white backdrop-blur-sm"
    >
      <span class="h-24 w-24 flex items-center justify-center border-4 border-white/80 rounded-full bg-white/20 shadow-lg">
        <span class="i-carbon:user-avatar-filled h-16 w-16" aria-hidden="true" />
      </span>
      <p class="text-2xl font-bold drop-shadow">
        {{ pseudo }}
      </p>
      <form class="flex flex-col items-center gap-2" @submit.prevent="login">
        <label class="sr-only" for="pc-password">{{ t('components.pc.Screen.password') }}</label>
        <div class="flex items-center overflow-hidden border border-white/60 rounded-lg bg-white/90 text-gray-900 shadow">
          <input
            id="pc-password"
            type="password"
            readonly
            class="w-48 bg-transparent px-3 py-2 text-lg tracking-widest outline-none"
            :value="PASSWORD.slice(0, typed)"
            aria-describedby="pc-password-hint"
          >
          <button
            type="submit"
            class="h-11 w-11 flex items-center justify-center bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-white"
            :disabled="loggingIn"
            :aria-label="t('components.pc.Screen.login')"
          >
            <span v-if="loggingIn" class="i-carbon:circle-dash h-5 w-5 animate-spin" aria-hidden="true" />
            <span v-else class="i-carbon:arrow-right h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p id="pc-password-hint" class="max-w-xs text-center text-xs text-white/90 drop-shadow">
          {{ loggingIn ? t('components.pc.Screen.loggingIn') : t('components.pc.Screen.hint', { password: PASSWORD }) }}
        </p>
      </form>
    </div>

    <!-- Desktop -->
    <template v-else>
      <PcMalware v-if="pcApps.isOpen('antivirus')" :quiet="immersive" @infect="infect" />

      <div ref="desktop" class="relative min-h-0 flex-1">
        <PcDesktopIcons
          ref="desktopIcons"
          :entries="desktopEntries"
          :width="deskWidth"
          :height="deskHeight"
          :aria-label="t('components.pc.Screen.desktop')"
          v-bind="desktopMenu"
          @open="openEntry"
          @dragover="onDesktopDragOver"
          @drop="onDesktopDrop"
        />

        <PcWindow
          v-for="win in windows"
          v-show="!win.minimized"
          :key="win.key"
          :title="titleOf(win).title"
          :icon="titleOf(win).icon"
          :fill="fill"
          :maximized="win.maximized"
          :x="win.x"
          :y="win.y"
          v-bind="dims(win)"
          :z="win.z"
          :active="focused === win"
          :bare="immersive && focused === win"
          @focus="focus(win)"
          @minimize="win.minimized = true"
          @close="close(win)"
          @move="(x: number, y: number) => move(win, x, y)"
          @resize="rect => resize(win, rect)"
          @maximize="toggleMaximize(win)"
          @title="label => win.label = label"
          @dirty="dirty => win.dirty = dirty"
          @guard="check => win.guard = check"
        >
          <PcMessenger
            v-if="win.app === 'messenger'"
            :ref="setMessenger"
            :village-id="villageId"
            :initial="messengerTarget"
          />
          <PcMail v-else-if="win.app === 'mail'" />
          <PcTouitere v-else-if="win.app === 'touitere'" @open-article="openArticle" />
          <PcShlinder v-else-if="win.app === 'shlinder'" :village-id="villageId" />
          <PcWiki v-else-if="win.app === 'wiki'" :article="wikiArticle" />
          <PcPlayer v-else-if="win.app === 'player'" />
          <PcMines v-else-if="win.app === 'mines'" />
          <PcRicochet v-else-if="win.app === 'ricochet'" />
          <PcLightsOut v-else-if="win.app === 'lights'" />
          <PcSokoban v-else-if="win.app === 'sokoban'" />
          <PcSudoku v-else-if="win.app === 'sudoku'" />
          <PcChess v-else-if="win.app === 'chess'" />
          <PcPicross v-else-if="win.app === 'picross'" />
          <PcEtronCoin v-else-if="win.app === 'etron'" />
          <PcOignon v-else-if="win.app === 'oignon'" />
          <PcExplorer v-else-if="win.app === 'explorer'" :start="win.start" />
          <PcNotepad v-else-if="win.app === 'notepad'" :file="win.file" :parent="win.parent" />
          <PcPaint v-else-if="win.app === 'paint'" :file="win.file" :parent="win.parent" />
          <PcViewer v-else-if="win.app === 'viewer' && win.file" :file="win.file" />
          <PcAntivirus v-else-if="win.app === 'antivirus'" />
        </PcWindow>

        <!-- Notifications -->
        <ul class="pointer-events-none absolute bottom-2 right-2 z-[1000] w-72 flex flex-col gap-2" aria-live="polite">
          <li
            v-for="n in notices"
            :key="n.id"
            class="pointer-events-auto flex items-start gap-2 border border-gray-200 rounded-lg bg-white/95 p-2 shadow-xl dark:border-gray-700 dark:bg-gray-800/95"
          >
            <button
              type="button"
              class="min-w-0 flex flex-1 items-start gap-2 text-left focus-visible:outline-2 focus-visible:outline-blue-500"
              @click="n.open(); dismiss(n.id)"
            >
              <PcAppIcon :icon="n.icon" class="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
              <span class="min-w-0 flex flex-col">
                <span class="truncate text-sm font-bold">{{ n.title }}</span>
                <span class="line-clamp-2 text-xs text-gray-600 dark:text-gray-300">{{ n.text }}</span>
              </span>
            </button>
            <button
              type="button"
              class="h-6 w-6 flex shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700"
              :aria-label="t('components.pc.Window.close')"
              @click="dismiss(n.id)"
            >
              <span class="i-carbon:close h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>

      <!-- Taskbar -->
      <footer v-if="!immersive" class="relative z-[1001] h-11 flex shrink-0 items-center gap-1 border-t border-white/10 bg-gray-900/85 px-1 text-white backdrop-blur">
        <div ref="startRef" class="relative">
          <button
            type="button"
            class="h-9 flex items-center gap-1.5 rounded-md from-green-500 to-green-700 bg-gradient-to-b px-2.5 text-sm font-bold italic shadow focus-visible:outline-2 focus-visible:outline-white hover:brightness-110"
            :aria-expanded="startMenu"
            aria-haspopup="menu"
            @click="startMenu = !startMenu"
          >
            <span class="i-mdi:emoticon-poop h-5 w-5" aria-hidden="true" />
            {{ t('components.pc.Screen.start') }}
          </button>
          <div
            v-if="startMenu"
            class="absolute bottom-11 left-0 w-60 overflow-hidden border border-gray-300 rounded-lg bg-white text-gray-900 shadow-2xl dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            role="menu"
          >
            <div class="flex items-center gap-2 from-blue-700 to-sky-500 bg-gradient-to-r px-3 py-2 text-white">
              <span class="i-carbon:user-avatar-filled h-8 w-8" aria-hidden="true" />
              <span class="truncate font-bold">{{ pseudo }}</span>
            </div>
            <button
              v-for="app in apps"
              :key="app.id"
              type="button"
              role="menuitem"
              class="w-full flex items-center gap-2 px-3 py-2 text-left text-sm focus-visible:bg-blue-100 hover:bg-blue-50 focus-visible:outline-none dark:focus-visible:bg-gray-700 dark:hover:bg-gray-700"
              @click="launch(app.id)"
            >
              <span class="h-7 w-7 flex items-center justify-center rounded-lg text-white" :class="app.tile">
                <PcAppIcon :icon="app.icon" class="h-4 w-4" />
              </span>
              <span class="flex-1">{{ app.label }}</span>
              <span v-if="app.badge" class="rounded-full bg-red-600 px-1.5 text-[11px] text-white font-bold">{{ app.badge }}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              class="w-full flex items-center gap-2 border-t border-gray-200 px-3 py-2 text-left text-sm dark:border-gray-700 focus-visible:bg-red-100 hover:bg-red-50 focus-visible:outline-none dark:hover:bg-red-900/30"
              @click="logout"
            >
              <span class="i-carbon:power h-5 w-5 text-red-600" aria-hidden="true" />
              {{ t('components.pc.Screen.logout') }}
            </button>
          </div>
        </div>

        <ul class="min-w-0 flex flex-1 items-center gap-1 overflow-x-auto" :aria-label="t('components.pc.Screen.openApps')">
          <li v-for="win in windows" :key="win.key" class="min-w-0">
            <button
              type="button"
              class="h-9 max-w-40 min-w-0 flex items-center gap-1.5 rounded-md px-2 text-sm hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
              :class="focused === win ? 'bg-white/20 shadow-[inset_0_-2px_0_rgb(96_165_250)]' : ''"
              :aria-pressed="focused === win"
              @click="toggle(win)"
            >
              <PcAppIcon :icon="titleOf(win).icon" class="h-4 w-4 shrink-0" />
              <span class="hidden truncate sm:inline">{{ titleOf(win).title }}</span>
              <span class="sr-only sm:hidden">{{ titleOf(win).title }}</span>
            </button>
          </li>
        </ul>

        <div class="flex shrink-0 items-center gap-2 px-1 text-xs">
          <div
            v-if="music.active && music.current"
            class="flex items-center gap-0.5 rounded-md bg-[#2be06a]/20 pl-1.5"
            role="group"
            :aria-label="t('components.pc.Player.tray.playing', { title: music.current.title })"
          >
            <button
              v-tooltip="t('components.pc.Player.tray.open')"
              type="button"
              class="max-w-28 flex items-center gap-1 truncate rounded px-1 py-1 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
              @click="openApp('player')"
            >
              <span class="i-mdi:headphones h-4 w-4 shrink-0 text-[#2be06a]" aria-hidden="true" />
              <span class="hidden truncate sm:inline">{{ music.current.title }}</span>
            </button>
            <button
              type="button"
              class="h-8 w-8 flex items-center justify-center rounded hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
              :aria-label="music.status === 'playing' ? t('components.pc.Player.pause') : t('components.pc.Player.play')"
              @click="music.toggle()"
            >
              <span :class="music.status === 'playing' ? 'i-carbon:pause-filled' : 'i-carbon:play-filled-alt'" class="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="h-8 w-8 flex items-center justify-center rounded hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
              :aria-label="t('components.pc.Player.stop')"
              @click="music.stop()"
            >
              <span class="i-carbon:stop-filled-alt h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <span
            v-if="bar.drunkLevel > 0"
            v-tooltip="t('components.pc.Screen.drunk', { level: drunkLabel })"
            class="flex items-center gap-1 px-1 py-0.5"
            role="img"
            :aria-label="t('components.pc.Screen.drunk', { level: drunkLabel })"
          >
            <span class="i-game-icons:beer-stein h-4 w-4 text-amber-400" aria-hidden="true" />
            <span class="hidden sm:inline">{{ drunkLabel }}</span>
          </span>
          <PcSoundControl :player-open="windows.some(w => w.app === 'player')" />
          <span v-tooltip="t('components.pc.Screen.wifi')" class="i-carbon:wifi h-4 w-4" role="img" :aria-label="t('components.pc.Screen.wifi')" />
          <time v-tooltip="date" class="flex flex-col items-end leading-tight tabular-nums">
            <span>{{ clock }}</span>
            <span class="hidden text-[10px] opacity-75 sm:inline">{{ date }}</span>
          </time>
        </div>
      </footer>
    </template>
  </div>
</template>
