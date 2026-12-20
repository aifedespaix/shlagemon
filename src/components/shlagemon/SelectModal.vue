<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Modal wrapper to select a Shlagémon from the player's collection.
 * Emits the selected Shlagémon and closes itself.
 */
interface Props {
  /** Whether the modal is visible. */
  modelValue: boolean
  /** Displayed title of the modal. */
  title: string
  /** IDs of pre-selected Shlagémons. */
  selectedIds?: string[]
  /** IDs of disabled Shlagémons. */
  disabledIds?: string[]
  /** IDs masqués de la liste (ex. déjà au maximum de ce que l'action améliore). */
  hiddenIds?: string[]
  /** Message affiché quand tous les Shlagémons sont masqués. */
  allHiddenMessage?: string
  /** Disable selection interactions. */
  locked?: boolean
  /** Whether selecting also sets the active combatant. */
  selectsActive?: boolean
  /**
   * Close the modal automatically when a Shlagémon is selected.
   * Defaults to `true` to preserve current behaviour.
   */
  closeOnSelect?: boolean
  /** Affiche les pastilles de lignée et d'évolution (choix des membres du Multi-EXP). */
  showLineage?: boolean
}

defineOptions({ name: 'ShlagemonSelectModal' })

const props = withDefaults(defineProps<Props>(), {
  selectedIds: () => [],
  disabledIds: () => [],
  hiddenIds: () => [],
  allHiddenMessage: undefined,
  locked: false,
  selectsActive: false,
  closeOnSelect: true,
  showLineage: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'select', mon: DexShlagemon): void
}>()

const open = useVModel(props, 'modelValue', emit)
const dex = useShlagedexStore()
const { t } = useI18n()

const visibleCount = computed(() => props.hiddenIds.length
  ? dex.shlagemons.filter(m => !props.hiddenIds.includes(m.id)).length
  : dex.shlagemons.length)

const principalChange = usePrincipalChangeStore()

function finishSelect(mon: DexShlagemon) {
  emit('select', mon)
  if (props.closeOnSelect)
    open.value = false
}

function handleSelect(mon: DexShlagemon) {
  // Si le changement de principal demande confirmation, le choix attend la réponse.
  if (props.selectsActive)
    principalChange.request(mon, () => finishSelect(mon))
  else
    finishSelect(mon)
}

function handleActivate(mon: DexShlagemon) {
  if (props.selectsActive)
    principalChange.request(mon)
}
</script>

<template>
  <UiModal v-model="open" size="lg" fill :title="title" content-padding="none">
    <!-- Hauteur fixe (fill) : la modale ne rétrécit pas quand la liste se vide. Recherche et tri restent fixes, seule la liste défile. -->
    <div class="min-h-0 flex flex-1 flex-col gap-2 px-4 pb-4 pt-2">
      <slot name="header" />

      <p v-if="locked" class="shrink-0 text-center text-sm">
        {{ t('components.shlagemon.SelectModal.locked') }}
      </p>
      <ShlagemonListGeneric
        v-if="visibleCount"
        class="min-h-0 flex-1"
        :highlight-ids="selectedIds"
        :disabled-ids="disabledIds"
        :hidden-ids="hiddenIds"
        :locked="locked"
        :show-lineage="showLineage"
        :active-id="dex.activeShlagemon?.id"
        @select="handleSelect"
        @activate="handleActivate"
      />
      <p v-else class="m-auto text-center text-sm">
        {{ allHiddenMessage && dex.shlagemons.length ? allHiddenMessage : t('components.shlagemon.SelectModal.noAvailable') }}
      </p>
      <slot />
    </div>
  </UiModal>
</template>
