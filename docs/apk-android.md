# Appli Android (APK hors Play Store)

Capacitor emballe le build web dans `native/android`. `.github/workflows/android.yml`
construit l'APK, la signe et la publie dans les releases GitHub (`android-vN`).
Le menu principal lit la dernière release et propose le téléchargement.

## Mises à jour du contenu (sans APK)

Chaque build du site publie `ota/version.json` et `ota/manifest.json` (empreinte de chaque fichier).
L'appli (`src/utils/ota.ts`, `OtaStore.java`) compare, télécharge les seuls fichiers qui diffèrent de
ceux de l'APK, puis les applique au redémarrage. Si la page ne démarre pas deux fois de suite, elle
revient à la version de l'APK. Une nouvelle APK n'est demandée que si `MIN_APK`
(`scripts/apk/bundle.mjs`) dépasse celle installée : le relever avec tout nouveau plugin natif.

## APK

- **Publier une version** : onglet Actions, « APK Android », _Run workflow_
  (sinon chaque lundi, quand un fichier natif change, ou en datant `scripts/apk/publish`).
- **Signature** : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`
  (alias `shlagemon`). La clé ne doit jamais changer ni être commitée.
- **En local** (SDK Android requis) : `pnpm build:apk`, puis `./gradlew assembleDebug`
  dans `native/android`.
- **Releases** : la « latest » du dépôt doit rester une APK.
