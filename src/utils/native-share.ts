/**
 * Partage le fichier de sauvegarde depuis l'appli Android (Drive, messagerie, etc.).
 * Les modules natifs ne sont chargés qu'à la demande.
 */
export async function shareSaveFile(code: string, fileName = 'shlagemon-save.shlag'): Promise<void> {
  const [{ Directory, Encoding, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ])
  const { uri } = await Filesystem.writeFile({
    path: fileName,
    data: code,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  })
  await Share.share({
    files: [uri],
  })
}
