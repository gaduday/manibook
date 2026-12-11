import { useState } from 'react'
import { exportBackup, importBackup, parseBackup } from '../db/backup'
import { toLocalDateString } from '../lib/datetime'
import { deliverFile } from '../lib/files'
import { navigate } from '../lib/router'
import {
  MODELS,
  type ModelId,
  getLastBackupAt,
  getSettings,
  saveApiKey,
  saveModel,
  setLastBackupAt,
} from '../settings'

const STORAGE_ERROR_MESSAGE =
  'Could not save. Check that this phone has free storage.'

function formatBackupDate(iso: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
    .format(dt)
    .replace(/[\u00a0\u202f]/g, ' ')
}

export function Settings() {
  const initial = getSettings()
  const [apiKey, setApiKey] = useState(initial.apiKey)
  const [keySaved, setKeySaved] = useState(false)
  const [model, setModel] = useState<ModelId>(initial.model)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [lastBackupAt, setLastBackupAtState] = useState<string | null>(() =>
    getLastBackupAt(),
  )
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null)
  const [restoreIsError, setRestoreIsError] = useState(false)

  const handleSaveKey = () => {
    if (saveApiKey(apiKey)) {
      setKeySaved(true)
      setSaveError(null)
    } else {
      setKeySaved(false)
      setSaveError(STORAGE_ERROR_MESSAGE)
    }
  }

  const handleModelChange = (nextModel: ModelId) => {
    if (saveModel(nextModel)) {
      setModel(nextModel)
      setSaveError(null)
    } else {
      setSaveError(STORAGE_ERROR_MESSAGE)
    }
  }

  const handleDownloadBackup = async () => {
    const now = new Date()
    const json = await exportBackup(now)
    const file = new File(
      [json],
      `manibook-backup-${toLocalDateString(now)}.json`,
      { type: 'application/json' },
    )
    const outcome = await deliverFile(file)
    if (outcome !== 'cancelled') {
      const iso = now.toISOString()
      setLastBackupAt(iso)
      setLastBackupAtState(iso)
    }
  }

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setRestoreMessage(null)
    setRestoreIsError(false)

    try {
      const text = await file.text()
      const parsed = parseBackup(text)
      const confirmed = window.confirm(
        `Restore ${parsed.bookings.length} bookings from this backup? Bookings with the same ID will be replaced.`,
      )
      if (!confirmed) return

      const result = await importBackup(text)
      setRestoreMessage(
        `Added ${result.added}, updated ${result.updated}, skipped ${result.skipped}`,
      )
    } catch {
      setRestoreIsError(true)
      setRestoreMessage('This file is not a Manibook backup.')
    }
  }

  return (
    <div className="page">
      <header className="top-bar">
        <button
          type="button"
          className="nav-link"
          onClick={() => navigate('#/')}
        >
          Back
        </button>
        <h1 className="top-title">Settings</h1>
        <span className="top-spacer" aria-hidden="true" />
      </header>

      <main className="content">
        <section className="card settings-section">
          <div className="field">
            <label htmlFor="settings-api-key">Claude API key</label>
            <input
              id="settings-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value)
                setKeySaved(false)
              }}
              autoComplete="off"
            />
          </div>

          <div className="inline-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={handleSaveKey}
            >
              Save key
            </button>
            {keySaved && <span className="status-text">Saved</span>}
          </div>

          <p className="help-text">
            Get a key at platform.claude.com → API keys. It stays on this phone.
          </p>
        </section>

        {saveError && (
          <p role="alert" className="alert-error">
            {saveError}
          </p>
        )}

        <section className="card settings-section">
          <fieldset className="model-fieldset">
            <legend>AI model</legend>
            {MODELS.map((item) => (
              <label key={item.id} className="model-option">
                <input
                  type="radio"
                  name="ai-model"
                  value={item.id}
                  checked={model === item.id}
                  onChange={() => handleModelChange(item.id)}
                />
                <span className="model-text">
                  <span className="model-label">{item.label}</span>
                  <span className="model-hint">{item.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </section>

        <section className="card settings-section">
          <p className="backup-status">
            {lastBackupAt
              ? `Last backup: ${formatBackupDate(lastBackupAt)}`
              : 'No backup yet'}
          </p>

          <div className="action-stack">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handleDownloadBackup()}
            >
              Download backup
            </button>

            <label className="btn-secondary file-label">
              Restore from backup
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleRestoreFile(e)}
                className="sr-only"
              />
            </label>
          </div>

          {restoreMessage && (
            <p
              role={restoreIsError ? 'alert' : 'status'}
              className={restoreIsError ? 'alert-error' : 'status-text'}
            >
              {restoreMessage}
            </p>
          )}
        </section>
      </main>
    </div>
  )
}
