<script setup lang="ts">
import type { DesktopEntry } from './DesktopIcons.vue'
import type { PcGameId } from '~/data/pc/games'
import type { PcArticleId } from '~/type/pc'
import type { VillageZoneId } from '~/type/zone'
import { providePcContextMenu, usePcContextMenu } from '~/composables/usePcContextMenu'
import { etronDecision } from '~/data/etronDecisions'
import { pcGameLooks, pcGames, pcGameSizes, villageGames } from '~/data/pc/games'
import { usePlayerStore } from '~/stores/player'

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
const wallpaper = computed(() => `url(/pc/wallpapers/${props.villageId}.svg)`)

/* ---------- Windows ---------- */

type AppId = 'messenger' | 'mail' | 'touitere' | 'wiki' | 'player' | 'etron' | 'trash' | 'oignon' | PcGameId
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
}

/** Open windows, in opening order. */
const windows = ref<PcWindow[]>([])
/** Whether the start menu is open. */
const startMenu = ref(false)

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
  player: { width: 560, height: 620 },
  etron: { width: 940, height: 620 },
  trash: { width: 420, height: 320 },
  oignon: { width: 940, height: 640 },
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
  etron: { icon: 'i-mdi:currency-btc', tile: 'bg-gradient-to-br from-amber-400 to-amber-700' },
  trash: { icon: 'i-carbon:trash-can', tile: 'bg-gray-500' },
  oignon: { icon: 'i-game-icons:garlic', tile: 'bg-[#5c3373]' },
}

/** Badge of unread items of each app. */
const badges = computed<Partial<Record<AppId | 'counter', number>>>(() => ({
  messenger: bar.unreadChats + market.pendingMessages.length,
  mail: bar.unreadMails + market.pendingMail.length,
  counter: bar.groupUnread,
  touitere: bar.unreadPosts,
}))

/** Desktop icons, in order: the games of the village sit before the market. */
const apps = computed(() => ([
  'messenger',
  'mail',
  'counter',
  'touitere',
  'wiki',
  'player',
  ...(villageGames[props.villageId as keyof typeof villageGames] ?? []),
  'etron',
  ...(slipRoad.discovered
    ? ['oignon' as const]
    : []),
  'trash',
] as const).map(id => ({
  id,
  ...appLook[id],
  label: t(`components.pc.Screen.apps.${id}`),
  badge: badges.value[id] ?? 0,
})))

/** Icons of the desktop grid: the apps for now. */
const desktopEntries = computed<DesktopEntry[]>(() => apps.value.map(app => ({
  id: app.id,
  label: app.label,
  aria: app.badge
    ? `${app.label}, ${t('components.pc.Screen.unread', { n: app.badge }, app.badge)}`
    : app.label,
  icon: app.icon,
  tile: app.tile,
  badge: app.badge,
})))

/** Menu of the bare desktop. */
const { handlers: desktopMenuHandlers } = usePcContextMenu(contextMenu)
const desktopMenu = computed(() => desktopMenuHandlers(() => [
  {
    id: 'arrange',
    label: t('components.pc.Screen.menu.arrange'),
    icon: 'i-carbon:grid',
    run: () => desktopIcons.value?.resetLayout(),
  },
]))

/** Title and icon of an app's window. */
function titleOf(app: AppId) {
  return {
    title: t(`components.pc.Screen.apps.${app}`),
    icon: appLook[app].icon,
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

function openApp(app: AppId, chat?: string) {
  startMenu.value = false
  const existing = windows.value.find(w => w.key === app)
  if (existing) {
    focus(existing)
  }
  else {
    sfx.play('pcOpen')
    const { width, height } = size(app)
    const offset = windows.value.length * 28
    windows.value.push({
      key: app,
      app,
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
  if (id === 'counter')
    openApp('messenger', 'group')
  else
    openApp(id)
}

/** A game window in front on a narrow screen takes the whole screen, taskbar included. */
const immersive = computed(() => fill.value
  && !!focused.value
  && !focused.value.minimized
  && focused.value.app in pcGames)
watch(immersive, on => emit('immersive', on), { immediate: true })
onBeforeUnmount(() => emit('immersive', false))

function close(win: PcWindow) {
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
  const count = bar.unreadChats + bar.unreadMails + market.pendingMail.length + market.pendingMessages.length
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
  if (!sessionOpen.value)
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
  if (!sessionOpen.value)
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
  if (!sessionOpen.value)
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
  if (!sessionOpen.value)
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

const trashFiles = computed(() => [
  'program',
  'apology',
  'tab',
  'holidays',
  ...(bar.context(props.villageId).clitolandUnlocked
    ? ['oignon' as const]
    : []),
] as const)
const trashRefused = ref(false)

/** Le fichier de la corbeille de Clito Land : il ouvre Oignon et reste sur le bureau. */
function launchOignon() {
  slipRoad.discovered = true
  openApp('oignon')
}
</script>

<template>
  <div
    class="relative h-full min-h-0 w-full flex flex-col overflow-hidden rounded-xl bg-gray-900 bg-cover bg-center text-gray-900 dark:text-gray-100"
    :style="{ backgroundImage: wallpaper }"
    @keydown="onKeydown"
  >
    <PcContextMenu :sheet="fill" />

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
      <div ref="desktop" class="relative min-h-0 flex-1">
        <PcDesktopIcons
          ref="desktopIcons"
          :entries="desktopEntries"
          :width="deskWidth"
          :height="deskHeight"
          :aria-label="t('components.pc.Screen.desktop')"
          v-bind="desktopMenu"
          @open="launch($event as AppId | 'counter')"
        />

        <PcWindow
          v-for="win in windows"
          v-show="!win.minimized"
          :key="win.key"
          :title="titleOf(win.app).title"
          :icon="titleOf(win.app).icon"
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
        >
          <PcMessenger
            v-if="win.app === 'messenger'"
            :ref="setMessenger"
            :village-id="villageId"
            :initial="messengerTarget"
          />
          <PcMail v-else-if="win.app === 'mail'" />
          <PcTouitere v-else-if="win.app === 'touitere'" @open-article="openArticle" />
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
          <div v-else class="flex flex-1 flex-col gap-2 bg-white p-3 text-sm dark:bg-gray-800">
            <ul class="flex flex-col divide-y divide-gray-200 dark:divide-gray-700">
              <li v-for="file in trashFiles" :key="file" class="flex items-center gap-2 py-1.5">
                <span class="i-carbon:document h-5 w-5 shrink-0 text-gray-500" aria-hidden="true" />
                <span class="min-w-0 flex flex-1 flex-col">
                  <span class="truncate text-xs font-mono">{{ t(`components.pc.Screen.trash.${file}.name`) }}</span>
                  <span class="truncate text-xs text-gray-500 italic dark:text-gray-400">{{ t(`components.pc.Screen.trash.${file}.note`) }}</span>
                </span>
                <UiButton v-if="file === 'oignon'" size="sm" variant="outline" tone="neutral" native-type="button" @click="launchOignon">
                  {{ t('components.pc.Screen.trash.launch') }}
                </UiButton>
              </li>
            </ul>
            <div class="mt-auto flex flex-col items-end gap-1">
              <UiButton size="sm" variant="outline" tone="neutral" native-type="button" @click="trashRefused = true">
                <span class="i-carbon:trash-can" aria-hidden="true" />
                {{ t('components.pc.Screen.trash.empty') }}
              </UiButton>
              <p v-if="trashRefused" class="text-right text-xs text-gray-600 dark:text-gray-300" role="status">
                {{ t('components.pc.Screen.trash.refused') }}
              </p>
            </div>
          </div>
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
          <li v-for="win in windows" :key="win.app" class="min-w-0">
            <button
              type="button"
              class="h-9 max-w-40 min-w-0 flex items-center gap-1.5 rounded-md px-2 text-sm hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
              :class="focused === win ? 'bg-white/20 shadow-[inset_0_-2px_0_rgb(96_165_250)]' : ''"
              :aria-pressed="focused === win"
              @click="toggle(win)"
            >
              <PcAppIcon :icon="titleOf(win.app).icon" class="h-4 w-4 shrink-0" />
              <span class="hidden truncate sm:inline">{{ titleOf(win.app).title }}</span>
              <span class="sr-only sm:hidden">{{ titleOf(win.app).title }}</span>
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
