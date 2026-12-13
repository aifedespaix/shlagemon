import { isMotionReduced } from '~/utils/motion'

/**
 * Anime un élément et rend la main à la fin. Animations réduites ou API absente :
 * l'état final est posé tout de suite et la promesse se résout aussitôt.
 */
export function animateTo(
  el: HTMLElement | SVGElement | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Promise<void> {
  const target = el as HTMLElement | null | undefined
  if (!target || typeof target.animate !== 'function' || isMotionReduced())
    return Promise.resolve()
  return new Promise((resolve) => {
    const anim = target.animate(keyframes, { ...options, fill: 'forwards' })
    anim.onfinish = () => {
      anim.commitStyles?.()
      anim.cancel()
      resolve()
    }
    anim.oncancel = () => resolve()
  })
}

export function wait(ms: number): Promise<void> {
  return isMotionReduced()
    ? Promise.resolve()
    : new Promise(resolve => setTimeout(resolve, ms))
}
