import { isMotionReduced } from '~/utils/motion'

/** Pourquoi la carte de combat s'en va : K.O., parti dans la ball, ou pas encore sorti de la sienne. */
export type CardExit = 'ko' | 'captured' | 'away'

/** Sens du mouvement : 1 pour l'adversaire (vient de la droite), -1 pour le joueur. */
export type CardDirection = 1 | -1

/** Le temps de voir la jauge se vider avant la chute. */
const KO_DELAY_MS = 140
const KO_MS = 320
const CAPTURE_MS = 340
const ENTER_MS = 250

const canAnimate = (el: HTMLElement) => typeof el.animate === 'function' && !isMotionReduced()

/**
 * Joue la sortie d'une carte. Ne fait que l'animation : l'état caché final vient du CSS
 * de la carte, donc rien ne reste à annuler et le mouvement réduit fonctionne tout seul.
 *
 * @param el - La carte.
 * @param exit - K.O. (elle se grise, penche et tombe) ou capture (aspirée vers la ball).
 * @param direction - Côté de la carte.
 * @param target - Zone où se trouve la ball, pour l'aspiration.
 */
export function playCardExit(el: HTMLElement, exit: CardExit, direction: CardDirection, target?: HTMLElement | null): void {
  if (!canAnimate(el))
    return
  el.getAnimations().forEach(a => a.cancel())
  // Pas encore arrivé : la carte est simplement cachée.
  if (exit === 'away')
    return
  if (exit === 'ko') {
    el.animate([
      { opacity: 1, filter: 'grayscale(0)', transform: 'none' },
      {
        opacity: 1,
        filter: 'grayscale(1)',
        transform: `translateY(-3px) rotate(${-direction}deg)`,
        offset: 0.3,
      },
      { opacity: 0, filter: 'grayscale(1)', transform: `translateY(34px) rotate(${direction * 10}deg) scale(0.92)` },
    ], {
      duration: KO_MS,
      delay: KO_DELAY_MS,
      easing: 'cubic-bezier(0.45, 0, 0.8, 0.6)',
      fill: 'backwards',
    })
    return
  }
  const card = el.getBoundingClientRect()
  const ball = target?.getBoundingClientRect()
  // Même point que la ball de capture : le centre de la zone ennemie, un peu sous le milieu.
  const dx = ball
    ? ball.left + ball.width / 2 - (card.left + card.width / 2)
    : 0
  const dy = ball
    ? ball.top + ball.height * 0.55 - (card.top + card.height / 2)
    : 0
  // Mêmes fonctions dans le même ordre à chaque étape : sinon le navigateur interpole des
  // matrices, et vers `scale(0)` l'image saute d'un coup au lieu de glisser.
  el.animate([
    { opacity: 1, transform: 'translate(0, 0) scale(1)', easing: 'ease-out' },
    {
      opacity: 1,
      transform: 'translate(0, 0) scale(1.08)',
      offset: 0.25,
      easing: 'cubic-bezier(0.45, 0, 0.75, 0.6)',
    },
    { opacity: 0.4, transform: `translate(${dx}px, ${dy}px) scale(0)` },
  ], { duration: CAPTURE_MS, fill: 'backwards' })
}

/**
 * Fait entrer une carte par le bord d'où vient son Shlagémon, puis remplit sa jauge de PV.
 *
 * @param el - La carte.
 * @param direction - Côté de la carte.
 * @param delay - Attente avant d'apparaître, le temps que le Shlagémon arrive.
 */
export function playCardEnter(el: HTMLElement, direction: CardDirection, delay: number): void {
  if (!canAnimate(el))
    return
  el.getAnimations().forEach(a => a.cancel())
  el.animate([
    { opacity: 0, transform: `translateX(${direction * 48}px)` },
    { opacity: 1, transform: `translateX(${direction * -4}px)`, offset: 0.7 },
    { opacity: 1, transform: 'none' },
  ], {
    duration: ENTER_MS,
    delay,
    easing: 'ease-out',
    fill: 'backwards',
  })
  for (const bar of el.querySelectorAll<HTMLElement>('.gauge-fill, .gauge-trail')) {
    bar.animate(
      [
        { transform: 'scaleX(0)', transformOrigin: 'left' },
        { transform: 'scaleX(1)', transformOrigin: 'left' },
      ],
      {
        duration: 260,
        delay: delay + ENTER_MS * 0.6,
        easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
        fill: 'backwards',
      },
    )
  }
}
