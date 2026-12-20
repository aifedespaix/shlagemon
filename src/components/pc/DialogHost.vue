<script setup lang="ts">
import type { PcPendingDialog } from '~/composables/usePcDialogsHost'
import { usePcFilesStore } from '~/stores/pcFiles'

/** Draws the dialog that is open on the computer, and its toast. */
const props = defineProps<{
  pending: PcPendingDialog | null
  toast: string
}>()

const { t } = useI18n()
const files = usePcFilesStore()

const name = ref('')
const input = ref<HTMLInputElement | null>(null)

const open = computed({
  get: () => !!props.pending,
  set: (v) => {
    if (!v)
      cancel()
  },
})

watch(() => props.pending, async (p) => {
  if (p?.kind === 'ask') {
    name.value = p.value
    await nextTick()
    input.value?.focus()
    input.value?.select()
  }
})

function cancel() {
  const p = props.pending
  if (!p)
    return
  if (p.kind === 'confirm')
    p.resolve(false)
  else
    (p.resolve as (v: null) => void)(null)
}

function submit() {
  const p = props.pending
  if (p?.kind === 'ask' && name.value.trim())
    p.resolve(name.value)
}

/** Folders to pick from, indented by depth. */
const folders = computed(() => {
  const p = props.pending
  if (p?.kind !== 'folder')
    return []
  const out: { id: string, name: string, depth: number }[] = []
  const walk = (parent: string, depth: number) => {
    for (const n of files.children(parent).filter(n => n.kind === 'folder')) {
      if (p.exclude && n.id === p.exclude)
        continue
      out.push({ id: n.id, name: n.name, depth })
      walk(n.id, depth + 1)
    }
  }
  out.push(...(['desktop', 'documents', 'images'] as const).map(id => ({
    id,
    name: t(`components.pc.Explorer.places.${id}`),
    depth: 0,
  })))
  const roots = out.splice(0)
  for (const r of roots) {
    out.push(r)
    walk(r.id, 1)
  }
  return out
})

const texts = computed(() => {
  if (props.pending?.kind !== 'file')
    return []
  const out: { id: string, name: string, where: string }[] = []
  const walk = (parent: string, where: string) => {
    for (const n of files.children(parent)) {
      if (n.kind === 'text')
        out.push({ id: n.id, name: n.name, where })
      else if (n.kind === 'folder')
        walk(n.id, `${where} › ${n.name}`)
    }
  }
  for (const id of ['desktop', 'documents', 'images'] as const)
    walk(id, t(`components.pc.Explorer.places.${id}`))
  return out
})
</script>

<template>
  <UiModal v-model="open" :title="pending?.title" size="sm">
    <form v-if="pending?.kind === 'ask'" class="flex flex-col gap-3" @submit.prevent="submit">
      <input
        ref="input"
        v-model="name"
        type="text"
        maxlength="40"
        class="w-full border border-gray-300 rounded-lg bg-white px-3 py-2 text-base text-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
        :aria-label="pending.title"
      >
      <div class="flex justify-end gap-2">
        <UiButton variant="ghost" tone="neutral" native-type="button" @click="cancel">
          {{ t('components.pc.DialogHost.cancel') }}
        </UiButton>
        <UiButton variant="plain" tone="brand" native-type="submit" :disabled="!name.trim()">
          {{ pending.confirm }}
        </UiButton>
      </div>
    </form>

    <div v-else-if="pending?.kind === 'confirm'" class="flex flex-col gap-3">
      <p class="text-sm">
        {{ pending.text }}
      </p>
      <div class="flex justify-end gap-2">
        <UiButton variant="ghost" tone="neutral" native-type="button" @click="cancel">
          {{ t('components.pc.DialogHost.cancel') }}
        </UiButton>
        <UiButton variant="plain" :tone="pending.danger ? 'danger' : 'brand'" native-type="button" @click="pending.resolve(true)">
          {{ pending.confirm }}
        </UiButton>
      </div>
    </div>

    <ul v-else-if="pending?.kind === 'folder'" class="flex flex-col gap-0.5">
      <li v-for="f in folders" :key="f.id">
        <button
          type="button"
          class="min-h-11 w-full flex items-center gap-2 rounded-lg px-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
          :style="{ paddingLeft: `${8 + f.depth * 18}px` }"
          @click="pending.resolve(f.id)"
        >
          <span class="i-carbon:folder h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
          <span class="truncate">{{ f.name }}</span>
        </button>
      </li>
    </ul>

    <ul v-else-if="pending?.kind === 'file'" class="flex flex-col gap-0.5">
      <li v-for="f in texts" :key="f.id">
        <button
          type="button"
          class="min-h-11 w-full flex items-center gap-2 rounded-lg px-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
          @click="pending.resolve(f.id)"
        >
          <span class="i-carbon:document h-5 w-5 shrink-0 text-gray-500" aria-hidden="true" />
          <span class="min-w-0 flex flex-1 flex-col">
            <span class="truncate">{{ f.name }}</span>
            <span class="truncate text-xs text-gray-500">{{ f.where }}</span>
          </span>
        </button>
      </li>
      <li v-if="!texts.length" class="py-4 text-center text-sm text-gray-500">
        {{ t('components.pc.DialogHost.noText') }}
      </li>
    </ul>
  </UiModal>

  <p
    v-if="toast"
    role="status"
    class="pointer-events-none absolute bottom-14 left-1/2 z-[3100] max-w-[90%] rounded-full bg-gray-900/95 px-4 py-2 text-center text-sm text-white shadow-lg -translate-x-1/2"
  >
    {{ toast }}
  </p>
</template>
