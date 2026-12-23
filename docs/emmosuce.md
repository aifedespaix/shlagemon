# Émmosüce et Slip Road : paliers, arrivages, œufs

- **Étal de l'heure** : potions et balls (familles de `utils/lootFloor.ts`) au seul palier que le joueur possède ou peut acheter (`tierCatalog`, même plancher que les loot boxes). Un palier plus haut débloqué change l'étal à la volée.
- **Variété** (`buildShelf`) : un objet n'occupe qu'un rayon et l'étal propose au plus 2 objets d'évolution. Une rareté trop maigre (moins de 6 objets, par exemple les communs une fois dépassés) laisse place à un mélange de tout jusqu'à l'épique.
- **Arrivages** (`data/emmosuceSpecials.ts`) : 9 articles rares, ouverts par les niveaux de cagnotte 1 à 4 (aucun au niveau 0). Prix en « victoires » (`dollarsPerWin` de la plus haute zone sauvage accessible) avec plancher en Shlagidollars ; actions Étron Coin au cours moins 2 % (inférieur aux 3 % de frais de revente). Quota par jour (`specialDay`, `specialBought`).
- **Pas d'arbitrage** : un œuf coûte ~8 victoires à Émmosüce, Slip Road le rachète 6 à 9 Shlagpurs (≈ 4 à 5 victoires).

## Slip Road : œufs

- Rachat d'œufs (`slipEggLots`) : 5 contre 30 Shlagpurs (4/jour), 12 contre 90 (2/jour), 30 contre 270 (1/jour).
- Annonces payées en œufs (catégorie `oeufs`, règles `eggs8/12/25`) : caisse rare, duo de Shlag Pure, coffre épique.
- Les œufs partent par type, les plus nombreux d'abord, les œufs psy en dernier (`utils/slipEggs.ts`).
- Seule la catégorie `unique` contient des pièges (test dans `stores/slipRoad.spec.ts`).
- Corbeille : le fichier Oignon et le mail de François Filou arrivent dès que Clito Land est accessible (`BarContext.clitolandUnlocked`), sur tous les PC.
