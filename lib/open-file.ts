/** Opens a file that is only in this browser, so there is no address to link to */
export function openFile(file: File) {
  const url = URL.createObjectURL(file)
  window.open(url, "_blank", "noopener")
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
