<script setup lang="ts">
const modal = useEggHatchModalStore()
const { t } = useI18n()

const many = computed(() => modal.mons.length > 1)
</script>

<template>
  <UiModal v-model="modal.isVisible" size="sm" :title="many ? t('components.egg.HatchModal.messageMany', { count: modal.mons.length }) : undefined">
    <div class="flex flex-col items-center gap-3 p-3">
      <template v-if="!many">
        <h3 class="text-center text-lg font-bold">
          {{ t('components.egg.HatchModal.message', { name: modal.mon ? t(modal.mon.base.name) : '' }) }}
        </h3>
        <div class="h-28 w-28">
          <ShlagemonImage
            v-if="modal.mon"
            :id="modal.mon.base.id"
            :alt="t(modal.mon.base.name)"
            :shiny="modal.mon.isShiny" :ultra="modal.mon.isUltra"
          />
        </div>
      </template>
      <ul v-else class="grid grid-cols-2 w-full gap-2">
        <li
          v-for="m in modal.mons"
          :key="m.id"
          class="flex flex-col items-center gap-1 border border-gray-200 rounded-xl p-2 dark:border-gray-700"
        >
          <div class="h-16 w-16">
            <ShlagemonImage :id="m.base.id" :alt="t(m.base.name)" :shiny="m.isShiny" :ultra="m.isUltra" />
          </div>
          <span class="text-center text-xs font-semibold">{{ t(m.base.name) }}</span>
        </li>
      </ul>
      <UiButton variant="plain" tone="brand" size="lg" block native-type="button" @click="modal.close()">
        {{ t('components.egg.HatchModal.ok') }}
      </UiButton>
    </div>
  </UiModal>
</template>
