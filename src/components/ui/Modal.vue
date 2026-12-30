<script setup lang="ts">
import { useBackdropClick } from '~/composables/useBackdropClick'
import { useTapGuard } from '~/composables/useTapGuard'

/**
 * Gabarit unique de toutes les modales du jeu (balise `<dialog>` native).
 *
 * - Mobile (< 640 px) : feuille ancrée en bas, poignée, glisser vers le bas
 *   pour fermer, marge de sécurité en bas.
 * - PC : modale centrée, largeur selon `size`.
 * - En-tête standard : titre (prop `title` ou slot `#title`) + bouton de
 *   fermeture 44 px toujours au même endroit (haut droite). Sans titre, le
 *   bouton flotte en haut à droite.
 * - Corps défilant (`overscroll-behavior: contain`), page derrière bloquée,
 *   pied optionnel (slot `#footer`), hauteur max 92 dvh.
 * - Échap, clic extérieur (désactivable), focus piégé et restauré par le
 *   `<dialog>` natif, animation d'entrée/sortie réduite avec « réduire les
 *   animations ».
 *
 * Les attributs non déclarés (`class`, `aria-*`) sont transmis au `<dialog>`.
 *
 * Le contenu (slots) n'existe que modale ouverte : sinon chaque modale fermée
 * gardait ses listes à jour en arrière-plan (tout le Shlagédex, en plusieurs
 * exemplaires) et le jeu ramait au fil des écrans visités.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  modelValue: boolean
  /** Titre affiché dans l'en-tête standard (et utilisé pour `aria-labelledby`). */
  title?: string
  /** Largeur sur PC. */
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  /** Occupe toute la hauteur disponible (modales à navigation latérale). */
  fill?: boolean
  closeOnOutsideClick?: boolean
  /**
   * Pour les fenêtres qui s'ouvrent toutes seules : ignore les appuis un court
   * instant (voir `useTapGuard`), le temps qu'on les voie.
   */
  guardTaps?: boolean
  /** Relance la protection quand la question change sans fermer la fenêtre. */
  guardKey?: string | number
  /** @deprecated Sans effet : la croix d'en-tête est le seul bouton de fermeture. */
  footerClose?: boolean
  goldenBorder?: boolean
  contentPadding?: 'default' | 'none'
  /** Masque la croix standard (le contenu fournit sa propre fermeture). */
  noCloseButton?: boolean
}>(), {
  title: undefined,
  size: 'md',
  fill: false,
  closeOnOutsideClick: true,
  guardTaps: false,
  guardKey: undefined,
  footerClose: false,
  goldenBorder: false,
  contentPadding: 'default',
  noCloseButton: false,
})
const emit = defineEmits(['update:modelValue', 'close'])
const attrs = useAttrs()
const slots = useSlots()
const { t } = useI18n()
const uid = useId()
const dialogRef = ref<HTMLDialogElement | null>(null)

const hasHeader = computed(() => !!(props.title || slots.title))
const labelledBy = computed(() => hasHeader.value
  ? `${uid}-title`
  : undefined)

/** Le contenu reste monté jusqu'à la fin de l'animation de sortie. */
const rendered = ref(props.modelValue)

const guard = useTapGuard()
function armGuard() {
  if (props.guardTaps && props.modelValue)
    guard.arm()
}
watch(() => [props.modelValue, props.guardKey], armGuard, { immediate: true })

/**
 * `autofocus` donne le focus au dialogue lui-même à l'ouverture. Posé ici et non
 * dans le template : présent dès l'insertion, le navigateur le refuse et le
 * signale dans la console quand un élément a déjà le focus.
 */
function showDialog(dialog: HTMLDialogElement) {
  dialog.setAttribute('autofocus', '')
  dialog.showModal()
}

/** Affiche la modale au premier rendu quand `modelValue` démarre à `true`. */
onMounted(() => {
  const dialog = dialogRef.value
  if (props.modelValue && dialog && typeof dialog.showModal === 'function')
    showDialog(dialog)
})

onUnmounted(() => {
  const dialog = dialogRef.value
  if (dialog?.open)
    dialog.close()
})

const backdrop = useBackdropClick(() => {
  if (props.closeOnOutsideClick)
    close()
})

let cancelClosing: (() => void) | null = null

watch(() => props.modelValue, (v) => {
  if (v)
    rendered.value = true
  const dialog = dialogRef.value
  if (!dialog)
    return
  if (v) {
    resetDrag()
    // Rouverte pendant l'animation de sortie : on annule la fermeture, sinon
    // l'événement `close` natif arriverait juste après et fermerait (ou
    // refuserait, pour une modale de choix) le nouveau contenu.
    cancelClosing?.()
    if (!dialog.open && typeof dialog.showModal === 'function')
      showDialog(dialog)
  }
  else if (dialog.open) {
    close()
  }
  else {
    rendered.value = false
  }
})

/** Fermeture native : la modale est invisible, on peut démonter son contenu. */
function onClose() {
  if (!dialogRef.value?.open)
    rendered.value = false
  resetDrag()
  emit('update:modelValue', false)
  emit('close')
}

function close() {
  const dialog = dialogRef.value
  if (!dialog || dialog.classList.contains('closing'))
    return
  dialog.classList.add('closing')
  // Filet de sécurité : si aucune animation de sortie ne tourne (animations
  // réduites, onglet en arrière-plan), animationend n'arrive jamais et la
  // modale resterait bloquée ouverte.
  let done = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const finish = () => {
    if (done)
      return
    done = true
    clearTimeout(timer)
    dialog.removeEventListener('animationend', finish)
    dialog.classList.remove('closing')
    cancelClosing = null
    if (dialog.open)
      dialog.close()
  }
  cancelClosing = () => {
    done = true
    clearTimeout(timer)
    dialog.removeEventListener('animationend', finish)
    dialog.classList.remove('closing')
    cancelClosing = null
  }
  timer = setTimeout(finish, 350)
  dialog.addEventListener('animationend', finish, { once: true })
}

/** Échap : passe par l'animation de sortie plutôt que de couper net. */
function onCancel(e: Event) {
  e.preventDefault()
  if (!guard.isLocked())
    close()
}

// Glisser vers le bas sur la poignée / l'en-tête (mobile, tactile uniquement).
const dragY = ref(0)
const dragging = ref(false)
let startY = 0

function isSheet() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches
}
function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse' || !isSheet())
    return
  dragging.value = true
  startY = event.clientY
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (dragging.value)
    dragY.value = Math.max(0, event.clientY - startY)
}
function onPointerEnd() {
  if (!dragging.value)
    return
  dragging.value = false
  const shouldClose = dragY.value > 90
  if (shouldClose) {
    dragY.value = 0
    close()
  }
  else {
    dragY.value = 0
  }
}
function resetDrag() {
  dragY.value = 0
  dragging.value = false
}
</script>

<template>
  <teleport to="body">
    <dialog
      ref="dialogRef"
      v-bind="attrs"
      class="modal flex flex-col overflow-hidden"
      :class="props.fill ? 'modal--fill' : ''"
      :data-size="props.size"
      :aria-labelledby="(attrs['aria-labelledby'] as string | undefined) ?? labelledBy"
      :tabindex="-1"
      @pointerdown.capture="guard.pointerdown"
      @pointerup.capture="guard.pointerup"
      @click.capture="guard.click"
      @keydown.capture="guard.keydown"
      @pointerdown="backdrop.pointerdown"
      @pointerup="backdrop.pointerup"
      @click="backdrop.click"
      @cancel="onCancel"
      @close="onClose"
    >
      <div
        v-if="rendered"
        class="modal-content relative min-h-0 flex flex-1 flex-col overflow-hidden"
        :class="[
          props.goldenBorder ? 'border-2 border-yellow-500 dark:border-yellow-400' : '',
          dragging ? '' : 'transition-transform duration-200',
        ]"
        :style="{ transform: dragY ? `translateY(${dragY}px)` : undefined }"
      >
        <!-- Zone de glisser : poignée + en-tête -->
        <div
          class="modal-grip shrink-0 touch-none select-none"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerEnd"
          @pointercancel="onPointerEnd"
        >
          <div class="flex justify-center pt-2 sm:hidden" aria-hidden="true">
            <span class="h-1 w-10 rounded-full bg-gray-300 dark:bg-white/20" />
          </div>
          <header v-if="hasHeader" class="modal-header flex items-center justify-between gap-2 pb-1 pl-4 pr-2 pt-1 sm:pt-2">
            <h2 :id="`${uid}-title`" class="min-w-0 flex items-center gap-2 text-lg font-bold leading-tight">
              <slot name="title">
                {{ props.title }}
              </slot>
            </h2>
            <UiButton
              v-if="!props.noCloseButton"
              variant="ghost"
              tone="neutral"
              native-type="button"
              :aria-label="t('components.ui.Modal.close')"
              class="modal-close shrink-0"
              @pointerdown.stop
              @click.stop="close()"
            >
              <span class="i-carbon-close text-xl" aria-hidden="true" />
            </UiButton>
          </header>
        </div>
        <UiButton
          v-if="!hasHeader && !props.noCloseButton"
          variant="ghost"
          tone="neutral"
          native-type="button"
          :aria-label="t('components.ui.Modal.close')"
          class="modal-close modal-close--float"
          @click.stop="close()"
        >
          <span class="i-carbon-close text-xl" aria-hidden="true" />
        </UiButton>

        <div
          class="modal-body tiny-scrollbar min-h-0 flex flex-1 flex-col overflow-y-auto"
          :class="[
            props.contentPadding === 'none' ? 'p-0' : 'px-4 pb-4',
            !hasHeader && props.contentPadding !== 'none' && !props.noCloseButton ? 'pt-12' : '',
            !hasHeader && props.contentPadding !== 'none' && props.noCloseButton ? 'pt-4' : '',
            hasHeader && props.contentPadding !== 'none' ? 'pt-2' : '',
          ]"
        >
          <slot />
        </div>

        <footer v-if="slots.footer" class="modal-footer shrink-0 px-4 pt-2">
          <slot name="footer" />
        </footer>
      </div>
    </dialog>
  </teleport>
</template>

<style scoped>
.modal {
  border: none;
  padding: 0;
  background: transparent;
  color: inherit;
  outline: none;
  overscroll-behavior: contain;
  /* Mobile : feuille ancrée en bas */
  width: 100%;
  max-width: none;
  margin: auto 0 0 0;
  max-height: 92dvh;
  animation: modal-sheet-in 0.25s ease forwards;
}
.modal:not([open]) {
  display: none;
}
.modal.closing {
  animation: modal-sheet-out 0.2s ease forwards;
}
.modal--fill {
  height: 92dvh;
}
.modal::backdrop {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(2px);
}
.modal-content {
  @apply bg-white dark:bg-gray-900 shadow-none;
  border-radius: 1.5rem 1.5rem 0 0;
  max-height: inherit;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.modal-footer {
  padding-bottom: max(1rem, env(safe-area-inset-bottom, 0px));
}
.modal-close {
  --btn-r: 0.75rem;
  width: 2.75rem;
  padding: 0;
}
.modal-close--float {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  z-index: 5;
}
@media (min-width: 640px) {
  .modal {
    margin: auto;
    max-height: 90dvh;
    animation: modal-pop-in 0.2s ease forwards;
  }
  .modal.closing {
    animation: modal-pop-out 0.15s ease forwards;
  }
  .modal[data-size='sm'] {
    max-width: 24rem;
  }
  .modal[data-size='md'] {
    max-width: 36rem;
  }
  .modal[data-size='lg'] {
    max-width: 48rem;
  }
  .modal[data-size='xl'] {
    max-width: 64rem;
  }
  .modal[data-size='2xl'] {
    max-width: 74rem;
  }
  .modal--fill {
    height: min(40rem, 90dvh);
  }
  .modal-content {
    border-radius: 1.25rem;
    @apply shadow-lg;
    padding-bottom: 0;
  }
  .modal-footer {
    padding-bottom: 1rem;
  }
}
@keyframes modal-sheet-in {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}
@keyframes modal-sheet-out {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(100%);
  }
}
@keyframes modal-pop-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes modal-pop-out {
  from {
    opacity: 1;
    transform: none;
  }
  to {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
}
</style>

<style>
/* Page derrière une modale ouverte : pas de défilement. */
html:has(dialog.modal[open]) {
  overflow: hidden;
}
.modal-body {
  overscroll-behavior: contain;
}
</style>
