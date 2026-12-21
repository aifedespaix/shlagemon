import { defineStore } from 'pinia'
import { isMotionSupported } from '~/composables/useMotionGestures'

/** Captures réussies avant de proposer les gestes. */
export const MOTION_INVITE_CAPTURES = 10
/** Victoires avant de proposer les gestes. */
export const MOTION_INVITE_KILLS = 20
/** Victoires ou captures faites avec un geste avant de demander si on les garde. */
export const MOTION_REVIEW_USES = 3

export type MotionPrompt = 'invite' | 'review' | 'permission'

/**
 * Parcours de découverte des gestes au mouvement : une invitation après quelques
 * captures ou victoires (mobile seulement), puis une question « tu gardes ? »
 * après quelques victoires ou captures faites avec les gestes. Redemande aussi
 * l'accès aux capteurs s'il est perdu en cours de route.
 */
export const useMotionOnboardingStore = defineStore('motionOnboarding', () => {
  const accessibility = useAccessibilityStore()
  const captures = ref(0)
  const kills = ref(0)
  /** Réponse à l'invitation : jamais posée, refusée pour de bon, ou acceptée. */
  const invite = ref<'none' | 'declined' | 'accepted'>('none')
  /** Victoires/captures obtenues avec un geste depuis l'activation. */
  const gestureUses = ref(0)
  const reviewed = ref(false)
  /** Fenêtre à montrer (non persistée). */
  const pending = ref<MotionPrompt | null>(null)

  /** Écran tactile avec capteurs : seul cas où l'invitation a un sens. */
  function canInvite(): boolean {
    return typeof window !== 'undefined'
      && isMotionSupported()
      && window.matchMedia?.('(pointer: coarse)').matches === true
  }

  function check() {
    if (pending.value)
      return
    if (accessibility.motionControls) {
      if (!reviewed.value && gestureUses.value >= MOTION_REVIEW_USES)
        pending.value = 'review'
      return
    }
    if (invite.value === 'none' && (captures.value >= MOTION_INVITE_CAPTURES || kills.value >= MOTION_INVITE_KILLS) && canInvite())
      pending.value = 'invite'
  }

  function registerKill(viaGesture: boolean) {
    kills.value++
    if (viaGesture && accessibility.motionControls)
      gestureUses.value++
    check()
  }

  function registerCapture(viaGesture: boolean) {
    captures.value++
    if (viaGesture && accessibility.motionControls)
      gestureUses.value++
    check()
  }

  /** « Pas maintenant » : on recommence à compter avant de reproposer. */
  function postponeInvite() {
    captures.value = 0
    kills.value = 0
    pending.value = null
  }

  function declineInvite() {
    invite.value = 'declined'
    pending.value = null
  }

  function acceptInvite() {
    invite.value = 'accepted'
    gestureUses.value = 0
    reviewed.value = false
    pending.value = null
  }

  function finishReview() {
    reviewed.value = true
    pending.value = null
  }

  function askPermissionAgain() {
    if (!pending.value)
      pending.value = 'permission'
  }

  return {
    captures,
    kills,
    invite,
    gestureUses,
    reviewed,
    pending,
    registerKill,
    registerCapture,
    postponeInvite,
    declineInvite,
    acceptInvite,
    finishReview,
    askPermissionAgain,
  }
}, {
  persist: {
    pick: [
      'captures',
      'kills',
      'invite',
      'gestureUses',
      'reviewed',
    ],
  },
})
