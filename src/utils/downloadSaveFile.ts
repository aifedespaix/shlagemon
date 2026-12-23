/** Télécharge la sauvegarde dans un fichier `.shlag` (navigateur). */
export function downloadSaveFile(code: string, fileName = 'shlagemon-save.shlag'): void {
  // Type binaire : en `text/plain`, certains navigateurs ajoutent `.txt` au nom.
  const url = URL.createObjectURL(new Blob([code], { type: 'application/octet-stream' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
