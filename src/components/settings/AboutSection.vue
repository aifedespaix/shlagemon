<script setup lang="ts">
import SettingsGroup from './SettingsGroup.vue'

const { t } = useI18n()

const links = computed(() => [
  {
    key: 'donate',
    icon: 'i-carbon-favorite',
    label: t('components.settings.AboutSection.donateLabel'),
    desc: t('components.settings.AboutSection.donateDesc'),
    href: 'https://ko-fi.com/aifes',
  },
  {
    key: 'discord',
    icon: 'i-mdi-discord',
    label: t('components.settings.AboutSection.discordLabel'),
    desc: t('components.settings.AboutSection.discordDesc'),
    href: 'https://discord.gg/TnKdgfxf',
  },
  {
    key: 'youtube',
    icon: 'i-mdi-youtube',
    label: t('components.settings.AboutSection.youtubeLabel'),
    desc: t('components.settings.AboutSection.youtubeDesc'),
    href: 'https://www.youtube.com/playlist?list=PL6EUPPQAaktVTKmJ64SV4tkcPLqE-Wm2f',
  },
])
</script>

<template>
  <SettingsGroup>
    <a
      v-for="link in links"
      :key="link.key"
      :href="link.href"
      target="_blank"
      rel="noopener noreferrer"
      class="min-h-14 flex items-center gap-3 rounded-xl px-3 py-2 outline-none transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-teal-500 dark:hover:bg-white/5 dark:focus-visible:ring-teal-300"
    >
      <span class="h-10 w-10 flex shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-xl text-teal-700 dark:text-teal-300">
        <span :class="link.icon" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex flex-1 flex-col gap-0.5">
        <span class="text-sm font-medium">{{ link.label }}</span>
        <span class="text-xs text-gray-500 dark:text-gray-400">{{ link.desc }}</span>
      </span>
      <span class="i-carbon-launch shrink-0 text-gray-400" aria-hidden="true" />
      <span class="sr-only">{{ t('components.settings.AboutSection.newTab') }}</span>
    </a>
  </SettingsGroup>
</template>
