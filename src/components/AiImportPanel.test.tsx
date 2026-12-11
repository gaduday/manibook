import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ExtractError } from '../ai/extract'
import type { BookingInput } from '../lib/types'
import { saveApiKey } from '../settings'
import { AiImportPanel } from './AiImportPanel'

describe('AiImportPanel', () => {
  it('T34: enables Fill form on input, prepares images, calls extract, shows loading state, and caps at 5 screenshots', async () => {
    const user = userEvent.setup()
    saveApiKey('k')

    const draft: BookingInput = {
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'Gel',
    }

    let resolveExtract!: (value: BookingInput) => void
    const extract = vi.fn(
      () =>
        new Promise<BookingInput>((resolve) => {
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
      apiKey: 'k',
      model: 'claude-opus-5-5',
    })

    resolveExtract(draft)

    await waitFor(() => {
      expect(onDraft).toHaveBeenCalledWith(draft)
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
    saveApiKey('k')

    const onDraft1 = vi.fn()
    const extractBadKey = vi.fn().mockRejectedValue(new ExtractError('bad-key'))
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
      'Your Claude API key was not accepted. Check it in Settings.',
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
})
