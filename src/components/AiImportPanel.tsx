import { useEffect, useRef, useState } from 'react'
import {
  extractBooking,
  extractErrorMessage,
  toExtractError,
} from '../ai/extract'
import { prepareImage } from '../ai/image'
import type { BookingInput } from '../lib/types'
import { getSettings } from '../settings'

const MAX_SCREENSHOTS = 5

interface SelectedImage {
  id: string
  file: File
  previewUrl: string
}

export interface AiImportPanelProps {
  onDraft: (draft: BookingInput) => void
  extract?: typeof extractBooking
  prepare?: typeof prepareImage
}

export function AiImportPanel({
  onDraft,
  extract = extractBooking,
  prepare = prepareImage,
}: AiImportPanelProps) {
  const [images, setImages] = useState<SelectedImage[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const urls = previewUrlsRef.current
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url)
      }
      urls.clear()
    }
  }, [])

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (fileList.length === 0) return

    setImages((prev) => {
      const remaining = MAX_SCREENSHOTS - prev.length
      if (remaining <= 0) return prev
      const next = fileList.slice(0, remaining).map((file) => {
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
      const { apiKey, model } = getSettings()
      const draft = await extract({
        images: prepared,
        text,
        apiKey,
        model,
      })
      onDraft(draft)
    } catch (err) {
      const extractErr = toExtractError(err)
      setError(extractErrorMessage(extractErr.kind))
    } finally {
      setLoading(false)
    }
  }

  const canFill = !loading && (images.length > 0 || text.trim() !== '')

  return (
    <section className="card ai-panel" aria-labelledby="ai-panel-heading">
      <h2 id="ai-panel-heading" className="section-title">
        Fill with AI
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
        <button
          type="button"
          className="btn-secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading || images.length >= MAX_SCREENSHOTS}
        >
          Add screenshots
        </button>

        {images.length > 0 && (
          <ul className="thumb-list">
            {images.map((item, idx) => (
              <li key={item.id} className="thumb-item">
                <img
                  src={item.previewUrl}
                  alt={`Screenshot ${idx + 1}`}
                  className="thumb-img"
                />
                <button
                  type="button"
                  className="thumb-remove"
                  onClick={() => handleRemove(item.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="field">
        <label htmlFor="ai-chat-text">Paste chat text</label>
        <textarea
          id="ai-chat-text"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <button
        type="button"
        className="btn-primary"
        onClick={handleFill}
        disabled={!canFill}
      >
        {loading ? 'Reading…' : 'Fill form'}
      </button>

      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
    </section>
  )
}
