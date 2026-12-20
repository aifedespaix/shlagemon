# Nouveautés de l'accueil

`pnpm news` (lancé aussi par `pnpm build`) lit `git log` et écrit `src/data/news.generated.json`,
affiché par `components/home/NewsModal.vue` via `data/newsFeed.ts`.

Écrire un commit visible par les joueurs :

- `feat(zone): conseil de types à privilégier dans la fiche de zone` → apparaît tel quel (sans jargon).
- Virgules hors parenthèses : le 1er morceau devient le titre, le reste le texte.
- Trailers optionnels dans le corps du commit : `News: Titre propre`, `News-text: une phrase`,
  `News-en:` / `News-text-en:` (sinon repli sur le français), `News: skip` pour masquer.
- `fix:` s'affiche avec une pastille « Correctif ». `chore/test/docs/refactor/perf/style` et les commits
  sans préfixe sont ignorés. Un sujet avec du jargon (`store`, `css`, camelCase, backticks…) est ignoré
  sauf si un trailer `News:` donne un texte propre.
- Clone peu profond : le script fusionne avec le JSON déjà commité (clé = hash), il ne perd rien.
