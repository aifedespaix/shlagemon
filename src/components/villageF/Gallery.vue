<script setup lang="ts">
import { usePcFilesStore } from '~/stores/pcFiles'

/** Les affiches taguées : favoris, fond d'écran, téléchargement. Sans défilement : des pages. */
const open = defineModel<boolean>({ required: true })

const k = 'components.villageF.Gallery'
const { t } = useI18n()
const gallery = useTagGallery()
const files = usePcFilesStore()

const PER_PAGE = 6
const onlyFav = ref(false)
const page = ref(0)
const list = computed(() => gallery.shots.value.filter(s => !onlyFav.value || s.fav))
const pages = computed(() => Math.max(1, Math.ceil(list.value.length / PER_PAGE)))
const shown = computed(() => list.value.slice(page.value * PER_PAGE, (page.value + 1) * PER_PAGE))
watch(pages, n => (page.value = Math.min(page.value, n - 1)))

const picked = ref('')
const shot = computed(() => gallery.shots.value.find(s => s.id === picked.value))
const sure = ref(false)
const done = ref(false)
watch([picked, open], () => {
  sure.value = false
  done.value = false
})
watch(open, on => !on && (picked.value = ''))

function wallpaper() {
  files.setWallpaper(`tag:${picked.value}`)
  done.value = true
}
function erase() {
  if (!sure.value) {
    sure.value = true
    return
  }
  if (files.wallpaper === `tag:${picked.value}`)
    files.setWallpaper(null)
  void gallery.remove(picked.value)
  picked.value = ''
}
</script>

<template>
  <UiModal v-model="open" size="sm" :title="t(`${k}.title`)">
    <div v-if="shot" class="flex flex-col items-center gap-2">
      <img :src="shot.src" alt="" class="gallery__big">
      <p v-if="done" class="m-0 text-center text-sm font-bold" aria-live="polite">
        {{ t(`${k}.wallpaperDone`) }}
      </p>
      <div class="grid grid-cols-2 w-full gap-2">
        <UiButton variant="tonal" native-type="button" :aria-pressed="shot.fav" @click="gallery.favorite(shot.id)">
          <span :class="shot.fav ? 'i-carbon:favorite-filled' : 'i-carbon:favorite'" aria-hidden="true" />
          {{ t(`${k}.${shot.fav ? 'unfavorite' : 'favorite'}`) }}
        </UiButton>
        <UiButton variant="tonal" native-type="button" @click="wallpaper">
          {{ t(`${k}.wallpaper`) }}
        </UiButton>
        <a class="gallery__link" :href="shot.src" :download="`shlag-${shot.at}.jpg`">{{ t(`${k}.download`) }}</a>
        <UiButton variant="outline" tone="danger" native-type="button" @click="erase">
          {{ t(`${k}.${sure ? 'confirm' : 'delete'}`) }}
        </UiButton>
      </div>
      <UiButton variant="ghost" tone="neutral" native-type="button" @click="picked = ''">
        {{ t(`${k}.back`) }}
      </UiButton>
    </div>
    <div v-else class="flex flex-col gap-2">
      <div class="flex justify-center gap-2">
        <UiButton size="sm" :variant="onlyFav ? 'ghost' : 'tonal'" native-type="button" :aria-pressed="!onlyFav" @click="onlyFav = false">
          {{ t(`${k}.all`) }}
        </UiButton>
        <UiButton size="sm" :variant="onlyFav ? 'tonal' : 'ghost'" native-type="button" :aria-pressed="onlyFav" @click="onlyFav = true">
          {{ t(`${k}.onlyFav`) }}
        </UiButton>
      </div>
      <p v-if="!list.length" class="m-0 py-6 text-center">
        {{ t(`${k}.empty`) }}
      </p>
      <div v-else class="grid grid-cols-3 gap-2">
        <button v-for="(s, i) in shown" :key="s.id" type="button" class="gallery__tile" :aria-label="t(`${k}.open`, { n: page * PER_PAGE + i + 1 })" @click="picked = s.id">
          <img :src="s.src" alt="">
          <span v-if="s.fav" class="gallery__fav i-carbon:favorite-filled" aria-hidden="true" />
        </button>
      </div>
      <div v-if="pages > 1" class="flex items-center justify-center gap-3">
        <UiButton size="sm" variant="outline" tone="neutral" native-type="button" :aria-label="t(`${k}.previous`)" @click="page = (page + pages - 1) % pages">
          ‹
        </UiButton>
        <span>{{ page + 1 }}/{{ pages }}</span>
        <UiButton size="sm" variant="outline" tone="neutral" native-type="button" :aria-label="t(`${k}.next`)" @click="page = (page + 1) % pages">
          ›
        </UiButton>
      </div>
    </div>
  </UiModal>
</template>

<style scoped>
.gallery__big {
  max-width: 100%;
  max-height: 45dvh;
  border-radius: 0.5rem;
  object-fit: contain;
}
.gallery__tile {
  position: relative;
  height: 20dvh;
  overflow: hidden;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.5rem;
  cursor: pointer;
}
.gallery__tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.gallery__fav {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  color: #f43f5e;
  font-size: 1.25rem;
}
.gallery__link {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 2.5rem;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.75rem;
  color: inherit;
  font-weight: 600;
  text-decoration: none;
}
</style>
