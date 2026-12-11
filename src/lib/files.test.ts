import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadFile, shareOrDownload } from './files'

const origCanShare = Object.getOwnPropertyDescriptor(navigator, 'canShare')
const origShare = Object.getOwnPropertyDescriptor(navigator, 'share')

function setNavigatorShare(
  canShare: ((data?: ShareData) => boolean) | undefined,
  share: ((data?: ShareData) => Promise<void>) | undefined,
) {
  Object.defineProperty(navigator, 'canShare', {
    value: canShare,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(navigator, 'share', {
    value: share,
    configurable: true,
    writable: true,
  })
}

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

describe('files', () => {
  it('T33: uses Web Share when supported, handles AbortError, and falls back to anchor download', async () => {
    const file = new File(['hello'], 'backup.json', { type: 'application/json' })
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-file')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const clicked: Array<{ download: string; href: string }> = []
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        clicked.push({ download: this.download, href: this.href })
      })

    // 1. canShare true -> share called, no anchor click
    const canShareOk = vi.fn((data?: ShareData) => data?.files?.[0] === file)
    const shareOk = vi.fn().mockResolvedValue(undefined)
    setNavigatorShare(canShareOk, shareOk)
    await shareOrDownload(file)
    expect(canShareOk).toHaveBeenCalledWith({ files: [file] })
    expect(shareOk).toHaveBeenCalledWith({ files: [file] })
    expect(clickSpy).not.toHaveBeenCalled()

    // 2. share rejects with AbortError -> resolves, no anchor click
    const canShareAbort = vi.fn((data?: ShareData) => data?.files?.[0] === file)
    const shareAbort = vi
      .fn()
      .mockRejectedValue(new DOMException('cancelled', 'AbortError'))
    setNavigatorShare(canShareAbort, shareAbort)
    await expect(shareOrDownload(file)).resolves.toBeUndefined()
    expect(canShareAbort).toHaveBeenCalledWith({ files: [file] })
    expect(clickSpy).not.toHaveBeenCalled()

    // 3. share rejects with other error -> falls back to anchor click
    const canShareFail = vi.fn((data?: ShareData) => data?.files?.[0] === file)
    const shareFail = vi.fn().mockRejectedValue(new Error('share failed'))
    setNavigatorShare(canShareFail, shareFail)
    await shareOrDownload(file)
    expect(canShareFail).toHaveBeenCalledWith({ files: [file] })
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(clicked[0]).toEqual({ download: 'backup.json', href: 'blob:mock-file' })

    // 4. no canShare -> anchor click with download name and object URL
    clicked.length = 0
    clickSpy.mockClear()
    setNavigatorShare(undefined, undefined)
    await shareOrDownload(file)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(clicked[0]).toEqual({ download: 'backup.json', href: 'blob:mock-file' })

    // 5. downloadFile always clicks an anchor even if canShare is true
    clicked.length = 0
    clickSpy.mockClear()
    const shareUnused = vi.fn().mockResolvedValue(undefined)
    setNavigatorShare(() => true, shareUnused)
    downloadFile(file)
    expect(shareUnused).not.toHaveBeenCalled()
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(clicked[0]).toEqual({ download: 'backup.json', href: 'blob:mock-file' })
    expect(createObjectURL).toHaveBeenCalledWith(file)
  })
})
