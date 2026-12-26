<script setup lang="ts">
useReducedMotionClass()
useZoneTravelDirector()
</script>

<template>
  <RouterView />
  <PwaInstallBanner />
  <NotificationToasts />
  <SettingsMotionPromptHost />
  <SettingsReducedMotionPrompt />
  <FinalePreview />
  <IntroPreview />
</template>
