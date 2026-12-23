<script setup lang="ts">
import type { ButtonTone, ButtonType, ButtonVariant, ButtonVariantName } from '~/type/button'

/**
 * Bouton unique de l'app.
 *
 * Deux axes indépendants :
 * - `variant` = importance : `plain` (action principale, une par vue), `tonal`
 *   (secondaire), `outline` (alternative), `ghost` (tertiaire, retour, fermer) ;
 * - `tone` = sens : `brand` (avancer), `neutral` (retour, annuler), `danger`
 *   (perte irréversible), `boss` (défi, roi, arène), `ok` (récompense).
 *
 * L'ancienne prop `type` (`primary`, `valid`, `danger`, `default`, `ghost`,
 * `icon`, `menu`) reste acceptée et est traduite vers ces deux axes, pour migrer
 * les écrans par étapes.
 */
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'
export type ButtonNativeType = 'button' | 'submit' | 'reset'

const props = withDefaults(
  defineProps<{
    /** Ancien axe rôle + couleur, à remplacer par `variant` et `tone`. */
    type?: ButtonType
    variant?: ButtonVariant
    tone?: ButtonTone
    size?: ButtonSize
    disabled?: boolean
    /** Affiche un indicateur et ignore les clics, le libellé reste en place. */
    loading?: boolean
    ariaLabel?: string
    iconSize?: string // ex "text-xl" ; vide = proportionnel à la taille
    circle?: boolean
    /** Pleine largeur. */
    block?: boolean
    /**
     * Type natif de l’élément `<button>`. Par défaut
     * `'button'` pour les boutons icône, `'submit'` sinon.
     */
    nativeType?: ButtonNativeType
  }>(),
  {
    type: undefined,
    variant: undefined,
    tone: undefined,
    size: 'md',
    disabled: false,
    loading: false,
    ariaLabel: undefined,
    iconSize: '',
    circle: false,
    block: false,
    nativeType: undefined,
  },
)

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void
}>()

const isIcon = computed(() => props.type === 'icon')

/** Traduit les anciens `type` + `variant` vers (variant, tone). */
const resolved = computed<{ variant: ButtonVariantName, tone: ButtonTone }>(() => {
  const legacy = props.type
  const asked = props.variant
  const explicit = asked && asked !== 'solid'
    ? asked
    : undefined

  let variant: ButtonVariantName = 'plain'
  let tone: ButtonTone = 'brand'
  switch (legacy) {
    case 'primary':
    case 'valid':
      variant = 'plain'
      tone = 'brand'
      break
    case 'danger':
      variant = 'plain'
      tone = 'danger'
      break
    case 'ghost':
      variant = 'ghost'
      tone = 'neutral'
      break
    case 'icon':
      variant = 'tonal'
      tone = 'neutral'
      break
    case 'menu':
      variant = 'tonal'
      tone = 'neutral'
      break
    case 'default':
      variant = 'tonal'
      tone = 'brand'
      break
    default:
      // Aucun type : sans tone explicite, bouton secondaire de marque ;
      // avec un tone ou une variante, on les respecte.
      variant = props.tone || explicit
        ? 'plain'
        : 'tonal'
  }
  if (explicit)
    variant = explicit
  if (props.tone)
    tone = props.tone
  return { variant, tone }
})

const size = computed(() => (props.size === 'xs'
  ? 'sm'
  : props.size))

const iconClass = computed(() =>
  props.iconSize || { sm: 'text-xl', md: 'text-2xl', lg: 'text-3xl' }[size.value],
)

const busy = computed(() => props.loading)

function handleClick(e: MouseEvent) {
  if (!props.disabled && !props.loading)
    emit('click', e)
}
</script>

<template>
  <button
    :type="props.nativeType ?? (isIcon ? 'button' : 'submit')"
    :disabled="props.disabled"
    :aria-label="props.ariaLabel"
    :aria-busy="busy || undefined"
    :tabindex="props.disabled ? -1 : 0"
    class="ui-btn"
    :class="[
      props.circle ? 'ui-btn--circle' : '',
      isIcon ? 'ui-btn--icon' : '',
      props.type === 'menu' ? 'flex-1' : '',
      props.block ? 'ui-btn--block' : '',
    ]"
    :data-variant="resolved.variant"
    :data-tone="resolved.tone"
    :data-size="size"
    @click="handleClick"
  >
    <span v-if="props.loading" class="ui-btn__spin" aria-hidden="true" />
    <span
      v-if="isIcon"
      class="h-full w-full flex items-center justify-center"
      :class="iconClass"
      aria-hidden="true"
    >
      <slot />
    </span>
    <template v-else>
      <slot />
    </template>
  </button>
</template>

<style>
/* Jetons : un seul endroit pour toutes les couleurs de bouton. */
.ui-btn {
  --btn-c: rgb(var(--brand-solid));
  --btn-ink: rgb(var(--brand-ink));
  --btn-on: rgb(var(--brand-on));
  --btn-h: 2.75rem;
  --btn-px: 1rem;
  --btn-fs: 0.9375rem;
  --btn-r: 0.625rem;
  --btn-ring: rgb(var(--brand-500));
  --btn-surface: #fff;
  --btn-disabled-bg: #eef1f4;
  --btn-disabled-ink: #64748b;
  --btn-disabled-line: #dbe1e8;

  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: var(--btn-h);
  min-width: var(--btn-h);
  padding: 0 var(--btn-px);
  border: 1px solid transparent;
  border-radius: var(--btn-r);
  background: transparent;
  color: var(--btn-ink);
  font-size: var(--btn-fs);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: 0.005em;
  cursor: pointer;
  user-select: none;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease,
    transform 0.1s ease,
    box-shadow 0.14s ease;
}
.dark .ui-btn {
  --btn-ring: rgb(var(--brand-300));
  --btn-surface: #131c25;
  --btn-disabled-bg: #1a2530;
  --btn-disabled-ink: #8a9bad;
  --btn-disabled-line: #243242;
}

.ui-btn[data-size='sm'] {
  --btn-h: 2.25rem;
  --btn-px: 0.75rem;
  --btn-fs: 0.8125rem;
  --btn-r: 0.5rem;
}
.ui-btn[data-size='lg'] {
  --btn-h: 3.25rem;
  --btn-px: 1.375rem;
  --btn-fs: 1rem;
  --btn-r: 0.75rem;
}

/* Tons */
.ui-btn[data-tone='neutral'] {
  --btn-c: #475569;
  --btn-ink: #334155;
  --btn-on: #fff;
}
.ui-btn[data-tone='danger'] {
  --btn-c: #dc2626;
  --btn-ink: #b91c1c;
  --btn-on: #fff;
}
.ui-btn[data-tone='boss'] {
  --btn-c: #d97706;
  --btn-ink: #b45309;
  --btn-on: #fff;
}
.ui-btn[data-tone='ok'] {
  --btn-c: #16a34a;
  --btn-ink: #15803d;
  --btn-on: #fff;
}
.dark .ui-btn[data-tone='neutral'] {
  --btn-c: #94a3b8;
  --btn-ink: #cbd5e1;
  --btn-on: #0b1117;
}
.dark .ui-btn[data-tone='danger'] {
  --btn-c: #ef4444;
  --btn-ink: #fca5a5;
  --btn-on: #0b1117;
}
.dark .ui-btn[data-tone='boss'] {
  --btn-c: #f59e0b;
  --btn-ink: #fcd34d;
  --btn-on: #1c1204;
}
.dark .ui-btn[data-tone='ok'] {
  --btn-c: #22c55e;
  --btn-ink: #86efac;
  --btn-on: #04210d;
}

/* Variantes : --btn-hov / --btn-act sont les teintes de survol et d'appui */
.ui-btn[data-variant='plain'] {
  background: var(--btn-c);
  color: var(--btn-on);
  --btn-hov: color-mix(in srgb, var(--btn-c) 88%, black);
  --btn-act: color-mix(in srgb, var(--btn-c) 76%, black);
}
.ui-btn[data-variant='tonal'] {
  background: color-mix(in srgb, var(--btn-c) 14%, transparent);
  --btn-hov: color-mix(in srgb, var(--btn-c) 22%, transparent);
  --btn-act: color-mix(in srgb, var(--btn-c) 30%, transparent);
}
.ui-btn[data-variant='outline'] {
  border-color: color-mix(in srgb, var(--btn-c) 55%, transparent);
  --btn-hov: color-mix(in srgb, var(--btn-c) 10%, transparent);
  --btn-act: color-mix(in srgb, var(--btn-c) 18%, transparent);
}
.ui-btn[data-variant='ghost'] {
  --btn-hov: color-mix(in srgb, var(--btn-c) 12%, transparent);
  --btn-act: color-mix(in srgb, var(--btn-c) 20%, transparent);
}
.ui-btn[data-variant='ghost'][data-tone='neutral'] {
  color: inherit;
}

/* États */
@media (hover: hover) {
  .ui-btn:hover:not(:disabled):not([aria-busy='true']) {
    background: var(--btn-hov);
  }
}
.ui-btn:active:not(:disabled) {
  background: var(--btn-act);
  transform: scale(0.97);
}
.ui-btn:focus-visible {
  box-shadow:
    0 0 0 2px var(--btn-surface),
    0 0 0 4px var(--btn-ring);
}
.ui-btn:disabled {
  cursor: not-allowed;
}
.ui-btn[data-variant='plain']:disabled {
  background: var(--btn-disabled-bg);
  border-color: var(--btn-disabled-line);
  color: var(--btn-disabled-ink);
}
.ui-btn[data-variant='tonal']:disabled,
.ui-btn[data-variant='ghost']:disabled {
  background: transparent;
  color: var(--btn-disabled-ink);
  opacity: 0.75;
}
.ui-btn[data-variant='outline']:disabled {
  background: transparent;
  border-style: dashed;
  border-color: var(--btn-disabled-line);
  color: var(--btn-disabled-ink);
  opacity: 0.75;
}
.ui-btn[aria-busy='true'] {
  cursor: progress;
}

/* Formes */
.ui-btn--icon {
  padding: 0;
  width: var(--btn-h);
}
.ui-btn--circle {
  border-radius: 9999px;
  aspect-ratio: 1;
}
.ui-btn--block {
  display: flex;
  width: 100%;
}

/*
 * Boutons d'outils « endgame » (loot boxes, potions actives, Multi-EXP, Croa,
 * ceinture) : `data-state` dit s'il se passe quelque chose.
 * `todo` = plein (à faire), `on` = liseré épais (en service), `off` = gris fin.
 */
.ui-btn[data-state] {
  --state-c: rgb(var(--brand-solid));
  --state-on: rgb(var(--brand-on));
}
.ui-btn[data-variant='outline'][data-state='on'] {
  border: 2.5px solid var(--state-c);
  background: color-mix(in srgb, var(--state-c) 12%, var(--btn-surface));
  --btn-hov: color-mix(in srgb, var(--state-c) 20%, var(--btn-surface));
  --btn-act: color-mix(in srgb, var(--state-c) 30%, var(--btn-surface));
}
.ui-btn[data-variant='outline'][data-state='todo'] {
  border: 2.5px solid var(--state-c);
  background: var(--state-c);
  color: var(--state-on);
  --btn-hov: color-mix(in srgb, var(--state-c) 88%, black);
  --btn-act: color-mix(in srgb, var(--state-c) 76%, black);
}
/* L'icône garde sa couleur propre, sauf sur fond plein. */
.ui-btn[data-state='todo'] > [class*='i-'] {
  color: var(--state-on);
}
.ui-btn[data-state='todo'] > .ui-corner-badge--tr {
  box-shadow: 0 0 0 1.5px #fff;
}
.ui-btn[data-variant='outline'][data-state='off'] {
  border: 1px solid rgb(148 163 184 / 0.45);
  --btn-hov: rgb(148 163 184 / 0.14);
  --btn-act: rgb(148 163 184 / 0.24);
}
.ui-btn[data-state='off'] > [class*='i-'] {
  filter: saturate(0);
  opacity: 0.55;
}

/* Indicateur de chargement */
.ui-btn__spin {
  flex: none;
  width: 1.1em;
  height: 1.1em;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 9999px;
  animation: ui-btn-rot 0.7s linear infinite;
}
@keyframes ui-btn-rot {
  to {
    transform: rotate(360deg);
  }
}

/* « Réduire les animations » : plus de mouvement, seules les teintes changent */
html.reduce-motion .ui-btn {
  transition: none;
}
html.reduce-motion .ui-btn:active:not(:disabled) {
  transform: none;
}
html.reduce-motion .ui-btn__spin {
  animation: none;
  border-style: dotted;
}
</style>
