import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExtractError } from '../ai/errors'
import type { ExtractResult } from '../ai/extract'
import type { BookingInput } from '../lib/types'
import { saveApiKey, saveMainAi } from '../settings'
import { AiImportPanel } from './AiImportPanel'

const origClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

afterEach(() => {
  if (origClipboard) {
    Object.defineProperty(navigator, 'clipboard', origClipboard)
  } else {
    Reflect.deleteProperty(navigator, 'clipboard')
  }
})

describe('AiImportPanel', () => {
  it('T34: enables Fill form on input, prepares images, calls extract, shows loading state, and caps at 5 screenshots', async () => {
    const user = userEvent.setup()
    saveApiKey('deepseek', 'k')

    const draft: BookingInput = {
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
      note: 'Gel',
    }

    let resolveExtract!: (value: ExtractResult) => void
    const extract = vi.fn(
      () =>
        new Promise<ExtractResult>((resolve) => {
          resolveExtract = resolve
        }),
    )
    const prepare = vi.fn().mockResolvedValue({
      mediaType: 'image/jpeg' as const,
      data: 'AAA',
    })
    const onDraft = vi.fn()

    const { container, unmount } = render(
      <AiImportPanel onDraft={onDraft} extract={extract} prepare={prepare} />,
    )

    const fillButton = screen.getByRole('button', { name: 'Fill form' })
    expect(fillButton).toBeDisabled()

    const textarea = screen.getByLabelText('Paste chat text')
    await user.type(textarea, 'Tomorrow at 2:30pm')
    expect(fillButton).toBeEnabled()

    expect(screen.getByText('Add screenshots')).toBeVisible()
    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]')
    expect(fileInput).not.toBeNull()
    const imageFile = new File(['img-bytes'], 'chat.png', { type: 'image/png' })
    await user.upload(fileInput!, imageFile)

    await user.click(fillButton)

    await waitFor(() => {
      const loadingBtn = screen.getByRole('button', { name: 'Reading…' })
      expect(loadingBtn).toBeDisabled()
    })

    expect(prepare).toHaveBeenCalledWith(imageFile)
    expect(extract).toHaveBeenCalledWith({
      images: [{ mediaType: 'image/jpeg', data: 'AAA' }],
      text: 'Tomorrow at 2:30pm',
      ais: [
        { ai: 'gemini', apiKey: '' },
        { ai: 'deepseek', apiKey: 'k' },
      ],
    })

    resolveExtract({ draft, backup: null })

    await waitFor(() => {
      expect(onDraft).toHaveBeenCalledWith(draft, null)
    })
    expect(screen.queryByRole('button', { name: 'Reading…' })).toBeNull()

    unmount()

    // Uploading 7 images caps at 5 thumbnails; Remove removes one
    const { container: freshContainer } = render(
      <AiImportPanel onDraft={vi.fn()} extract={vi.fn()} prepare={prepare} />,
    )
    expect(screen.getByText('Add screenshots')).toBeVisible()
    const freshFileInput =
      freshContainer.querySelector<HTMLInputElement>('input[type="file"]')
    expect(freshFileInput).not.toBeNull()
    const sevenFiles = Array.from(
      { length: 7 },
      (_, i) => new File([`img-${i}`], `shot-${i + 1}.png`, { type: 'image/png' }),
    )
    await user.upload(freshFileInput!, sevenFiles)

    const removeButtons = screen.getAllByRole('button', { name: 'Remove' })
    expect(removeButtons).toHaveLength(5)

    await user.click(removeButtons[0])
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(4)
  })

  it('T35: shows alert message on ExtractError and unknown error without calling onDraft', async () => {
    const user = userEvent.setup()
    saveApiKey('deepseek', 'k')

    const onDraft1 = vi.fn()
    const extractBadKey = vi.fn().mockRejectedValue(new ExtractError('bad-key', { ai: 'deepseek' }))
    const { unmount } = render(
      <AiImportPanel
        onDraft={onDraft1}
        extract={extractBadKey}
        prepare={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText('Paste chat text'), 'hi')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your DeepSeek API key was not accepted. Check it in Settings.',
    )
    expect(onDraft1).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Fill form' })).toBeEnabled()

    unmount()

    const onDraft2 = vi.fn()
    const extractUnknown = vi.fn().mockRejectedValue(new Error('x'))
    render(
      <AiImportPanel
        onDraft={onDraft2}
        extract={extractUnknown}
        prepare={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText('Paste chat text'), 'hi')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Try again.',
    )
    expect(onDraft2).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Fill form' })).toBeEnabled()
  })

  it('DS-T16: calls extract with exactly { images, text, ais }, the main AI first', async () => {
    const user = userEvent.setup()
    saveApiKey('deepseek', 'sk-ds-saved')
    saveApiKey('gemini', 'g-saved')
    saveMainAi('deepseek')

    const extract = vi.fn().mockResolvedValue({
      draft: {
        name: 'Lan',
        phone: '',
        network: 'instagram' as const,
        handle: '@lan',
        date: '2026-12-14',
        time: '14:30',
        services: [],
        otherService: '',
        note: 'Gel',
      },
      backup: null,
    })
    const prepare = vi.fn().mockResolvedValue({
      mediaType: 'image/jpeg' as const,
      data: 'IMG',
    })

    const { container } = render(
      <AiImportPanel onDraft={vi.fn()} extract={extract} prepare={prepare} />,
    )

    const fileInput =
      container.querySelector<HTMLInputElement>('input[type="file"]')
    const imageFile = new File(['img-bytes'], 'chat.png', { type: 'image/png' })
    await user.upload(fileInput!, imageFile)
    await user.type(screen.getByLabelText('Paste chat text'), 'hello')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    await waitFor(() => {
      expect(extract).toHaveBeenCalledTimes(1)
    })

    const arg = extract.mock.calls[0][0]
    expect(arg).toEqual({
      images: [{ mediaType: 'image/jpeg', data: 'IMG' }],
      text: 'hello',
      ais: [
        { ai: 'deepseek', apiKey: 'sk-ds-saved' },
        { ai: 'gemini', apiKey: 'g-saved' },
      ],
    })
    expect(Object.keys(arg).sort()).toEqual(['ais', 'images', 'text'])
  })

  it('GM-T16: when both AIs fail, shows one message and keeps the chat for another try', async () => {
    const user = userEvent.setup()
    const extract = vi.fn().mockRejectedValue(new ExtractError('busy', { ai: 'gemini', backup: 'deepseek' }))
    render(<AiImportPanel onDraft={vi.fn()} extract={extract} prepare={vi.fn()} />)

    await user.type(screen.getByLabelText('Paste chat text'), 'hi')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Gemini is busy right now. Try again in a minute. The backup, DeepSeek, didn't work either.",
    )
    expect(screen.getByLabelText('Paste chat text')).toHaveValue('hi')
    expect(screen.getByRole('button', { name: 'Fill form' })).toBeEnabled()
  })

  it('DS-T17: adds pasted image files from chat textarea and leaves text-only paste alone', async () => {
    const user = userEvent.setup()

    render(
      <AiImportPanel onDraft={vi.fn()} extract={vi.fn()} prepare={vi.fn()} />,
    )

    const textarea = screen.getByLabelText('Paste chat text')
    await user.type(textarea, 'Hẹn mai 2h')

    const textOnlyEvent = createEvent.paste(textarea)
    Object.defineProperty(textOnlyEvent, 'clipboardData', {
      value: { files: [], getData: () => 'hello' },
    })
    fireEvent(textarea, textOnlyEvent)
    expect(textOnlyEvent.defaultPrevented).toBe(false)
    expect(screen.queryByAltText('Screenshot 1')).not.toBeInTheDocument()

    const pngFile = new File(['png-bytes'], 'shot.png', { type: 'image/png' })
    const imageEvent = createEvent.paste(textarea)
    Object.defineProperty(imageEvent, 'clipboardData', {
      value: { files: [pngFile] },
    })
    fireEvent(textarea, imageEvent)

    expect(imageEvent.defaultPrevented).toBe(true)
    expect(screen.getByAltText('Screenshot 1')).toBeInTheDocument()
    expect(textarea).toHaveValue('Hẹn mai 2h')
  })

  it('DS-T18: supports Paste screenshot button via navigator.clipboard.read and handles missing/empty/rejected clipboard', async () => {
    const user = userEvent.setup()

    Object.defineProperty(navigator, 'clipboard', {
      value: {
        read: vi.fn().mockResolvedValue([
          {
            types: ['image/png'],
            getType: vi
              .fn()
              .mockResolvedValue(new Blob(['png'], { type: 'image/png' })),
          },
        ]),
      },
      configurable: true,
    })

    const { unmount } = render(
      <AiImportPanel onDraft={vi.fn()} extract={vi.fn()} prepare={vi.fn()} />,
    )
    await user.click(screen.getByRole('button', { name: 'Paste screenshot' }))
    expect(await screen.findByAltText('Screenshot 1')).toBeInTheDocument()
    unmount()

    Object.defineProperty(navigator, 'clipboard', {
      value: {
        read: vi.fn().mockResolvedValue([
          {
            types: ['text/plain'],
            getType: vi
              .fn()
              .mockResolvedValue(new Blob(['hi'], { type: 'text/plain' })),
          },
        ]),
      },
      configurable: true,
    })

    const { unmount: unmount2 } = render(
      <AiImportPanel onDraft={vi.fn()} extract={vi.fn()} prepare={vi.fn()} />,
    )
    await user.click(screen.getByRole('button', { name: 'Paste screenshot' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No screenshot to paste. Copy a screenshot first.',
    )
    unmount2()

    Object.defineProperty(navigator, 'clipboard', {
      value: {
        read: vi.fn().mockRejectedValue(new Error('Permission denied')),
      },
      configurable: true,
    })

    const { unmount: unmount3 } = render(
      <AiImportPanel onDraft={vi.fn()} extract={vi.fn()} prepare={vi.fn()} />,
    )
    await user.click(screen.getByRole('button', { name: 'Paste screenshot' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No screenshot to paste. Copy a screenshot first.',
    )
    unmount3()

    Object.defineProperty(navigator, 'clipboard', {
      value: {},
      configurable: true,
    })

    render(
      <AiImportPanel onDraft={vi.fn()} extract={vi.fn()} prepare={vi.fn()} />,
    )
    expect(
      screen.queryByRole('button', { name: 'Paste screenshot' }),
    ).not.toBeInTheDocument()
  })
})
