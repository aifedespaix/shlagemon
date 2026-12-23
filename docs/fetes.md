# Fêtes du calendrier

Une fête s'active seule à ses dates. Elle reste **invisible tant qu'elle n'a pas de `quests`**.

## Coder une fête

Chaque fil de fête ne touche que ses fichiers :

- `src/data/festivals/<id>.ts` : `bonus`, `quests`, `chest`, `decor` (les dates sont déjà là) ;
- `src/data/festivals/<id>.i18n.yml` : `name` et `quests.<id de quête>` (`{n}` = quantité), puis `pnpm i18n` ;
- `src/components/festival/decor/<Nom>.vue` : le décor, chargé par `decor: () => import('~/components/festival/decor/<Nom>.vue').then(m => m.default)`.

Déjà branché, rien à refaire : tuile en tête des quêtes (ses quêtes s'affichent dans la grande carte), compteurs remis à zéro à chaque édition,
récompenses en loot boxes (`box` par quête, `chest` quand tout est réclamé), bonus `dollars`, `xp`, `shiny`
en combat sauvage, sauvegarde.

- `stat` d'une quête : `wins`, `captures`, `shiny`, `kings`, ou un compteur `tally` (`round`, `hatch`, `breed`, `dojo`, `couch`,
  `rest`, `box`, `jackpot`, `bjhand`, `tarot`, `poker`, `expedition`, `trash`, `shlinder`,
  `listen`, `splotsearch`). Un autre geste demande d'ajouter
  un `notifyAchievement({ type: 'tally', key })` là où il se fait.
- `kings` ne monte plus une fois tous les rois battus : ne pas en faire une quête obligatoire.
- `chest.extras` : cadeaux fixes ajoutés au tirage (`LootGift`).
- `reward` : objet exclusif de la fête (`data/items/wearables/festival.ts`, bonus dans `perks`). Il sort du coffre
  tant qu'on ne le possède pas, et il est rendu à qui avait ouvert le coffre avant son ajout.
- Essai hors saison : `useFestivalStore().forced = 'noel'`.
- Priorité : quand deux fêtes se chevauchent, la plus courte l'emporte.
- Décor : plat (pas de 3D ni de kitsch), `pointer-events: none`, rien en animations réduites, léger sur mobile.
  La météo du jeu a son propre fil : ne pas empiler deux couches de neige ou de soleil.

## Calendrier

| Fête (`id`)          | Dates                                        |
| -------------------- | -------------------------------------------- |
| `nouvel-an`          | 31 décembre au 7 janvier                     |
| `nouvel-an-chinois`  | veille du nouvel an lunaire + 15 jours       |
| `saint-valentin`     | 10 au 16 février                             |
| `saint-patrick`      | 14 au 18 mars                                |
| `paques`             | une semaine avant à une semaine après Pâques |
| `premier-avril`      | 1er et 2 avril                               |
| `fete-de-la-musique` | 19 au 23 juin                                |
| `ete`                | juillet et août                              |
| `quatorze-juillet`   | 13 au 15 juillet                             |
| `rentree`            | 1er au 14 septembre                          |
| `halloween`          | 1er octobre au 1er novembre                  |
| `beaujolais`         | 3e jeudi de novembre, 4 jours                |
| `noel`               | 1er au 30 décembre                           |

## Noël (`noel`)

- **Thème** : un Noël de cité. Guirlandes qui disjonctent, sapin volé, Père Noël au PMU.
- **Bonus** : Schlagédollars +25 %, XP +20 %, shiny ×1,5 (`dollars: 1.25, xp: 1.2, shiny: 1.5`).
- **Quêtes** (faisables en quelques jours : la première édition n'a qu'une semaine) :
  1. « Courses du réveillon » : 100 victoires, boîte normale ;
  2. « Liste au Père Noël » : 15 captures, boîte normale ;
  3. « Dinde au four » : 3 éclosions (`hatch`), boîte rare ;
  4. « Sieste après la bûche » : 1 sieste à l'auberge (`rest`), boîte normale ;
  5. « Ouvrir les cadeaux » : 5 boîtes ouvertes (`box`), boîte rare.
- **Coffre « Hotte du Père Noël »** : boîte légendaire, avec en extra 1 Master Shlagéball (`master-shlag`) et 20 Hyper Shlagéballs (`hyper-shlageball`).
- **Décor** : neige fine qui tombe, guirlande plate en haut de la scène, petit givre sur le bandeau.

## Nouvel An (`nouvel-an`)

- **Thème** : gueule de bois, cotillons et bonnes résolutions tenues une journée.
- **Bonus** : Schlagédollars +50 %, XP +25 % (`dollars: 1.5, xp: 1.25`).
- **Quêtes** :
  1. « Résolution : le sport » : 150 victoires, boîte normale ;
  2. « Résolution : sortir » : 20 captures, boîte normale ;
  3. « Résolution : dormir » : 2 siestes (`rest`), boîte normale ;
  4. « Résolution : se ranger » : 1 passage au dojo (`dojo`), boîte rare ;
  5. « Étrennes » : 8 boîtes ouvertes (`box`), boîte rare.
- **Coffre « Cotillons »** : boîte légendaire, avec en extra 2 Master Shlagéballs.
- **Décor** : confettis plats à l'ouverture, feux d'artifice discrets le 31 et le 1er.

## Nouvel An chinois (`nouvel-an-chinois`)

- **Thème** : traiteur du coin, pétards de parking, dragon en carton. L'animal de l'année change le texte (2027 : la Chèvre). Se moquer des pétards et des commerçants du jeu, jamais d'une origine.
- **Bonus** : `dollars: 1.5`.
- **Quêtes** : 200 `wins` (normale) ; 20 `captures` (normale) ; 3 `jackpot` (rare) ; 3 `hatch` (rare).
- **Coffre « Enveloppe rouge »** : boîte épique, extra 8 888 Schlagédollars.
- **Décor** : lanternes plates, pétards au premier affichage. Le titre suit l'animal de l'année (`nameKey`).

## Saint-Valentin (`saint-valentin`)

- **Thème** : Shlinder en surchauffe, plans foireux, roses de station-service.
- **Bonus** : `shiny: 2`.
- **Quêtes** : 1 `breed` (rare) ; 2 `hatch` (normale) ; 10 `captures` (normale) ; 1 `couch` (normale) ; 10 `shlinder` (normale, profils balayés : les matchs s'épuisent).
- **Coffre « Boîte de chocolats périmés »** : boîte épique.
- **Décor** : quelques cœurs plats qui montent.

## Saint-Patrick (`saint-patrick`)

- **Thème** : tournée générale au bar, tout est vert, personne ne marche droit.
- **Bonus** : `dollars: 1.25, shiny: 1.5`.
- **Quêtes** : tournées au bar (`tally` `round`) ; 10 `bjhand` (normale) ; 150 `wins` (normale).
- **Coffre « Chaudron du PMU »** : boîte épique.
- **Décor** : trèfles discrets, liseré vert.

## Pâques (`paques`)

- **Thème** : chasse aux œufs dans les caniveaux, lapin en liberté conditionnelle.
- **Bonus** : `xp: 1.25, shiny: 1.5`.
- **Quêtes** : 6 `hatch` (rare) ; 2 `breed` (normale) ; 25 `captures` (normale) ; 250 `wins` (normale).
- **Coffre « Cloche de Pâques »** : boîte légendaire.
- **Décor** : œufs cachés sur la scène (un toucher sans effet de jeu suffit).

## Premier avril (`premier-avril`)

- **Thème** : poissons dans le dos, fausses annonces. Les blagues restent visuelles : jamais de fausse perte de sauvegarde, d'achat ou de capture.
- **Bonus** : `shiny: 3`.
- **Quêtes** (2 jours, courtes) : 50 `wins` (normale) ; 5 `captures` (normale) ; 1 `trash` (normale).
- **Coffre « Boîte surprise »** : boîte rare, extra 1 objet inutile du jeu.
- **Décor** : poisson en papier collé sur les cartes, notifications absurdes.

## Fête de la musique (`fete-de-la-musique`)

- **Thème** : sono sur le balcon, plainte des voisins, Splotireichy sponsor.
- **Bonus** : `xp: 1.3`.
- **Quêtes** : 5 `listen` (normale) ; 3 `splotsearch` (normale) ; 150 `wins` (rare).
- **Coffre « Caisse de la sono »** : boîte épique. Musique « Sono sur le balcon » à l'accueil (`music`, puis dans Splotireichy).
- **Décor** : notes et égaliseur plat en bas de scène.

## L'été (`ete`)

- **Thème** : plage artificielle, surf sur matelas gonflable, coup de soleil. Fête longue : deux séries de quêtes.
- **Bonus** : `xp: 1.2, dollars: 1.2`.
- **Quêtes** : 1 000 `wins` (rare) ; 80 `captures` (rare) ; 10 `rest` (normale) ; 3 `expedition` (rare) ; 20 `box` (épique).
- **Coffre « Glacière oubliée »** : boîte légendaire, extra 1 `master-shlag`.
- **Décor** : mer en aplat au bas de la scène, mouettes ; le soleil vient déjà de la météo.

## 14 juillet (`quatorze-juillet`)

- **Thème** : bal des pompiers, défilé de tondeuses, mortiers de supermarché.
- **Bonus** : `dollars: 1.5`.
- **Quêtes** (3 jours) : 100 `wins` (normale) ; 10 `captures` (normale) ; 1 `rest` (normale).
- **Coffre « Bouquet final »** : boîte épique.
- **Décor** : fanions et feu d'artifice le soir.

## La rentrée (`rentree`)

- **Thème** : cartable Shlagémon, liste de fournitures, réveil impossible.
- **Bonus** : `xp: 1.5`.
- **Quêtes** : 3 `dojo` (rare) ; 2 `breed` (normale) ; 300 `wins` (normale) ; 20 `captures` (normale).
- **Coffre « Cartable neuf »** : boîte épique.
- **Décor** : craie et post-it sur le bandeau, feuilles qui tombent.

## Halloween (`halloween`)

- **Thème** : HLM hanté, bonbons douteux, costumes en sac poubelle.
- **Bonus** : `shiny: 2, dollars: 1.2`.
- **Quêtes** : 600 `wins` (rare) ; 50 `captures` (normale) ; 5 `hatch` (normale) ; 3 `burnout` (rare) ; 15 `box` (épique).
- **Coffre « Citrouille du dealer »** : boîte légendaire, extra 1 `master-shlag`.
- **Décor** : brume basse, chauves-souris plates, toiles dans les coins.

## Beaujolais nouveau (`beaujolais`)

- **Thème** : cubi ouvert au comptoir, le mode bourré est roi.
- **Bonus** : `dollars: 1.4`.
- **Quêtes** (4 jours) : tournées au bar (`tally` `round` de la Saint-Patrick) ; 5 `bjhand` (normale) ; 120 `wins` (normale).
- **Coffre « Caisse de piquette »** : boîte rare.
- **Décor** : taches de vin en aplat, bouchons qui sautent.
