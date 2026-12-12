# Loot boxes

Une **boîte** est un objet de récompense : un niveau (`normal`, `rare`, `epic`, `legendary`), une source, et une place dans la file « à ouvrir ». À l'ouverture, le jeu tire plusieurs **cadeaux** (chacun avec sa rareté), applique les gains tout de suite, puis joue l'animation à partir du résultat déjà enregistré. L'animation ne décide de rien : un rechargement en plein milieu ne fait ni perdre ni redonner de cadeaux.

Pas de cosmétique. Rien qui change l'ordre de progression (badges, niveau de capture, multi-XP) ne sort d'une boîte.

## Donner une boîte (une ligne)

```ts
useLootBoxStore().grant('rare', 'arena', 'arena40:first')
```

`grant(tier, source, key?)` renvoie l'identifiant de la boîte, ou `null` si `key` a déjà donné une boîte (les clés sont gardées dans la sauvegarde). Sans `key`, la boîte est toujours donnée.

- `tier` : `'normal' | 'rare' | 'epic' | 'legendary'`
- `source` : `'arena' | 'arena-challenge' | 'king' | 'bar' | 'achievement' | 'event' | 'debug'`
- Pour proposer l'ouverture immédiate : `useLootBoxModalStore().openBox(id)`.

### Ajouter une source

1. Ajouter sa valeur à `LootSource` (`src/type/lootbox.ts`).
2. Ajouter son libellé dans `src/components/lootbox/source.i18n.yml` (fr et en).
3. Appeler `grant(...)` au bon endroit, avec une clé d'unicité si la récompense ne doit tomber qu'une fois.

## Niveaux et probabilités (`src/data/lootbox/tiers.ts`)

| Boîte      | Cadeaux | Normal | Rare | Épique | Légendaire | Meilleur ≥ | Quantités courantes | Source type                    |
| ---------- | ------- | ------ | ---- | ------ | ---------- | ---------- | ------------------- | ------------------------------ |
| Normale    | 2       | 85 %   | 15 % | 0 %    | 0 %        | -          | ×1                  | 1re victoire arène 20          |
| Rare       | 3       | 50 %   | 40 % | 10 %   | 0 %        | Rare       | ×1                  | arènes 40 et 60, Défi niveau 1 |
| Épique     | 4       | 10 %   | 35 % | 45 %   | 10 %       | Épique     | ×1,5                | arène 80, Défi niveau 2        |
| Légendaire | 4       | 0 %    | 10 % | 55 %   | 35 %       | Épique     | ×2                  | Défi niveau 3                  |

Hiérarchie : un même objet exact n'existe que dans une seule rareté (potion → super → hyper : normal, rare, épique). « Quantités courantes » multiplie les cadeaux normaux/rares et les monnaies ; les objets épiques et légendaires gardent leur quantité. Le plancher de palier (`lootFloor.ts`) ne remonte un cadeau normal que jusqu'à « super », jamais « hyper » : on ne peut plus trouver une hyper potion d'expérience dans une boîte normale. `src/data/lootbox/coherence.spec.ts` impose : objets uniques par rareté, valeur espérée ×1,5 minimum d'un niveau au suivant, cadeaux/garanties/quantités jamais décroissants.

Chaque cadeau est tiré indépendamment. Garanties (`src/utils/lootRoll.ts`) :

- le premier cadeau tiré est un objet (jamais seulement de l'argent) ;
- **garantie du niveau** (`minBest`) : le meilleur cadeau est au moins de la rareté indiquée ;
- **pitié** (sauf boîte normale) : après 10 ouvertures sans cadeau épique ou mieux, un cadeau est relevé à épique ; après 40 sans légendaire, à légendaire. Le compteur est global et retombe à zéro quand la rareté tombe.

## Contenus (`src/data/lootbox/pools.ts`)

Une entrée est un objet (`ids` : un seul tiré au hasard, ex. les œufs) ou une monnaie, avec une quantité `[min, max]`. Les poids sont par rareté, pas par entrée : chaque entrée d'une rareté a la même chance.

## Architecture

```
src/type/lootbox.ts            types
src/data/lootbox/tiers.ts      niveaux, poids, pitié, boîte par arène
src/data/lootbox/pools.ts      contenus par rareté
src/utils/lootRoll.ts          rollBox(tier, rng, pity) : pure, rng injectable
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
