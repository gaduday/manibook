import { useEffect, useRef, useState } from 'react'
import { extractErrorMessage, toExtractError } from '../ai/errors'
import { type BackupUsed, extractWithBackup } from '../ai/extract'
import { prepareImage } from '../ai/image'
import { useLanguage, useT } from '../i18n/useT'
import type { BookingInput } from '../lib/types'
import { getAiKeys } from '../settings'

const MAX_SCREENSHOTS = 5

interface SelectedImage {
  id: string
  file: File
  previewUrl: string
}

export interface AiImportPanelProps {
  /** `backup` is set when the main AI failed and the other one answered. */
  onDraft: (draft: BookingInput, backup: BackupUsed | null) => void
  extract?: typeof extractWithBackup
  prepare?: typeof prepareImage
}

export function AiImportPanel({
  onDraft,
  extract = extractWithBackup,
  prepare = prepareImage,
}: AiImportPanelProps) {
  const t = useT()
  const lang = useLanguage()
  const [images, setImages] = useState<SelectedImage[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlsRef = useRef<Set<string>>(new Set())

  const canPasteClipboard =
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.read === 'function'

  useEffect(() => {
    const urls = previewUrlsRef.current
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url)
      }
      urls.clear()
    }
  }, [])

  const addImageFiles = (files: File[]) => {
    if (files.length === 0) return

    setImages((prev) => {
      const remaining = MAX_SCREENSHOTS - prev.length
      if (remaining <= 0) return prev
      const next = files.slice(0, remaining).map((file) => {
        const previewUrl = URL.createObjectURL(file)
        previewUrlsRef.current.add(previewUrl)
        return {
          id: crypto.randomUUID(),
          file,
          previewUrl,
        }
      })
      return [...prev, ...next]
    })
    setError(null)
  }

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? [])
    e.target.value = ''
    addImageFiles(fileList)
  }

  const handleTextareaPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const imageFiles = Array.from(e.clipboardData?.files ?? []).filter((file) =>
      file.type.startsWith('image/'),
    )
    if (imageFiles.length === 0) return
    e.preventDefault()
    addImageFiles(imageFiles)
  }

  const handlePasteScreenshot = async () => {
    setError(null)
    try {
      const items = await navigator.clipboard.read()
      const pastedFiles: File[] = []
      let count = 0
      for (const item of items) {
        const imageType = item.types.find((type) => type.startsWith('image/'))
        if (!imageType) continue
        const blob = await item.getType(imageType)
        count += 1
        const ext = imageType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'png'
        pastedFiles.push(
          new File([blob], `pasted-${count}.${ext}`, { type: imageType }),
        )
      }
      if (pastedFiles.length === 0) {
        setError(t.pasteNone)
        return
      }
      addImageFiles(pastedFiles)
    } catch {
      setError(t.pasteNone)
    }
  }

  const handleRemove = (id: string) => {
    setImages((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target) {
        URL.revokeObjectURL(target.previewUrl)
        previewUrlsRef.current.delete(target.previewUrl)
      }
      return prev.filter((item) => item.id !== id)
    })
  }

  const handleFill = async () => {
    setError(null)
    setLoading(true)
    try {
      const prepared = await Promise.all(
        images.map((item) => prepare(item.file)),
      )
      const { draft, backup } = await extract({
        images: prepared,
        text,
        ais: getAiKeys(),
      })
      onDraft(draft, backup)
    } catch (err) {
      setError(extractErrorMessage(toExtractError(err), lang))
    } finally {
      setLoading(false)
    }
  }

  const canFill = !loading && (images.length > 0 || text.trim() !== '')
  const atImageCap = loading || images.length >= MAX_SCREENSHOTS

  return (
    <section className="card ai-panel" aria-labelledby="ai-panel-heading">
      <h2 id="ai-panel-heading" className="section-title">
        {t.aiTitle}
      </h2>

      <div className="ai-screenshots">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFilesChange}
          className="sr-only"
          tabIndex={-1}
        />
        <div className="ai-screenshot-actions">
          <button
            type="button"
            className="btn-primary ai-add-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={atImageCap}
          >
            {t.addScreenshots}
          </button>

          {canPasteClipboard && (
            <button
              type="button"
              className="btn-secondary ai-paste-btn"
              onClick={() => void handlePasteScreenshot()}
              disabled={atImageCap}
            >
              {t.pasteScreenshot}
            </button>
          )}
        </div>

        {images.length > 0 && (
          <ul className="thumb-list">
            {images.map((item, idx) => (
              <li key={item.id} className="thumb-item">
                <img
                  src={item.previewUrl}
                  alt={t.screenshotAlt(idx + 1)}
                  className="thumb-img"
                />
                <button
                  type="button"
                  className="thumb-remove"
                  aria-label={t.remove}
                  onClick={() => handleRemove(item.id)}
                >
                  <span className="thumb-remove-badge" aria-hidden="true">
                    ×
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="field">
        <label htmlFor="ai-chat-text">{t.pasteChat}</label>
        <textarea
          id="ai-chat-text"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handleTextareaPaste}
        />
      </div>

      <button
        type="button"
        className="btn-primary"
        onClick={handleFill}
        disabled={!canFill}
      >
        {loading ? t.reading : t.fillForm}
      </button>

      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
    </section>
  )
}
