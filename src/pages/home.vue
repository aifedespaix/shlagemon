<script setup lang="ts">
import { useDark, useMounted, useToggle } from '@vueuse/core'
import { getFestivalTrack, getRandomHomeTrack, isHomeTrack } from '~/data/music'
import { allShlagemons } from '~/data/shlagemons'
import { allowDirectGameEntry } from '~/utils/gameEntry'
import { localizedPath } from '~/utils/localized-path'

const { t, locale } = useI18n()
usePageHead({
  title: () => t('pages.home.title'),
  description: () => t('pages.home.description'),
})

const router = useRouter()
const mounted = useMounted()
const gameState = useGameStateStore()
const dex = useShlagedexStore()
const save = useSaveStore()
const isDark = useDark()
const toggleDark = useToggle(isDark)
const { switchLang } = useLangSwitch()

const showSettings = ref(false)
const showNews = ref(false)
const showNewGame = ref(false)

const starters = ['carapouffe', 'salamiches', 'bulgrosboule']

const playPath = computed(() => localizedPath('play', locale.value))
const importPath = computed(() => localizedPath('save-import', locale.value))
const dexPath = computed(() => localizedPath('shlagedex', locale.value))
const privacyPath = computed(() => localizedPath('privacy-policy', locale.value))

/** Une partie existe : le starter a été choisi ou des Shlagémons sont déjà dans le dex. */
const hasSave = computed(() => mounted.value && (gameState.hasPokemon || dex.shlagemons.length > 0))
const mascot = computed(() => dex.activeShlagemon ?? dex.shlagemons[0] ?? null)

const summary = computed(() => {
  const mon = mascot.value
  if (!mon)
    return ''
  return t('pages.home.summary', {
    name: t(mon.base.name),
    level: mon.lvl,
    count: dex.shlagemons.length,
  })
})

const audio = useAudioStore()

// Le menu a sa propre musique, jamais celle de la zone de la partie.
// Pendant une fête qui a sa musique, c'est elle qu'on entend.
function playHomeMusic() {
  const track = getFestivalTrack(useFestivalStore().edition?.festival.music) ?? getRandomHomeTrack()
  if (audio.isMusicEnabled && track)
    audio.fadeToMusic(track)
}

onMounted(playHomeMusic)

onBeforeUnmount(() => {
  // Si la musique d'accueil joue encore, on la coupe pour laisser la place à celle de la zone.
  if (isHomeTrack(audio.currentTrack()))
    audio.fadeOutMusic()
})

const loginCalendar = useLoginCalendarStore()
const lootModal = useLootBoxModalStore()
/** « Jouer » a été touché : on entre dans la partie une fois le cadeau du jour refermé. */
const entering = ref(false)

function enterGame() {
  router.push(playPath.value)
}

// Le cadeau du jour passe avant le jeu : aucun combat (ni shiny) ne démarre derrière lui.
function play() {
  if (gameState.hasPokemon && loginCalendar.canClaim()) {
    entering.value = true
    loginCalendar.panelOpen = true
    return
  }
  enterGame()
}

watch(() => loginCalendar.panelOpen || lootModal.isVisible, (busy) => {
  if (busy || !entering.value)
    return
  // « Ouvrir la boîte » ferme le calendrier puis ouvre la boîte juste après : on laisse ce tour passer.
  setTimeout(() => {
    if (!entering.value || loginCalendar.panelOpen || lootModal.isVisible)
      return
    entering.value = false
    enterGame()
  })
})

// Parti ailleurs sans passer par là : le cadeau ne reste pas « ouvert » derrière.
onBeforeUnmount(() => {
  loginCalendar.panelOpen = false
})

function openExport() {
  showNewGame.value = false
  showSettings.value = true
}

function startOver() {
  save.clearPersisted()
  save.reset()
  allowDirectGameEntry()
  window.location.assign(playPath.value)
}

async function toggleLanguage() {
  const next = locale.value === 'fr'
    ? 'en'
    : 'fr'
  const path = await switchLang(next)
  if (path)
    router.push(path)
}
</script>

<template>
  <div class="h-full flex flex-col animate-fade-in overflow-auto bg-gray-50 dark:bg-gray-900">
    <header class="flex shrink-0 items-center justify-end gap-2 p-3">
      <UiButton type="icon" size="sm" :aria-label="t('pages.home.language')" @click="toggleLanguage">
        <span class="i-carbon-language" aria-hidden="true" />
      </UiButton>
      <UiButton type="icon" size="sm" :aria-label="t('pages.home.theme')" @click="toggleDark()">
        <span :class="isDark ? 'i-carbon-sun' : 'i-carbon-moon'" aria-hidden="true" />
      </UiButton>
    </header>

    <main class="mx-auto max-w-sm w-full flex flex-1 flex-col items-center justify-center gap-2 px-6 py-6 sm:max-w-md">
      <div class="h-28 flex items-end justify-center sm:h-32">
        <ShlagemonImage v-if="hasSave && mascot" :id="mascot.base.id" :shiny="mascot.isShiny" :ultra="mascot.isUltra" :alt="t(mascot.base.name)" class="h-full w-auto" />
        <template v-else>
          <img
            v-for="id in starters"
            :key="id"
            :src="`/shlagemons/${id}/${id}.webp`"
            alt=""
            class="h-full w-auto"
            width="128"
            height="128"
          >
        </template>
      </div>

      <h1 class="m-0">
        <img src="/logo.webp" :alt="t('pages.home.logoAlt')" class="mx-auto max-w-full w-56 sm:w-72">
      </h1>
      <p class="mb-4 text-center text-sm text-gray-600 dark:text-gray-300">
        {{ t('pages.home.tagline') }}
      </p>

      <div class="w-full flex flex-col gap-2.5" :class="mounted ? '' : 'invisible'">
        <UiButton variant="plain" size="lg" block class="min-h-14 flex-col text-lg" @click="play">
          <span class="font-bold">{{ hasSave ? t('pages.home.continue') : t('pages.home.start') }}</span>
          <span v-if="hasSave && summary" class="text-xs font-normal opacity-85">{{ summary }}</span>
        </UiButton>

        <div class="grid grid-cols-2 gap-2.5">
          <UiButton v-if="hasSave" variant="outline" tone="neutral" block class="min-h-11 gap-2 whitespace-nowrap px-2" @click="showNewGame = true">
            <span class="i-carbon-add" aria-hidden="true" />
            {{ t('pages.home.newGame') }}
          </UiButton>
          <UiButton variant="outline" tone="neutral" block class="min-h-11 gap-2 whitespace-nowrap px-2" @click="router.push(importPath)">
            <span class="i-carbon-download" aria-hidden="true" />
            {{ t('pages.home.import') }}
          </UiButton>
          <UiButton variant="outline" tone="neutral" block class="min-h-11 gap-2 whitespace-nowrap px-2" @click="showNews = true">
            <span class="i-carbon-bullhorn" aria-hidden="true" />
            {{ t('pages.home.news') }}
          </UiButton>
          <UiButton variant="outline" tone="neutral" block class="min-h-11 gap-2 whitespace-nowrap px-2" :class="{ 'col-span-2': !hasSave }" @click="showSettings = true">
            <span class="i-carbon-settings" aria-hidden="true" />
            {{ t('pages.home.settings') }}
          </UiButton>
        </div>

        <ApkHomeButton />
      </div>
    </main>

    <section class="mx-auto max-w-2xl w-full px-6 pb-6 text-sm text-gray-600 dark:text-gray-300" aria-labelledby="home-about-title">
      <h2 id="home-about-title" class="mb-2 text-lg text-gray-800 font-bold dark:text-gray-100">
        {{ t('pages.home.about.title') }}
      </h2>
      <p class="mb-4">
        {{ t('pages.home.about.intro') }}
      </p>
      <div class="grid gap-4 sm:grid-cols-3">
        <div>
          <h3 class="mb-1 text-gray-800 font-semibold dark:text-gray-100">
            {{ t('pages.home.about.catchTitle') }}
          </h3>
          <p>{{ t('pages.home.about.catch', { count: allShlagemons.length }) }}</p>
        </div>
        <div>
          <h3 class="mb-1 text-gray-800 font-semibold dark:text-gray-100">
            {{ t('pages.home.about.battleTitle') }}
          </h3>
          <p>{{ t('pages.home.about.battle') }}</p>
        </div>
        <div>
          <h3 class="mb-1 text-gray-800 font-semibold dark:text-gray-100">
            {{ t('pages.home.about.freeTitle') }}
          </h3>
          <p>{{ t('pages.home.about.free') }}</p>
        </div>
      </div>
      <p class="mt-4">
        <RouterLink :to="dexPath" class="underline">
          {{ t('pages.home.about.dexLink') }}
        </RouterLink>
      </p>
    </section>

    <footer class="flex shrink-0 justify-center gap-4 p-3 text-xs text-gray-500 dark:text-gray-400">
      <RouterLink :to="privacyPath" class="underline">
        {{ t('pages.home.privacy') }}
      </RouterLink>
      <a href="https://github.com/aifedespaix/shlagemon" target="_blank" rel="noopener" class="underline">GitHub</a>
    </footer>

    <UpdateSnackbar on-home />
    <HomeMusicPrompt @enabled="playHomeMusic" />
    <SettingsSettingsModal v-model="showSettings" />
    <LoginCalendarModal />
    <LootboxOpenModal />
    <HomeNewsModal v-model="showNews" />
    <HomeNewGameModal v-model="showNewGame" @confirm="startOver" @export="openExport" />
  </div>
</template>
