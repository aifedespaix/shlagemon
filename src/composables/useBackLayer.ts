import type { MaybeRefOrGetter } from 'vue'

/**
 * Makes a screen answer « back » (mobile gesture, browser button, `Escape`) by itself.
 *
 * While the layer is active, « back » calls `onBack` instead of the default
 * behaviour. It is the shortcut of the screen's own « Quit » button: call the
 * same function, or open the same confirmation. Layers stack: the most recently
 * activated one answers first. Without any layer, an activity (shop, mini-game…)
 * is simply left towards the scene, so a new menu works without any code.
 *
 * @param onBack - What « back » does for this screen.
 * @param active - Whether the layer answers (default: as long as the component lives).
 * @param options - `overMap`: the layer sits over the map and is closed before it.
 */
export function useBackLayer(onBack: () => void, active: MaybeRefOrGetter<boolean> = true, options: { overMap?: boolean } = {}): void {
  const back = useBackNavigationStore()
  const id = Symbol('back-layer')
  watch(() => toValue(active), (on) => {
    if (on)
      back.register({ id, onBack, overMap: options.overMap })
    else
      back.unregister(id)
  }, { immediate: true })
  onScopeDispose(() => back.unregister(id))
}
