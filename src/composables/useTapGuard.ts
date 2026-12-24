/**
 * Protège une fenêtre qui surgit sans qu'on l'ait demandée : pendant qu'on
 * martèle un Shlagémon, un appui déjà parti la fermerait ou répondrait à sa
 * question avant qu'on l'ait vue.
 *
 * Après `arm()`, appuis, clics et validations clavier sont avalés au moins
 * `TAP_GUARD_MS`, et tant que le joueur n'a pas marqué une pause.
 *
 * Handlers à brancher en phase de capture sur le conteneur de la fenêtre.
 */
export const TAP_GUARD_MS = 1000
export const TAP_GUARD_QUIET_MS = 350

export function useTapGuard() {
  let armedAt = Number.NEGATIVE_INFINITY
  let lastPress = Number.NEGATIVE_INFINITY
  let armed = false
  let swallowing = false

  function isLocked() {
    if (armed) {
      const now = Date.now()
      armed = now - armedAt < TAP_GUARD_MS || now - lastPress < TAP_GUARD_QUIET_MS
    }
    return armed
  }

  function swallow(event: Event) {
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  function press(event: Event) {
    swallowing = isLocked()
    if (swallowing) {
      lastPress = Date.now()
      swallow(event)
    }
  }

  return {
    arm() {
      armed = true
      swallowing = false
      armedAt = Date.now()
      lastPress = Number.NEGATIVE_INFINITY
    },
    isLocked,
    pointerdown: press,
    pointerup(event: Event) {
      if (swallowing)
        swallow(event)
    },
    click(event: Event) {
      // Un appui commencé sous protection reste ignoré, même relâché après.
      if (swallowing || isLocked())
        swallow(event)
      swallowing = false
    },
    keydown(event: KeyboardEvent) {
      if (event.key !== 'Enter' && event.key !== ' ')
        return
      press(event)
      swallowing = false
    },
  }
}
