# Appli Android (APK hors Play Store)

Capacitor emballe le build web dans `native/android`. `.github/workflows/android.yml`
construit l'APK, la signe et la publie dans les releases GitHub (`android-vN`).
Le menu principal lit la dernière release et propose le téléchargement.

- **Publier une version** : onglet Actions, « APK Android », _Run workflow_
  (sinon chaque lundi, quand un fichier natif change, ou en datant `scripts/apk/publish`).
- **Signature** : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`
  (alias `shlagemon`). La clé ne doit jamais changer ni être commitée.
- **En local** (SDK Android requis) : `pnpm build:apk`, puis `./gradlew assembleDebug`
  dans `native/android`.
- **Releases** : la « latest » du dépôt doit rester une APK.
