import { useState } from 'react'
import { exportBackup, importBackup, parseBackup } from '../db/backup'
import { LANGS, type Lang } from '../i18n/strings'
import { useLanguage, useT, useTheme } from '../i18n/useT'
import { toLocalDateString } from '../lib/datetime'
import { deliverFile } from '../lib/files'
import { navigate } from '../lib/router'
import {
  type Theme,
  getLastBackupAt,
  getSettings,
  saveApiKey,
  saveLanguage,
  saveTheme,
  setLastBackupAt,
} from '../settings'

function formatBackupDate(iso: string, locale: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
    .format(dt)
    .replace(/[\u00a0\u202f]/g, ' ')
}

export function Settings() {
  const t = useT()
  const lang = useLanguage()
  const theme = useTheme()
  const initialKey = getSettings().apiKey
  const [storedKey, setStoredKey] = useState(initialKey)
  const [apiKey, setApiKey] = useState(initialKey)
  const [hasSaveError, setHasSaveError] = useState(false)
  const [lastBackupAt, setLastBackupAtState] = useState<string | null>(() =>
    getLastBackupAt(),
  )
  const [restoreResult, setRestoreResult] = useState<
    | { kind: 'ok'; added: number; updated: number; skipped: number }
    | { kind: 'error' }
    | null
  >(null)

  const keySaved = storedKey !== '' && apiKey === storedKey

  const handleSaveKey = () => {
    const trimmed = apiKey.trim()
    if (saveApiKey(trimmed)) {
      setStoredKey(trimmed)
      setApiKey(trimmed)
      setHasSaveError(false)
    } else {
      setHasSaveError(true)
    }
  }

  const handleLanguageChange = (nextLang: Lang) => {
    if (saveLanguage(nextLang)) {
      setHasSaveError(false)
    } else {
      setHasSaveError(true)
    }
  }

  const handleThemeChange = (nextTheme: Theme) => {
    if (saveTheme(nextTheme)) {
      setHasSaveError(false)
    } else {
      setHasSaveError(true)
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
      if (setLastBackupAt(iso)) {
        setLastBackupAtState(iso)
        setHasSaveError(false)
      } else {
        setHasSaveError(true)
      }
    }
  }

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setRestoreResult(null)

    try {
      const text = await file.text()
      const parsed = parseBackup(text)
      const confirmed = window.confirm(t.restoreConfirm(parsed.bookings.length))
      if (!confirmed) return

      const result = await importBackup(text)
      setRestoreResult({
        kind: 'ok',
        added: result.added,
        updated: result.updated,
        skipped: result.skipped,
      })
    } catch {
      setRestoreResult({ kind: 'error' })
    }
  }

  const themeOptions: ReadonlyArray<{ id: Theme; label: string }> = [
    { id: 'auto', label: t.themeAuto },
    { id: 'light', label: t.themeLight },
    { id: 'dark', label: t.themeDark },
  ]

  return (
    <div className="page">
      <header className="top-bar">
        <button
          type="button"
          className="nav-link"
          onClick={() => navigate('#/')}
        >
          {t.back}
        </button>
        <h1 className="top-title">{t.settings}</h1>
        <span className="top-spacer" aria-hidden="true" />
      </header>

      <main className="content">
        <section className="card settings-section">
          <h2 className="section-title">{t.aiSection}</h2>

          <div className="field">
            <label htmlFor="settings-api-key">{t.apiKeyLabel}</label>
            <input
              id="settings-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="inline-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={handleSaveKey}
            >
              {t.saveKey}
            </button>
            {keySaved && <span className="status-text">{t.keySaved}</span>}
          </div>

          <p className="help-text">
            <a
              href="https://platform.deepseek.com/api_keys"
              target="_blank"
              rel="noopener noreferrer"
              className="text-link"
            >
              {t.getKey}
            </a>
          </p>
          <p className="help-text">{t.keyHelp}</p>
        </section>

        {hasSaveError && (
          <p role="alert" className="alert-error">
            {t.saveError}
          </p>
        )}

        <section
          className="card settings-section"
          aria-labelledby="settings-language-heading"
        >
          <h2 id="settings-language-heading" className="section-title">
            {t.language}
          </h2>
          <div
            role="radiogroup"
            aria-labelledby="settings-language-heading"
            className="segmented"
          >
            {LANGS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={lang === item.id}
                className={lang === item.id ? 'seg-btn active' : 'seg-btn'}
                onClick={() => handleLanguageChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <section
          className="card settings-section"
          aria-labelledby="settings-appearance-heading"
        >
          <h2 id="settings-appearance-heading" className="section-title">
            {t.appearance}
          </h2>
          <div
            role="radiogroup"
            aria-labelledby="settings-appearance-heading"
            className="segmented segmented-3"
          >
            {themeOptions.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={theme === item.id}
                className={theme === item.id ? 'seg-btn active' : 'seg-btn'}
                onClick={() => handleThemeChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        <section className="card settings-section">
          <h2 className="section-title">{t.backupSection}</h2>
          <p className="help-text">{t.backupHint}</p>
          <p className="backup-status">
            {lastBackupAt
              ? t.lastBackup(formatBackupDate(lastBackupAt, t.locale))
              : t.noBackup}
          </p>

          <div className="action-stack">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handleDownloadBackup()}
            >
              {t.downloadBackup}
            </button>

            <label className="btn-secondary file-label">
              {t.restoreBackup}
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleRestoreFile(e)}
                className="sr-only"
              />
            </label>
          </div>

          {restoreResult && (
            <p
              role={restoreResult.kind === 'error' ? 'alert' : 'status'}
              className={
                restoreResult.kind === 'error' ? 'alert-error' : 'status-text'
              }
            >
              {restoreResult.kind === 'error'
                ? t.notBackup
                : t.restoreResult(
                    restoreResult.added,
                    restoreResult.updated,
                    restoreResult.skipped,
                  )}
            </p>
          )}
        </section>
      </main>
    </div>
  )
}
