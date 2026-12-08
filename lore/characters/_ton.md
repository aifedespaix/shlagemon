# Le ton de Shlagémon

À lire avant d'écrire n'importe quel texte de personnage : réplique de combat,
dialogue de bar, ragot, description. Chaque personnage a ensuite sa fiche,
`<id>.md`, avec le même id que `src/data/characters/<id>.ts`.

Ces fiches ne sont jamais chargées par le jeu (rien sous `src/` ne les importe).

## L'esprit

Satire grossière mais subtile, ambiance South Park. Chaque personnage est un
jeu de mots sur une personne réelle connue pour ses méfaits : extrême droite,
racisme, condamnations, crimes. Le texte ironise sur ces méfaits.

## Les règles

- **On tape vers le haut.** Le personnage est la cible, jamais ses victimes ni
  les groupes qu'il vise. Une réplique raciste n'est drôle que si c'est le
  raciste qui en sort ridicule.
- **Le personnage se trahit tout seul.** Il est sincère, convaincu d'avoir
  raison ; ce sont ses actes qui le contredisent. Pas de clin d'œil au joueur,
  pas de « je suis méchant » assumé (sauf si c'est son trait).
- **Grossier, mais avec une chute.** Une insulte sans idée derrière tombe à
  plat. Les gros mots servent une blague, pas l'inverse.
- **Faits judiciaires exacts.** La fiche dit si la personne est condamnée, mise
  en examen ou seulement accusée, et les textes respectent cet état. Si la
  fiche marque un statut « à vérifier », vérifier avant d'écrire.
- **Une voix par personnage.** Relire la rubrique Voix : on doit reconnaître le
  personnage sans voir son nom.
- **Au bar, une astuce vraie.** Un personnage déforme une mécanique du jeu, un
  autre (souvent Balkanaille) donne la vraie information. Vérifier la mécanique
  dans le code avant de l'écrire.
- **FR d'abord, EN adapté.** L'anglais adapte la blague, il ne traduit pas mot
  à mot une référence que personne ne comprendrait.

## Le modèle de fiche

```markdown
---
id: <id du perso>
nom: <nom en jeu>
reference: <la vraie personne>
jeu-de-mot: <comment le nom est construit>
role: <où on le croise dans le jeu>
visuel: <le gag du portrait>
---

## 1. La cible

Ce qu'on moque, en faits publics. Puis la contradiction centrale, moteur
comique de toutes ses répliques.

## 2. Caractère

3 à 5 traits. Ce qu'il veut. Ce qu'il craint. Comment il se voit, comment le
monde le voit.

## 3. Voix

Registre, longueur des phrases, tics, mots fétiches. Ce qu'il ne dit jamais.

## 4. Gags récurrents

## 5. Dans le jeu

Avant le combat, en combat, après sa défaite, au bar.

## 6. Relations

## 7. Répliques de référence

Les répliques déjà en jeu (et celles à réécrire), puis des répliques modèles.

## 8. Lignes rouges
```
