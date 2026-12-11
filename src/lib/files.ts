export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}

export type DeliverFileResult = 'shared' | 'downloaded' | 'cancelled'

export async function deliverFile(file: File): Promise<DeliverFileResult> {
  if (
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (err) {
      if ((err as { name?: string } | null)?.name === 'AbortError') {
        return 'cancelled'
      }
    }
  }
  downloadFile(file)
  return 'downloaded'
}

export async function shareOrDownload(file: File): Promise<void> {
  await deliverFile(file)
}
