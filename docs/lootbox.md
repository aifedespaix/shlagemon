# Loot boxes

Une **boîte** est un objet de récompense : un niveau (`normal`, `rare`, `epic`, `legendary`), une source, et une place dans la file « à ouvrir ». À l'ouverture, le jeu tire plusieurs **cadeaux** (chacun avec sa rareté), applique les gains tout de suite, puis joue l'animation à partir du résultat déjà enregistré. L'animation ne décide de rien : un rechargement en plein milieu ne fait ni perdre ni redonner de cadeaux.

Des cosmétiques (dos de carte, chambre) tombent parfois en légendaire. Rien qui change l'ordre de progression (badges, niveau de capture, multi-XP) ne sort d'une boîte.

## Donner une boîte (une ligne)

```ts
useLootBoxStore().grant('rare', 'arena', 'arena40:first')
```

`grant(tier, source, key?)` renvoie l'identifiant de la boîte, ou `null` si `key` a déjà donné une boîte (les clés sont gardées dans la sauvegarde). Sans `key`, la boîte est toujours donnée.

- `tier` : `'normal' | 'rare' | 'epic' | 'legendary'`
- `source` : `'arena' | 'arena-challenge' | 'king' | 'bar' | 'achievement' | 'event' | 'login' | 'laboratory' | 'debug'`
- Pour proposer l'ouverture immédiate : `useLootBoxModalStore().openBox(id)`.

### Ajouter une source

1. Ajouter sa valeur à `LootSource` (`src/type/lootbox.ts`).
2. Ajouter son libellé dans `src/components/lootbox/source.i18n.yml` (fr et en).
3. Appeler `grant(...)` au bon endroit, avec une clé d'unicité si la récompense ne doit tomber qu'une fois.

## Niveaux et probabilités (`src/data/lootbox/tiers.ts`)

Chaque cadeau d'une boîte a sa propre rareté, tirée selon les poids du niveau de la boîte :

| Boîte      | Cadeaux | Normal | Rare | Épique | Légendaire | Meilleur ≥ | Qté monnaies et courants | Sources                                           |
| ---------- | ------- | ------ | ---- | ------ | ---------- | ---------- | ------------------------ | ------------------------------------------------- |
| Normale    | 2       | 85 %   | 15 % | 0 %    | 0 %        | -          | ×1                       | arène 20, rois 1 à 30, calendrier                 |
| Rare       | 3       | 50 %   | 40 % | 10 %   | 0 %        | Rare       | ×1                       | arènes 40/60, Défi 1, rois 35 à 60, jours 5/15/25 |
| Épique     | 4       | 10 %   | 35 % | 45 %   | 10 %       | Épique     | ×1,5                     | arène 80, Défi 2, rois 65 à 95, jours 10/20       |
| Légendaire | 4       | 0 %    | 10 % | 55 %   | 35 %       | Légendaire | ×2                       | Défi 3, roi 95, jour 30                           |

Garanties (`src/utils/lootRoll.ts`) : le premier cadeau est un objet ; `minBest` (meilleur cadeau au moins de cette rareté) ; pitié (sauf boîte normale) : après 10 ouvertures sans épique, un cadeau est relevé à épique ; après 40 sans légendaire, à légendaire.

## Contenus : calculés pour chaque joueur

Le contenu n'est plus une liste figée. `src/data/lootbox/pools.ts` est un **catalogue de règles** ; `src/utils/lootPools.ts` (`buildLootPool(rarité, contexte)`) le résout à l'ouverture avec ce que le joueur a débloqué (`LootContext`, construit par `lootBox.buildContext()`).

**La rareté ne choisit jamais « potion / super / hyper ».** Ces paliers dépendent de la progression : si le joueur possède ou peut acheter des hyper potions, toutes les boîtes donnent des hyper potions ; sinon des super ; sinon des normales. La rareté du cadeau joue sur la quantité et sur la présence d'objets rares.

1. **Objets courants** (potion, balls, potions de défense / attaque / vitalité / XP / capture) : palier = le plus haut connu par famille (inventaire + boutiques des villages accessibles, `lootFloor.ts`). Soin et balls toujours présents ; les autres familles dès qu'elles ont été vues. Quantité = base × rareté (×1, ×2, ×3) × palier (×1, ×0,7, ×0,5 : les objets forts en moins grand nombre).
2. **Objets rares**, fixes, répartis par rareté, ouverts à partir d'un niveau de zone (`minLevel`) :
   - Rare : œufs (5 types), pierre foutre.
   - Épique : Master Shlag, potions Shlag, Shlag pure et fabuleuse, élixir d'odeur, anneaux d'attaque / défense / vitalité / XP, objets d'évolution.
   - Légendaire : potion chromatique, et les cosmétiques.
   - **Jamais légendaire** : ce qui s'achète régulièrement en boutique.
   - **Objets d'évolution** (`EVOLUTION_ITEMS`) : seulement si un Shlagémon du joueur en a encore besoin, un seul par boîte.
   - **Établi** (`craftedTreasures`) : seulement ce que le joueur a déjà fabriqué une fois. Anneaux avancés en épique ; chefs-d'œuvre, brevets et amulettes en légendaire.
   - **Anomalie** (`anomalyCommons`) : Master Shlag, potion Shlag pure et fabuleuse passent en normal / rare.
   - Les objets uniques déjà possédés ou portés ne sortent plus, et jamais deux fois dans la même boîte.
3. **Monnaies indexées sur l'économie du joueur** (`src/utils/lootEconomy.ts`) :
   - Shlagidollars = nombre de victoires de la zone sauvage la plus haute accessible (`2^(niveau max / 5)` par victoire, comme `zone.rewardMultiplier`) : normal 10-20 victoires, rare 40-80, épique 150-300 (planchers 20 / 100 / 400).
   - Shlagédiamonds = multiple de la récompense du dernier roi vaincu (le niveau max de sa zone) : épique 40-80 %, légendaire 200-350 % (plancher 2 / 10).
   - Jetons du casino (casino ouvert) : rare 80-150, épique 300-600, légendaire 2000-3000.
   - Étron Coins (bourse ouverte) : l'équivalent de 50-100 victoires en épique, 300-500 en légendaire, au cours du moment.
   - En légendaire : 400-700 victoires en dollars, 2 à 3,5 rois en diamants, 30-50 minutes de labo.
   - Shlagpurs = minutes de laboratoire à ~60 par minute (×3 sur l'appli mobile), seulement si le labo est débloqué : rare 2-4 min, épique 6-12, légendaire 30-50.
   - La boîte multiplie ensuite les monnaies par sa quantité (×1, ×1,5, ×2).

Poids dans une rareté : chaque ligne a un poids (`weight`). Objets courants 2 / 1,5 / 0,6 selon la rareté (ils s'effacent), objets rares 0,6 à 2,5, monnaies 1,5 à 3.

Exemple, joueur de fin de partie (tous paliers hyper, zone 90, labo) : un cadeau normal est une hyper potion ×1-2, une hyper ball ×2-4, une hyper potion de stat ×1 ou 2,6 à 5,2 millions de Shlagidollars ; un cadeau épique, un anneau, des stéroïdes, 36-72 Shlagédiamonds ou 360-720 Shlagpurs.

`src/data/lootbox/coherence.spec.ts` et `src/utils/lootPools.spec.ts` imposent : un objet rare dans une seule rareté et jamais un palier, monnaies croissantes, rois croissants, palier suivant le joueur, monnaies proportionnelles à l'économie, shlagpur seulement avec le labo, uniques écartés, valeur espérée ×1,5 minimum d'un niveau au suivant.

## Où l'on gagne des boîtes

- **Arènes** : première victoire (arènes 20 normale, 40 et 60 rare, 80 épique) ; Défi d'arène : une boîte à chaque victoire (rare / épique / légendaire).
- **Rois de zone** (`lootBox.grantKing(zoneId, niveauMax)`, `kingBoxTiers`) : niveau max ≤ 15 : 1 normale ; ≤ 30 : 2 normales ; ≤ 45 : 1 rare ; ≤ 60 : 2 rares ; ≤ 75 : 1 épique ; ≤ 90 : 2 épiques ; 95 : 2 épiques + 1 légendaire. Le dialogue de fin annonce les boîtes (« Ouvrir les boîtes » ou au revoir). Une clé par boîte (`king:<zone>:<i>`) : un roi rejoué ne redonne rien.
- **Jeux des PC** du cybercafé : 1 à 5 boîtes par jeu, une fois par jour et par niveau (`docs/pc-games.md`).
- **Calendrier de connexion** (`stores/loginCalendar.ts`, `components/loginCalendar/Modal.vue`, `data/loginCalendar/rewards.ts`) : modale à la première ouverture du jour. 30 jours : une boîte normale par jour, rare tous les 5 jours, épique aux jours 10 et 20, légendaire au jour 30, puis le calendrier recommence. Un jour manqué ne fait rien perdre.
- Les dresseurs ordinaires n'existent pas dans le jeu (seul Bob, le tutoriel, et les rois) : les rois en tiennent lieu.

## Architecture

```
src/type/lootbox.ts            types
src/data/lootbox/tiers.ts      niveaux, poids, pitié, boîte par arène
src/data/lootbox/pools.ts      catalogue de règles (familles, objets rares, monnaies)
src/data/lootbox/dailyLogin.ts calendrier de connexion
src/utils/lootPools.ts         buildLootPool(rarité, contexte) : contenu résolu pour le joueur
src/utils/lootEconomy.ts       gains de référence (victoire, roi, minute de labo)
src/utils/lootRoll.ts          rollBox(tier, rng, pity, ctx) : pure, rng injectable
src/stores/lootBox.ts          pending, pity, granted, lastOpening ; grant(), open()
src/stores/lootBoxModal.ts     fenêtre d'ouverture (openBox, replay)
src/components/lootbox/        Box, Gift, OpenView, OpenModal, Inbox
src/styles/lootbox.css         jetons de rareté (loot-r0 à loot-r3)
```

- `open(id)` est atomique : tirage, gains (via `inventory.add`, `game.add*`, œufs inclus) et retrait de la boîte dans la même action.
- Le store est persisté et fait partie de l'export/import de sauvegarde ; les anciennes sauvegardes démarrent vides.
- Sons : synthèse Web Audio (`lootNormal` à `lootLegendary` dans `utils/synthSfx.ts`), coupés avec les effets sonores.

## Animation

Défilé : la boîte tremble (1 à 3 fois selon la meilleure rareté, sans la révéler), le couvercle s'ouvre, les cadeaux apparaissent du moins rare au plus rare ; avant un épique ou légendaire, une pause et un trait de la couleur de rareté. « Passer » à tout moment. Avec les animations réduites : liste, sans secousse. Style plat, angles droits, la rareté s'écrit toujours en toutes lettres.

## Où le joueur voit ses boîtes

- Écran de victoire d'arène (première victoire) : « Ouvrir la boîte » ou « Garder la boîte ».
- Inventaire : en tête, les boîtes à ouvrir et « Revoir la dernière ouverture ».
- Mode développeur : boutons pour s'offrir une boîte de chaque niveau.

## Sons

Tous passent par `playSynthSfx` (store audio) : gain de présence par son (`LOOT_GAIN` dans `synthSfx.ts`), limiteur commun, volume SFX du joueur à pleine échelle (les autres synthés restent à 60 %). Si le contexte audio est suspendu (mobile, avant le premier geste), il est réveillé depuis le geste en cours. Niveaux mesurés hors-ligne (Chromium, `OfflineAudioContext`) : RMS 0,10-0,18 pour les loot, contre 0,05-0,12 pour les sons échantillonnés du jeu ; pics ≤ 0,86. Sons : secousse (`lootTick`), charge (`lootCharge`/`Big`), échelle (`lootStep0-3`), éclat (`lootBurst`), jingle par rareté, apothéose (`lootBoom`), cadeaux, récap.

## Tests

`src/utils/lootRoll.spec.ts` (déterminisme, bornes, poids, pitié) et `src/stores/lootBox.spec.ts` (doublon de clé, gains appliqués une fois, pitié).

## Reste à faire

Mode Défi (arène terminée rejouable, source `arena-challenge`) : traité à part. Noms des niveaux et chiffres à ajuster après quelques ouvertures.

## Quotidien et village terminé

- `grantDaily(tier, source, key)` : une boîte par jour calendaire et par clé (`dailyAvailable(key)` pour le savoir avant). Utilisé par le Défi d'arène : une boîte par jour, par arène et par palier (`arenaChallengeKey`). Rejouer le même palier le même jour ne redonne rien (l'accueil de l'arène le signale avant le combat et la fin de combat l'explique). Niveau et rareté des adversaires par palier : `utils/arenaChallenge.ts`.
- Village terminé à 100 % (`village/Progress.vue`) : `grant(villageCompleteTier(niveau max de la zone sauvage), 'village', 'village:<id>')`, une seule fois par village, avec un toast. Rattrapage automatique pour un village déjà fini.
