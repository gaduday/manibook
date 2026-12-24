import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { exportBackup } from '../db/backup'
import { createBooking, listBookings } from '../db/bookings'
import { db } from '../db/db'
import {
  getApiKey,
  getLanguage,
  getLastBackupAt,
  getMainAi,
  getTheme,
  saveApiKey,
  saveLanguage,
} from '../settings'
import { Settings } from './Settings'

const origCanShare = Object.getOwnPropertyDescriptor(navigator, 'canShare')
const origShare = Object.getOwnPropertyDescriptor(navigator, 'share')

afterEach(() => {
  if (origCanShare) {
    Object.defineProperty(navigator, 'canShare', origCanShare)
  } else {
    delete (navigator as Partial<Navigator>).canShare
  }
  if (origShare) {
    Object.defineProperty(navigator, 'share', origShare)
  } else {
    delete (navigator as Partial<Navigator>).share
  }
})

const mainAi = () => within(screen.getByRole('radiogroup', { name: 'Main AI' }))
const apiKeys = () => within(screen.getByRole('radiogroup', { name: 'API keys' }))

describe('Settings', () => {
  it('T41: saves API key, restores valid backup with confirmation, and rejects bad files', async () => {
    const user = userEvent.setup()

    await createBooking({
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
      note: 'Gel',
    })
    await createBooking({
      name: 'Mai',
      phone: '',
      network: 'facebook',
      handle: '',
      date: '2026-12-15',
      time: '10:00',
      services: [],
      otherService: '',
      note: '',
    })
    const backupJson = await exportBackup()
    await db.bookings.clear()

    render(<Settings />)

    expect(screen.getByText('No backup yet')).toBeInTheDocument()

    await user.click(apiKeys().getByRole('radio', { name: 'DeepSeek' }))
    await user.type(screen.getByLabelText('DeepSeek API key'), 'sk-ds-test-key')
    await user.click(screen.getByRole('button', { name: 'Save key' }))
    expect(getApiKey('deepseek')).toBe('sk-ds-test-key')
    expect(screen.getByText('Key saved ✓')).toBeInTheDocument()

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const restoreInput = screen.getByLabelText('Restore from backup')
    const validFile = new File([backupJson], 'manibook-backup.json', {
      type: 'application/json',
    })
    await user.upload(restoreInput, validFile)

    expect(
      await screen.findByText('Added 2, updated 0, skipped 0'),
    ).toBeInTheDocument()
    expect(confirmSpy).toHaveBeenCalledWith(
      'Restore 2 bookings from this backup? Bookings with the same ID will be replaced.',
    )
    await waitFor(async () => {
      expect(await listBookings()).toHaveLength(2)
    })

    const badFile = new File(['not json'], 'bad.json', {
      type: 'application/json',
    })
    await user.upload(restoreInput, badFile)
    expect(
      await screen.findByText('This file is not a Béa backup.'),
    ).toBeInTheDocument()
  })

  it('CR1-F6: shows alert without Key saved status when localStorage write fails', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    render(<Settings />)

    await user.click(apiKeys().getByRole('radio', { name: 'DeepSeek' }))
    await user.type(screen.getByLabelText('DeepSeek API key'), 'sk-ds-fail')
    await user.click(screen.getByRole('button', { name: 'Save key' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not save. Check that this phone has free storage.',
    )
    expect(screen.queryByText('Key saved ✓')).not.toBeInTheDocument()
  })

  it('CR1-O4: does not record last backup on cancelled share, records it on download', async () => {
    const user = userEvent.setup()
    const shareMock = vi
      .fn()
      .mockRejectedValue(new DOMException('cancelled', 'AbortError'))

    Object.defineProperty(navigator, 'canShare', {
      value: () => true,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
      writable: true,
    })

    const { unmount } = render(<Settings />)

    await user.click(screen.getByRole('button', { name: 'Download backup' }))
    await waitFor(() => {
      expect(shareMock).toHaveBeenCalledTimes(1)
    })
    expect(screen.getByText('No backup yet')).toBeInTheDocument()
    expect(getLastBackupAt()).toBeNull()

    unmount()

    Object.defineProperty(navigator, 'canShare', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    render(<Settings />)
    await user.click(screen.getByRole('button', { name: 'Download backup' }))
    expect(await screen.findByText(/^Last backup:/)).toBeInTheDocument()
    expect(getLastBackupAt()).not.toBeNull()
  })

  it('DS-T12: persists DeepSeek API key status across mounts, omits Claude radios, and links to DeepSeek keys', async () => {
    const user = userEvent.setup()

    const { unmount } = render(<Settings />)

    await user.click(apiKeys().getByRole('radio', { name: 'DeepSeek' }))
    const keyInput = screen.getByLabelText('DeepSeek API key')
    await user.type(keyInput, 'sk-ds-1')
    await user.click(screen.getByRole('button', { name: 'Save key' }))

    expect(getApiKey('deepseek')).toBe('sk-ds-1')
    expect(screen.getByText('Key saved ✓')).toBeVisible()

    await user.type(keyInput, '2')
    const savedAfterEdit = screen.queryByText('Key saved ✓')
    if (savedAfterEdit) {
      expect(savedAfterEdit).not.toBeVisible()
    }

    unmount()
    render(<Settings />)
    await user.click(apiKeys().getByRole('radio', { name: 'DeepSeek' }))

    expect(screen.getByText('Key saved ✓')).toBeVisible()

    expect(
      screen.queryAllByRole('radio', { name: /claude|opus|haiku/i }),
    ).toHaveLength(0)

    const keyLink = screen.getByRole('link', {
      name: 'Get a key at platform.deepseek.com',
    })
    expect(keyLink).toHaveAttribute(
      'href',
      'https://platform.deepseek.com/api_keys',
    )
  })

  it('GM-T17: Gemini is the main AI until the user picks DeepSeek; the choice stays', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Settings />)

    expect(mainAi().getByRole('radio', { name: 'Gemini' })).toHaveAttribute('aria-checked', 'true')
    await user.click(mainAi().getByRole('radio', { name: 'DeepSeek' }))
    expect(getMainAi()).toBe('deepseek')
    expect(mainAi().getByRole('radio', { name: 'DeepSeek' })).toHaveAttribute('aria-checked', 'true')
    // The key box follows the AI just chosen.
    expect(screen.getByLabelText('DeepSeek API key')).toBeInTheDocument()

    unmount()
    render(<Settings />)
    expect(mainAi().getByRole('radio', { name: 'DeepSeek' })).toHaveAttribute('aria-checked', 'true')
  })

  it('GM-T18: each AI has its own key, link and note; a typed key survives switching', async () => {
    const user = userEvent.setup()
    saveApiKey('deepseek', 'sk-old')
    render(<Settings />)

    await user.type(screen.getByLabelText('Gemini API key'), 'g-1')
    expect(screen.getByRole('link', { name: 'Get a key at aistudio.google.com' })).toHaveAttribute(
      'href',
      'https://aistudio.google.com/api-keys',
    )
    expect(screen.getByText(/With a free Gemini key, Google can use your chats/)).toBeInTheDocument()

    await user.click(apiKeys().getByRole('radio', { name: 'DeepSeek' }))
    expect(screen.getByLabelText('DeepSeek API key')).toHaveValue('sk-old')
    expect(screen.getByText('Key saved ✓')).toBeInTheDocument()
    expect(screen.queryByText(/With a free Gemini key/)).not.toBeInTheDocument()

    await user.click(apiKeys().getByRole('radio', { name: 'Gemini' }))
    expect(screen.getByLabelText('Gemini API key')).toHaveValue('g-1')
    expect(screen.queryByText('Key saved ✓')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save key' }))
    expect(getApiKey('gemini')).toBe('g-1')
    expect(getApiKey('deepseek')).toBe('sk-old')
    expect(getMainAi()).toBe('gemini')
  })

  it('GM-T19: shows an error and keeps the old main AI when the choice cannot be saved', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    render(<Settings />)
    await user.click(mainAi().getByRole('radio', { name: 'DeepSeek' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save.')
    expect(mainAi().getByRole('radio', { name: 'Gemini' })).toHaveAttribute('aria-checked', 'true')
  })

  it('DS-T13: switches UI language immediately and handles language storage failure', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    await user.click(screen.getByRole('radio', { name: 'Tiếng Việt' }))
    expect(getLanguage()).toBe('vi')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cài đặt' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('radio', { name: 'Tiếng Việt' }),
    ).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('radio', { name: 'English' }))
    expect(getLanguage()).toBe('en')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeInTheDocument()

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    await user.click(screen.getByRole('radio', { name: 'Tiếng Việt' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not save. Check that this phone has free storage.',
    )
    expect(
      screen.getByRole('radio', { name: 'English' }),
    ).toHaveAttribute('aria-checked', 'true')
  })

  it('DS-T14: updates Appearance theme setting and checked radio state', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    await user.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(getTheme()).toBe('dark')
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await user.click(screen.getByRole('radio', { name: 'Auto' }))
    expect(getTheme()).toBe('auto')
    expect(screen.getByRole('radio', { name: 'Auto' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('DS-T24: shows save error and keeps No backup yet when persisting lastBackupAt fails', async () => {
    const user = userEvent.setup()

    Object.defineProperty(navigator, 'canShare', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const origSetItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (key === 'manibook.lastBackupAt') {
        throw new Error('QuotaExceededError')
      }
      return origSetItem.call(this, key, value)
    })

    render(<Settings />)

    await user.click(screen.getByRole('button', { name: 'Download backup' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save. Check that this phone has free storage.',
    )
    expect(screen.getByText('No backup yet')).toBeInTheDocument()
    expect(getLastBackupAt()).toBeNull()
  })

  it('BE-T19: downloads backup using a bea-backup-YYYY-MM-DD.json filename', async () => {
    const user = userEvent.setup()

    Object.defineProperty(navigator, 'canShare', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
      writable: true,
    })

    let downloadedName = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })

    render(<Settings />)
    await user.click(screen.getByRole('button', { name: 'Download backup' }))

    expect(await screen.findByText(/^Last backup:/)).toBeInTheDocument()
    expect(downloadedName).toMatch(/^bea-backup-\d{4}-\d{2}-\d{2}\.json$/)
  })

  it('BE-T22: renders an icon-only Back button with accessible label on Settings in en and vi', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/settings'

    const { unmount } = render(<Settings />)
    const enBackBtn = screen.getByRole('button', { name: 'Back' })
    expect(enBackBtn.textContent?.trim()).toBe('')
    const enSvg = enBackBtn.querySelector('svg')
    expect(enSvg).not.toBeNull()
    expect(enSvg).toHaveAttribute('aria-hidden', 'true')
    await user.click(enBackBtn)
    expect(window.location.hash).toBe('#/')
    unmount()

    saveLanguage('vi')
    window.location.hash = '#/settings'
    render(<Settings />)

    const viBackBtn = screen.getByRole('button', { name: 'Quay lại' })
    expect(viBackBtn.textContent?.trim()).toBe('')
    const viSvg = viBackBtn.querySelector('svg')
    expect(viSvg).not.toBeNull()
    expect(viSvg).toHaveAttribute('aria-hidden', 'true')
    await user.click(viBackBtn)
    expect(window.location.hash).toBe('#/')
  })
})
