# Jeux des PC de village

Chaque cybercafé a un PC avec **1 ou 2 jeux uniques** (jamais le même jeu dans deux villages). Un jeu a **3 niveaux** jouables dans n'importe quel ordre. Gagner un niveau donne des **loot boxes** (voir `docs/lootbox.md`, source `'bar'`), plus d'argent.

## Barème (`src/data/pc/games.ts`)

| Jeu                | Niveau 1 | Niveau 2 | Niveau 3 | Pourquoi                                   |
| ------------------ | -------- | -------- | -------- | ------------------------------------------ |
| Démineur de bouses | 1 boîte  | 2 boîtes | 3 boîtes | 2 à 10 min                                 |
| Ricochet Robots    | 1 boîte  | 2 boîtes | 3 boîtes | 2 à 10 min                                 |
| Picross            | 1 boîte  | 3 boîtes | 5 boîtes | 2 à 25 min : plus long, donc plus généreux |

Règle : un jeu rapide donne 1, 2, 3 boîtes ; un jeu long à résoudre donne davantage. Le tableau `boxes` de chaque jeu est le seul endroit à régler.

## Anti-abus

**Une récompense par niveau et par jour** (jour local, `utils/dayKey.ts`). Gagner à nouveau le même niveau le même jour est gratuit mais ne paie rien ; un nouveau puzzle est toujours proposé. Les trois niveaux d'un jeu se jouent librement, chacun paie sa propre fois. Aucune boîte n'est perdue : elles rejoignent la file « à ouvrir » de l'inventaire.

Le store `pcGames` garde `rewardDay` (`jeu:niveau` → jour) ; `winGame(jeu, niveau)` renvoie les identifiants des boîtes données (liste vide si déjà payé aujourd'hui).

## Ajouter un jeu

1. Écrire les règles dans `src/utils/<jeu>.ts` (pur, générateur déterministe `seededRandom`, tests `*.spec.ts`).
2. Ajouter l'entrée dans `pcGames` et le village dans `villageGames` (`src/data/pc/games.ts`).
3. Créer `src/components/pc/<Jeu>.vue` avec `PcGameLevelPicker` et `PcGameReward`, appeler `games.winGame(id, niveau)` à la victoire.
4. Ajouter l'icône dans `Screen.vue` (une ligne `v-else-if`) et son nom dans `Screen.i18n.yml`.
5. `pnpm i18n`, puis `pnpm build`.

Piège UnoCSS : le build lit le code compilé des composants ; ne pas écrire de classes `row-start-N` dans des chaînes JS (l'attributify en tire du CSS invalide).

## Ricochet Robots

Plateau carré (8, 10, 12), 2 à 4 robots. Les puzzles sont générés depuis une graine puis vérifiés par un parcours en largeur : le meilleur score est connu. On gagne en amenant le robot étoile sur la cible en `meilleur + marge` coups (marge 3, 2, 1).

## Picross

Grilles 5×5, 10×10, 12×12. L'image est tirée d'une graine puis gardée seulement si la logique ligne par ligne suffit à la résoudre (aucun pari). La victoire se juge sur les indices des lignes et colonnes, pas sur l'image tirée : toute grille qui les respecte est valable. Dessin : toucher ou glisser pour remplir, outil « Barrer » ou clic droit pour noter une case vide.

## Éteins-tout (Lights Out)

Tableaux 4×4, 5×5, 6×6. Chaque tableau est fabriqué en appuyant sur des lampes au hasard depuis un tableau éteint : il est donc toujours résoluble (rappuyer sur les mêmes lampes l'éteint).

## Pousse-bouse (Sokoban)

Entrepôts 6×6 (2 caisses), 7×7 (3), 8×8 (4). Chaque entrepôt est fabriqué en jouant une salle déjà rangée à l'envers (le joueur tire les caisses loin de leurs cibles) : la solution est connue et le niveau toujours résoluble. On ne peut que pousser ; annuler et recommencer sont gratuits.

## Sudoku

Grilles à 40, 32 et 26 chiffres donnés. On part d'une grille pleine (tirée d'une graine) et on retire des chiffres un par un en gardant seulement ceux dont le retrait laisse **une seule solution** (comptée par un solveur). Les notes au crayon servent de brouillon.

## Mat en N coups (échecs)

Les blancs jouent et font mat en 1, 2 ou 3 coups quoi que jouent les noirs. Moteur de règles dans `src/utils/chess.ts` (coups légaux, échec, mat, pat, solveur de mats forcés ; pas de roque ni de prise en passant, un pion arrivé au bout devient dame). Les problèmes sont dans `src/data/pc/chessPuzzles.ts` : 24, 20 et 20 positions trouvées hors ligne par `scripts/gen-chess-puzzles.ts` (`node --experimental-strip-types scripts/gen-chess-puzzles.ts <niveau> <nombre> <graine>`), chacune avec **un seul premier coup gagnant** et aucun mat plus court ; `chessPuzzles.spec.ts` le revérifie. Chaque problème est affiché au hasard à l'endroit ou en miroir. Les noirs jouent la défense qui retarde le plus le mat.

## Répartition par village

| Village (niveau mini) | Jeu                | Pourquoi                                    |
| --------------------- | ------------------ | ------------------------------------------- |
| Veaux du Gland (10)   | Démineur de bouses | Thème campagne, déjà connu, très court      |
| Boule (20)            | Éteins-tout        | Règle de 10 secondes, découverte            |
| Paume du cul (40)     | Ricochet Robots    | Premier vrai casse-tête, demandé par aife   |
| Caca-Boudin (50)      | Picross            | Logique pure, plus long                     |
| Cassos-Land (60)      | Pousse-bouse       | Thème casse / entrepôt, réflexion en avance |
| Clitoland (80)        | Sudoku             | Long, davantage de boîtes                   |
| Giga-Schlag (100)     | Mat en N coups     | Le plus exigeant, pour le dernier village   |

Un seul jeu par village pour l'instant ; la limite est de deux (`data/pc/games.spec.ts`).
