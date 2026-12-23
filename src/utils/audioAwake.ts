import { Howler } from 'howler'

let holds = 0

/**
 * Empêche Howler d'endormir le contexte audio du jeu. Après 30 s sans fichier
 * en lecture, il le suspend : une musique synthétisée sur ce même contexte
 * s'arrête alors en plein milieu, sans erreur. À appeler avant de couper la
 * musique du jeu ; rend la fonction qui relâche.
 */
export function keepAudioAwake(): () => void {
  holds++
  Howler.autoSuspend = false
  let released = false
  return () => {
    if (released)
      return
    released = true
    holds--
    if (holds === 0)
      Howler.autoSuspend = true
  }
}
