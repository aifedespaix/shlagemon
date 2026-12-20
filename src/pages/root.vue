<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { SITE_URL } from '~/constants/site'

useLocaleRedirect('/')

useHead({
  link: [
    { rel: 'canonical', href: `${SITE_URL}/en` },
    { rel: 'alternate', hreflang: 'en', href: `${SITE_URL}/en` },
    { rel: 'alternate', hreflang: 'fr', href: `${SITE_URL}/fr` },
  ],
})
</script>

<template>
  <Loader />
</template>
