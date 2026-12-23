import type { Locale } from '~/constants/locales'
import type { PcVirusId } from '~/data/pc/viruses'
import type { BarContext } from '~/type/bar'

const KEY_ROOT = 'data.pc.documents'

/** Id of the folder where the found files lie, inside Documents. */
export const PC_FOUND_FOLDER = 'doc:found'

/** A character pasted on a "photo": height and horizontal place, in percent. */
export interface PcPhotoFigure {
  readonly character: string
  readonly x: number
  readonly size: number
  readonly tilt?: number
}

/** A photo made of the game's own portraits: no picture to draw. */
export interface PcPhoto {
  /** CSS background of the scene. */
  readonly sky: string
  readonly ground: string
  readonly figures: readonly PcPhotoFigure[]
  /** Date stamped in the corner, as old cameras did. */
  readonly date: string
}

/**
 * A file left on the computer by someone else: it appears as the player
 * progresses, cannot be changed, and sometimes tells a secret between two
 * lines. To add one, add an entry here and its texts in `documents.i18n.yml`
 * (`text` for a text or a program, `caption` for a photo).
 */
export interface PcDocument {
  readonly id: string
  readonly kind: 'text' | 'photo' | 'program'
  /** Folder it lies in. */
  readonly folder: typeof PC_FOUND_FOLDER | 'images'
  readonly name: Readonly<Record<Locale, string>>
  readonly isUnlocked: (ctx: BarContext) => boolean
  readonly photo?: PcPhoto
  /** Virus caught by running the program. */
  readonly virus?: PcVirusId
}

type Spec = Omit<PcDocument, 'id' | 'name'> & { name: string | readonly [fr: string, en: string] }

function doc(id: string, spec: Spec): PcDocument {
  const [fr, en] = typeof spec.name === 'string'
    ? [spec.name, spec.name]
    : spec.name
  return {
    ...spec,
    id: `doc:${id}`,
    name: { fr, en },
  }
}

function text(id: string, name: Spec['name'], isUnlocked: Spec['isUnlocked']) {
  return doc(id, {
    kind: 'text',
    folder: PC_FOUND_FOLDER,
    name,
    isUnlocked,
  })
}

function photo(id: string, name: Spec['name'], isUnlocked: Spec['isUnlocked'], scene: PcPhoto) {
  return doc(id, {
    kind: 'photo',
    folder: 'images',
    name,
    isUnlocked,
    photo: scene,
  })
}

function program(id: string, name: Spec['name'], virus: PcVirusId, isUnlocked: Spec['isUnlocked']) {
  return doc(id, {
    kind: 'program',
    folder: PC_FOUND_FOLDER,
    name,
    isUnlocked,
    virus,
  })
}

export const pcDocuments: readonly PcDocument[] = [
  text('rules', ['A_LIRE_avant_de_toucher.txt', 'READ_before_touching.txt'], () => true),
  text('technician', ['notes_du_reparateur.txt', 'repair_guy_notes.txt'], () => true),
  program('crack', 'GTA7_crack_OFFICIEL.exe', 'pubware', () => true),
  text('ring', ['lettre_a_Gege_pas_envoyee.txt', 'letter_to_Gege_unsent.txt'], ctx => ctx.highestLevel >= 8),
  text('ledger', ['compta_VRAIE_ne_pas_imprimer.txt', 'REAL_books_do_not_print.txt'], ctx => ctx.isKingDefeated('plaine-kekette')),
  program('toolbar', 'Barre_de_recherche_GRATUITE_setup.exe', 'toolbar', ctx => ctx.highestLevel >= 15),
  text('speech', ['discours_v48_corrige.txt', 'speech_v48_edited.txt'], ctx => ctx.isKingDefeated('ravin-fesse-molle')),
  text('family', ['reglement_interieur_famille.txt', 'family_house_rules.txt'], ctx => ctx.isKingDefeated('forteresse-petmoalfiak')),
  text('diary', ['journal_Merdant_p12.txt', 'Merdant_diary_p12.txt'], ctx => ctx.highestLevel >= 30),
  text('sample', ['rapport_echantillon_07.txt', 'sample_report_07.txt'], ctx => ctx.highestLevel >= 90),
  photo('holiday', 'IMG_0047_moscou.jpg', ctx => ctx.highestLevel >= 20, {
    sky: 'linear-gradient(#9fb8d8, #dfe6ef)',
    ground: '#eef2f6',
    date: '\'14 02 14',
    figures: [
      { character: 'vladimir-putain', x: 30, size: 82 },
      {
        character: 'marine-lahaine',
        x: 68,
        size: 68,
        tilt: -3,
      },
    ],
  }),
  photo('studio', ['selfie_plateau.jpg', 'studio_selfie.jpg'], ctx => ctx.isKingDefeated('plaine-kekette'), {
    sky: 'linear-gradient(#111c4e, #3b56c4)',
    ground: '#0b1130',
    date: '\'25 11 03',
    figures: [
      {
        character: 'pascal-proute',
        x: 36,
        size: 86,
        tilt: -5,
      },
      { character: 'eric-zemmerde', x: 70, size: 64 },
    ],
  }),
  photo('pardon', ['grace_signee.jpg', 'signed_pardon.jpg'], ctx => ctx.isKingDefeated('trou-du-bide'), {
    sky: 'linear-gradient(#7a1f1f, #d98c3a)',
    ground: '#4a2a12',
    date: '\'20 01 21',
    figures: [
      { character: 'donald-trompe', x: 33, size: 84 },
      {
        character: 'androu-tarte',
        x: 70,
        size: 66,
        tilt: 4,
      },
    ],
  }),
  text('decoy-manual', ['mode_emploi_appeau.txt', 'call_manual.txt'], ctx => (ctx.appeauTier ?? 0) >= 3),
  photo('couch', ['canape_2009.jpg', 'couch_2009.jpg'], ctx => ctx.highestLevel >= 50, {
    sky: 'linear-gradient(#d9b98a, #f0dfc0)',
    ground: '#8a5a33',
    date: '\'09 07 12',
    figures: [
      { character: 'caillou', x: 34, size: 70 },
      { character: 'prof-merdant', x: 68, size: 74 },
    ],
  }),
]

export function pcDocument(id: string): PcDocument | undefined {
  return pcDocuments.find(d => d.id === id)
}

/** i18n key of the text (or of the caption) of a found file. */
export function pcDocumentKey(entry: PcDocument, field: 'text' | 'caption'): string {
  return `${KEY_ROOT}.${entry.id.slice(4)}.${field}`
}
