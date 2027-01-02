/**
 * Les affiches sans portrait : la propagande des fachos en pictogrammes. On y
 * dessine leurs obsessions (pics, murs, caméras), jamais les gens qu'ils visent.
 * Dessins dans un carré de 200.
 */
const K = '#15131c'
const W = '#fbf9f4'
const R = '#dc2626'
const Y = '#facc15'
const G = '#9ca3af'

const spikes = Array.from({ length: 6 }, (_, i) => `M${34 + i * 24} 112l8-30 8 30z`).join('')
const bricks = Array.from({ length: 6 }, (_, r) => Array.from({
  length: r % 2
    ? 5
    : 4,
}, (_, i) =>
  `<rect x="${(r % 2
    ? 2
    : 20) + i * 40}" y="${60 + r * 22}" width="38" height="20" fill="#b45309"/>`).join('')).join('')
function barbs(y: number) {
  return `<path d="M4 ${y}H196" stroke-width="5"/>${Array.from({ length: 5 }, (_, i) =>
    `<path d="M${24 + i * 38} ${y - 10}l12 20M${36 + i * 38} ${y - 10}l-12 20" stroke-width="4"/>`).join('')}`
}
const flame = (x: number) => `<path d="M${x} 96c-30-6-26-34-8-48 0 14 8 16 12 14-8-20 2-36 18-46-6 28 26 34 16 62-6 14-20 20-38 18z" fill="#f97316"/>`

export const VF_POSTER_ART = {
  // le banc à pics
  bench: `<rect x="16" y="48" width="168" height="26" fill="#a16207"/><rect x="16" y="112" width="168" height="24" fill="#a16207"/><path d="${spikes}" fill="${G}"/><path d="M34 74v38M166 74v38M34 136v40M166 136v40" stroke-width="12"/><path d="M4 178H196"/>`,
  // le mur, et l'échelle posée dessus
  wall: `${bricks}<path d="M122 192L150 14M160 192L188 14M127 164h38M131 138h38M135 112h38M139 86h38M143 60h38M147 34h38" fill="none" stroke="${Y}" stroke-width="9"/>`,
  // l'arc-en-ciel sous un panneau d'interdiction
  rainbow: `${[
    '#ef4444',
    '#f97316',
    '#facc15',
    '#22c55e',
    '#38bdf8',
    '#a855f7',
  ].map((c, i) =>
    `<path d="M${30 + i * 11} 136a${70 - i * 11} ${70 - i * 11} 0 0 1 ${140 - i * 22} 0" fill="none" stroke="${c}" stroke-width="11"/>`).join('')
  }<circle cx="100" cy="100" r="90" fill="none" stroke="${R}" stroke-width="16"/><path d="M37 37L163 163" stroke="${R}" stroke-width="16"/>`,
  // la caméra qui vous regarde
  camera: `<path d="M20 20h22v70H20z" fill="${G}"/><path d="M42 46h28v22H42z" fill="${G}"/><path d="M66 24l118 34-20 66-118-34z" fill="${W}"/><circle cx="150" cy="94" r="25" fill="${K}"/><circle cx="150" cy="94" r="11" fill="${R}"/><path d="M150 134l-14 44M166 130l24 36M130 132l-34 32" stroke="${R}" stroke-dasharray="10 10"/>`,
  // la clôture barbelée
  barbed: `<path d="M22 20v172M178 20v172" stroke="#78350f" stroke-width="18"/>${barbs(48)}${barbs(102)}${barbs(156)}`,
  // la botte bien cirée
  boot: `<path d="M56 14h70v104c10 16 62 12 62 44v16H56z" fill="${K}"/><path d="M56 178h132v14H56z" fill="${G}"/><path d="M68 28v84" stroke="${W}" stroke-width="7"/><path d="M62 44h58M62 66h58" stroke="${Y}"/>`,
  // les livres au feu
  books: `${flame(62)}${flame(122)}<path d="M26 104h130v26H26z" fill="#1d4ed8"/><path d="M40 130h136v28H40z" fill="${R}"/><path d="M20 158h144v30H20z" fill="#15803d"/><path d="M40 117h60M58 144h60M36 173h70" stroke="${W}" stroke-width="6"/>`,
  // la casserole, et sa vaisselle
  pan: `<ellipse cx="80" cy="108" rx="66" ry="66" fill="${K}"/><ellipse cx="80" cy="108" rx="44" ry="44" fill="#4b5563"/><path d="M134 76l52-52" stroke-width="22"/><circle cx="72" cy="106" r="24" fill="${W}"/><circle cx="76" cy="102" r="11" fill="${Y}"/>`,
  // la soupe populaire barrée
  soup: `<path d="M44 92h112v66q0 28-28 28H72q-28 0-28-28z" fill="${G}"/><path d="M26 92h148M44 112H20M156 112h24" stroke-width="12"/><path d="M76 70c-14-18 14-24 0-44M112 70c-14-18 14-24 0-44" fill="none" stroke="${W}" stroke-width="8"/><circle cx="100" cy="108" r="84" fill="none" stroke="${R}" stroke-width="14"/><path d="M41 49L159 167" stroke="${R}" stroke-width="14"/>`,
  // le journal cadenassé
  press: `<path d="M22 24h156v160H22z" fill="${W}"/><path d="M38 46h124" stroke-width="16"/><path d="M38 76h124M38 96h124M38 116h50M38 136h50M38 156h50" stroke="${G}" stroke-width="8"/><path d="M114 128v-14a22 22 0 0 1 44 0v14" fill="none" stroke-width="12"/><path d="M104 126h64v50h-64z" fill="${Y}"/><circle cx="136" cy="148" r="8" fill="${K}"/><path d="M136 150v14"/>`,
  // leurs incohérences : la pizza, oui (le kebab, non)
  pizza: `<path d="M14 40q86-44 172 0l-86 152z" fill="#fbbf24"/><path d="M14 40q86-44 172 0l-12 20q-74-36-148 0z" fill="#b45309"/><circle cx="70" cy="74" r="17" fill="${R}"/><circle cx="128" cy="80" r="17" fill="${R}"/><circle cx="96" cy="128" r="15" fill="${R}"/><path d="M62 112l10 6M134 110l-10 8M98 90v10" stroke="#15803d" stroke-width="10"/>`,
  // le yacht du milliardaire, à défendre
  yacht: `<path d="M8 126h184l-30 44H40z" fill="${W}"/><path d="M52 126V92h94l18 34M72 92V64h50l14 28" fill="${W}"/><path d="M66 108h16M94 108h16M122 108h16M86 78h28" stroke="#0ea5e9" stroke-width="10"/><path d="M4 184q16-14 32 0t32 0 32 0 32 0 32 0 32 0" fill="none" stroke="#0369a1"/><path d="M100 10v42M100 10c-22 2-20 20 0 20s22 20-2 20" fill="none" stroke="#15803d" stroke-width="9"/>`,
  // « de chez nous », dit l'étiquette
  label: `<path d="M30 14v180" stroke-width="12"/><path d="M36 22h50v88H36z" fill="#1d4ed8"/><path d="M86 22h50v88H86z" fill="${W}"/><path d="M136 22h50v88h-50z" fill="${R}"/><path d="M150 110l8 26" fill="none"/><path d="M122 134h70v48h-70z" fill="#fde68a"/><circle cx="134" cy="146" r="5" fill="${W}"/><path d="M132 162h50M132 172h34" stroke-width="6"/>`,
  // les vacances, loin de chez nous
  plane: `<circle cx="56" cy="52" r="30" fill="${Y}"/><path d="M26 116l34-6 34 20 22-8-40-52 18-6 60 42 28-8q18-2 16 12-2 10-22 18l-112 34z" fill="${W}"/><path d="M4 180q24-16 48 0t48 0 48 0 48 0" fill="none" stroke="#0369a1"/>`,
  // le petit noir, qui vient d'ailleurs
  coffee: `<path d="M36 84h104v46q0 46-52 46t-52-46z" fill="${W}"/><path d="M140 96h14q24 0 24 22t-34 24" fill="none" stroke-width="12"/><path d="M50 98h76" stroke="#78350f" stroke-width="14"/><path d="M20 190h136" stroke-width="10"/><path d="M68 64c-14-18 14-24 0-44M104 64c-14-18 14-24 0-44" fill="none" stroke="#78350f" stroke-width="8"/>`,
  // les chiffres arabes, bannis
  digits: `<path d="M44 12h112v176H44z" fill="#374151"/><path d="M58 26h84v36H58z" fill="#a7f3d0"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${58 + (i % 3) * 31} ${76 + Math.floor(i / 3) * 33}h22v22h-22z" fill="${W}"/>`).join('')}<path d="M26 40l148 130M174 40L26 170" stroke="${R}" stroke-width="16"/>`,
} as const

export type VfPosterArt = keyof typeof VF_POSTER_ART

/** Le dessin en image, prêt à être peint sur le mur. */
export function vfPosterArtUrl(art: VfPosterArt): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="800" height="800" stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${VF_POSTER_ART[art]}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
