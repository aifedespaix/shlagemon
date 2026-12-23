# Shlagémon

Jeu de capture parodique, jouable surtout au doigt sur mobile et aussi sur grand écran, en clair et en sombre, en français et en anglais. Vue 3 (`<script setup lang="ts">`), TypeScript strict, Pinia, UnoCSS (dont attributify), VueUse, vite-ssg (PWA), déployé sur Cloudflare (`wrangler.jsonc`), appli Android via Capacitor (`docs/apk-android.md`). Pas de serveur : la partie est sauvegardée sur l'appareil.

Répondre en français. Le code s'écrit avec des commentaires dans la langue du fichier que l'on modifie.

## Commandes

```bash
CYPRESS_INSTALL_BINARY=0 pnpm install   # sans la variable, le binaire Cypress fait échouer l'installation
pnpm dev                                # http://localhost:3333
pnpm test:unit --run test/x.test.ts     # un fichier ; sans nom de fichier : toute la suite, ~3 min
pnpm i18n && npx eslint locales --fix   # après tout ajout ou changement de texte
npx eslint --fix <fichiers modifiés>
pnpm build                              # ~1 min 30, doit passer avant de pousser
```

## Avant de pousser

- `main` se déploie tout seul et d'autres sessions y poussent en parallèle : fusionner `origin/main` avant de pousser.
- `pnpm build` passe. Il est prérendu (SSG) : un accès à `window` ou `document` hors garde côté client le casse.
- Les tests liés aux fichiers touchés passent. `main` a déjà des tests et des erreurs de `pnpm typecheck` en échec : comparer avec l'état avant modification plutôt qu'attendre zéro, et ne pas en ajouter.
- `pnpm build` réécrit `src/data/news.generated.json`, et `src/*.d.ts` changent souvent tout seuls : ne les committer que si c'est voulu.
- Un changement visible se vérifie à l'écran, sur mobile et PC, en clair et en sombre : skill `verifier-en-jeu`.

## Conventions

- Composables, stores, composants, API Vue, VueUse, vue-router et vue-i18n sont auto-importés ; `src/utils/` ne l'est pas.
- Le dossier d'un composant fait partie de son nom : `components/ui/Button.vue` s'utilise `<UiButton />` (ne pas nommer le fichier `UiButton.vue`).
- Aucun texte en dur dans l'interface : un `*.i18n.yml` à côté du composant, store ou donnée (clés d'après le chemin, voir `translations.md`). Le jeu lit `locales/fr.yml` et `en.yml`, générés par `pnpm i18n` : sans cela, les clés brutes s'affichent.
- Réutiliser les composants de `components/ui/` (modale `UiModal`, boutons, listes…) avant d'en écrire un.
- UnoCSS d'abord, CSS scoped pour ce qu'il ne sait pas faire. Dans un `<style scoped>`, `:global(html.x) .y` compile en `html.x` seul : écrire `:global(html.x .y)`.
- Les animations respectent le réglage de réduction des animations (`html.reduce-motion`, `src/styles/animations.css`).
- Tout tableau enregistré dans la sauvegarde a une taille bornée (un historique sans limite a fait ramer le jeu), et un changement de forme d'un store persisté doit relire les anciennes sauvegardes.
- Tout nouvel effet sonore reçoit une catégorie (`src/data/soundCategories.ts`).
- Images des Shlagémons : passer par `ShlagemonImage` avec `:shiny`.
- Tests : `test/*.test.ts` ou `*.spec.ts` à côté du code.
- Avant d'écrire un texte de personnage, lire `lore/characters/_ton.md` et la fiche de chaque personnage qui parle ; tenir la fiche à jour.

## Goûts d'aife (le propriétaire du jeu)

Avant de créer ou retoucher ce que le joueur voit, maquettes comprises : skill `ux-shlagemon` (la qualité UX est sa principale critique).

- Un jeu dynamique et drôle, sans surcharge visuelle. Pas de relief 3D ni de kitsch : barres plates.
