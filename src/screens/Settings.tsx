import { useState } from 'react'
import { BackButton } from '../components/BackButton'
import { exportBackup, importBackup, parseBackup } from '../db/backup'
import { LANGS, type Lang } from '../i18n/strings'
import { useLanguage, useT, useTheme } from '../i18n/useT'
import { AIS, type AiId, aiInfo } from '../lib/ai'
import { toLocalDateString } from '../lib/datetime'
import { deliverFile } from '../lib/files'
import {
  type Theme,
  getApiKey,
  getLastBackupAt,
  getMainAi,
  saveApiKey,
  saveLanguage,
  saveMainAi,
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

function readApiKeys(): Record<AiId, string> {
  return { gemini: getApiKey('gemini'), deepseek: getApiKey('deepseek') }
}

export function Settings() {
  const t = useT()
  const lang = useLanguage()
  const theme = useTheme()
  const [mainAi, setMainAi] = useState(getMainAi)
  // The AI whose key box is shown. Both keys stay in state, so switching loses nothing typed.
  const [keyAi, setKeyAi] = useState(mainAi)
  const [storedKeys, setStoredKeys] = useState(readApiKeys)
  const [apiKeys, setApiKeys] = useState(storedKeys)
  const [hasSaveError, setHasSaveError] = useState(false)
  const [lastBackupAt, setLastBackupAtState] = useState<string | null>(() =>
    getLastBackupAt(),
  )
  const [restoreResult, setRestoreResult] = useState<
    | { kind: 'ok'; added: number; updated: number; skipped: number }
    | { kind: 'error' }
    | null
  >(null)

  const apiKey = apiKeys[keyAi]
  const keySaved = storedKeys[keyAi] !== '' && apiKey === storedKeys[keyAi]
  const keyInfo = aiInfo(keyAi)

  const handleMainAiChange = (next: AiId) => {
    if (saveMainAi(next)) {
      setMainAi(next)
      setKeyAi(next)
      setHasSaveError(false)
    } else {
      setHasSaveError(true)
    }
  }

  const handleSaveKey = () => {
    const trimmed = apiKey.trim()
    if (saveApiKey(keyAi, trimmed)) {
      setStoredKeys({ ...storedKeys, [keyAi]: trimmed })
      setApiKeys({ ...apiKeys, [keyAi]: trimmed })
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
      `bea-backup-${toLocalDateString(now)}.json`,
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
        <BackButton />
        <h1 className="top-title">{t.settings}</h1>
        <span className="top-spacer" aria-hidden="true" />
      </header>

      <main className="content">
        <section className="card settings-section">
          <h2 className="section-title">{t.aiSection}</h2>

          <div className="field">
            <span id="settings-main-ai" className="field-label">
              {t.mainAi}
            </span>
            <div role="radiogroup" aria-labelledby="settings-main-ai" className="segmented">
              {AIS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={mainAi === item.id}
                  className={mainAi === item.id ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => handleMainAiChange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="help-text">{t.mainAiHint}</p>
          </div>

          <div className="field">
            <span id="settings-api-keys" className="field-label">
              {t.apiKeys}
            </span>
            <div role="radiogroup" aria-labelledby="settings-api-keys" className="segmented">
              {AIS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={keyAi === item.id}
                  className={keyAi === item.id ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => setKeyAi(item.id)}
                >
                  {item.label}
                  {storedKeys[item.id] !== '' && <span aria-hidden="true"> ✓</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-api-key">{t.apiKeyLabel(keyInfo.label)}</label>
            <input
              id="settings-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKeys({ ...apiKeys, [keyAi]: e.target.value })}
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
              href={keyInfo.keyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-link"
            >
              {t.getKey(keyInfo.keySite)}
            </a>
          </p>
          <p className="help-text">{t.keyHelp[keyAi]}</p>
          {keyAi === 'gemini' && <p className="help-text">{t.geminiKeyNote}</p>}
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
