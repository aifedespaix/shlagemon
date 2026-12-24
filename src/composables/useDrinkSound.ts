/**
 * Le bruit d'un verre : la gorgée de la potion classique, jamais deux fois
 * pareille, puis le corps qui répond (un rot au début, le hoquet quand ça monte).
 */
export function useDrinkSound() {
  const audio = useAudioStore()
  const bar = useBarStore()
  let glasses = 0
  const { start, stop } = useTimeoutFn(afterSip, 480, { immediate: false })

  function afterSip() {
    if (bar.drunkLevel >= 2 && Math.random() < 0.6)
      audio.playSynthSfx('drinkHiccup')
    else if (bar.drunkLevel >= 2 || glasses % 2 === 0)
      audio.playSynthSfx('drinkBurp')
  }

  /** À appeler quand un verre vient d'être payé. */
  return function drinkSound() {
    glasses += 1
    // Un verre sur trois se descend lentement, à grosses gorgées.
    audio.playSfx(glasses % 3 === 0
      ? 'items-passive-potion'
      : 'items-active-potion', { rate: 0.85 + Math.random() * 0.3 })
    stop()
    start()
  }
}
