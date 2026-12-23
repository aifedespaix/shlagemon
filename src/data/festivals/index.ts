import type { Festival, FestivalId } from '~/type/festival'
import { beaujolais } from './beaujolais'
import { ete } from './ete'
import { feteDeLaMusique } from './fete-de-la-musique'
import { halloween } from './halloween'
import { noel } from './noel'
import { nouvelAn } from './nouvel-an'
import { nouvelAnChinois } from './nouvel-an-chinois'
import { paques } from './paques'
import { premierAvril } from './premier-avril'
import { quatorzeJuillet } from './quatorze-juillet'
import { rentree } from './rentree'
import { saintPatrick } from './saint-patrick'
import { saintValentin } from './saint-valentin'

/** Une fête par fichier : chaque fête se code chez elle. Voir `docs/fetes.md`. */
export const festivals: readonly Festival[] = [
  noel,
  nouvelAn,
  nouvelAnChinois,
  saintValentin,
  saintPatrick,
  paques,
  premierAvril,
  feteDeLaMusique,
  ete,
  quatorzeJuillet,
  rentree,
  halloween,
  beaujolais,
]

export function festivalById(id: FestivalId | string): Festival | undefined {
  return festivals.find(f => f.id === id)
}
