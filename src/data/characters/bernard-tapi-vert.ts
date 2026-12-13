import type { Character } from '~/type/character'

/**
 * Bernard Tapi-Vert, patron-flambeur du Casino de Paume (personnage inventé).
 * Quatre poses dans `public/characters/bernard-tapi-vert/` : défaut, `-wink`,
 * `-win` et `-lose` (voir `BERNARD_POSES`).
 */
export const BERNARD_POSES = {
  welcome: undefined,
  wink: 'bernard-tapi-vert-wink',
  win: 'bernard-tapi-vert-win',
  lose: 'bernard-tapi-vert-lose',
} as const
export type BernardPose = keyof typeof BERNARD_POSES

export const bernardTapiVert: Character = {
  id: 'bernard-tapi-vert',
  name: 'Bernard Tapi-Vert',
  gender: 'male',
}
