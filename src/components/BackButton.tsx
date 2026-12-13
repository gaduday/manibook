import { useT } from '../i18n/useT'
import { navigate } from '../lib/router'

export function BackButton() {
  const t = useT()

  return (
    <button
      type="button"
      className="nav-link nav-back"
      aria-label={t.back}
      onClick={() => navigate('#/')}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 12H5" />
        <path d="M12 19l-7-7 7-7" />
      </svg>
    </button>
  )
}
