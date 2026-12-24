import { describe, expect, it } from 'vitest'
import { type ScreenFacts, decideNetwork, looksLikeUsername, readScreenFacts } from './network'

const screen = (over: Partial<ScreenFacts>): ScreenFacts => ({
  title: '',
  subtitle: '',
  headerButtons: [],
  inputText: '',
  leftOfInput: 'none',
  followButton: false,
  ...over,
})

describe('decideNetwork', () => {
  it('NW-T1: picks the app from the layouts seen in real screenshots, whatever the AI guessed', () => {
    // As the AI read the user's real screenshots (2026-12-14).
    const messenger = screen({ title: 'Lan Anh', subtitle: 'Active 1h ago', headerButtons: ['call', 'video'], inputText: 'Aa', leftOfInput: 'plus' })
    const instagram = screen({ title: 'Bông Sữa', subtitle: 'bong.sua_', headerButtons: ['call', 'video', 'other'], inputText: 'Message...', leftOfInput: 'camera' })
    const threads = screen({ title: 'bong.sua_', subtitle: 'Bông Sữa', headerButtons: ['menu'], inputText: 'Message...', leftOfInput: 'plus' })
    const tiktok = screen({ title: 'Moon Studio', subtitle: '120 following · 30 followers', headerButtons: ['menu'], inputText: 'Message...', followButton: true })
    const zalo = screen({ title: 'Thanh', subtitle: 'Vừa mới truy cập', headerButtons: ['call', 'video', 'list'], inputText: 'Tin nhắn', leftOfInput: 'emoji' })
    expect(decideNetwork(messenger, 'instagram')).toBe('facebook')
    expect(decideNetwork(instagram, 'facebook')).toBe('instagram')
    expect(decideNetwork(threads, 'instagram')).toBe('threads')
    expect(decideNetwork(tiktok, 'instagram')).toBe('tiktok')
    expect(decideNetwork(zalo, 'facebook')).toBe('zalo')
  })

  it('NW-T2: one wrong detail does not flip the answer', () => {
    // The AI once added a call button to the Threads header that was not there.
    expect(
      decideNetwork(screen({ title: 'bong.sua_', subtitle: 'Bông Sữa', headerButtons: ['call', 'menu'], inputText: 'Message...', leftOfInput: 'plus' }), 'instagram'),
    ).toBe('threads')
    // TikTok later in a chat: no Follow card, nothing left of the box, no call buttons.
    expect(decideNetwork(screen({ title: 'Lily', headerButtons: ['menu'], inputText: 'Message...' }), 'instagram')).toBe('tiktok')
    // Vietnamese placeholders and Zalo status words.
    expect(decideNetwork(screen({ inputText: 'Nhắn tin...', leftOfInput: 'camera' }), 'other')).toBe('instagram')
    expect(decideNetwork(screen({ inputText: 'Nhắn tin...', leftOfInput: 'plus' }), 'other')).toBe('threads')
    expect(decideNetwork(screen({ subtitle: 'Truy cập 5 phút trước' }), 'facebook')).toBe('zalo')
    expect(decideNetwork(screen({ inputText: 'iMessage', leftOfInput: 'plus' }), 'other')).toBe('sms')
    // Header order only: username above the name is Threads; name above username with call buttons is Instagram.
    expect(decideNetwork(screen({ title: 'thaovy.nails', subtitle: 'Thảo Vy', leftOfInput: 'other' }), 'instagram')).toBe('threads')
    expect(decideNetwork(screen({ title: 'Thảo Vy', subtitle: 'thaovy.nails', headerButtons: ['call'], leftOfInput: 'other' }), 'threads')).toBe('instagram')
    // The header text wins over a misread icon: the AI once read Instagram's camera button as "+".
    expect(
      decideNetwork(screen({ title: 'Bảo Ngọc', subtitle: 'baongoc.lash', headerButtons: ['call', 'video'], inputText: 'Message...', leftOfInput: 'plus' }), 'instagram'),
    ).toBe('instagram')
    // Instagram with a status line instead of the username: the camera button decides.
    expect(decideNetwork(screen({ title: 'Bảo Ngọc', subtitle: 'Active 5m ago', inputText: 'Message...', leftOfInput: 'camera' }), 'threads')).toBe('instagram')
  })

  it('NW-T3: keeps the AI answer when the screen says nothing clear', () => {
    expect(decideNetwork(null, 'zalo')).toBe('zalo')
    expect(decideNetwork(screen({}), 'whatsapp')).toBe('whatsapp')
    expect(decideNetwork(screen({ title: 'Lan', subtitle: 'online', headerButtons: ['call', 'video'], leftOfInput: 'plus' }), 'whatsapp')).toBe('whatsapp')
  })
})

describe('decideNetwork: messages apps', () => {
  it('NW-T8: the iPhone SMS box in Vietnamese ("Tin nhắn văn bản") is not Zalo', () => {
    for (const inputText of ['Tin nhắn văn bản', 'Tin nhắn văn bản • SMS', 'Tin nhắn SMS', 'Tin nhắn RCS', 'Text Message • RCS', 'iMessage']) {
      expect(decideNetwork(screen({ title: 'Cô Tư', headerButtons: ['video'], inputText, leftOfInput: 'plus' }), 'other'), inputText).toBe('sms')
    }
    expect(decideNetwork(screen({ inputText: 'Tin nhắn' }), 'sms')).toBe('zalo')
  })

  it('NW-T9: WhatsApp is an empty box with "+" on its left and both call buttons', () => {
    const whatsapp = screen({ title: 'Kim Ngân', subtitle: 'online', headerButtons: ['video', 'call'], leftOfInput: 'plus' })
    expect(decideNetwork(whatsapp, 'other')).toBe('whatsapp')
    expect(decideNetwork(whatsapp, 'sms')).toBe('whatsapp')
    // Messages has only a video button: the AI's answer stays.
    expect(decideNetwork({ ...whatsapp, subtitle: '', headerButtons: ['video'] }, 'sms')).toBe('sms')
  })
})

describe('screen facts', () => {
  it('NW-T4: readScreenFacts keeps known values and drops the rest', () => {
    expect(readScreenFacts(null)).toBeNull()
    expect(readScreenFacts('Instagram')).toBeNull()
    expect(readScreenFacts([])).toBeNull()
    expect(
      readScreenFacts({ title: ' Lan ', subtitle: 7, headerButtons: ['call', 'phone', 'call', 'menu'], inputText: 'Aa', leftOfInput: 'mic', followButton: 'yes' }),
    ).toEqual({ title: 'Lan', subtitle: '', headerButtons: ['call', 'menu'], inputText: 'Aa', leftOfInput: 'none', followButton: false })
  })

  it('NW-T5: looksLikeUsername', () => {
    for (const s of ['bong.sua_', '@lan.nails', 'thaovy.nails', 'hoa_99']) expect(looksLikeUsername(s), s).toBe(true)
    for (const s of ['Bông Sữa', 'Thanh', 'thanh', 'Lily Trần', '', 'Active 1h ago']) expect(looksLikeUsername(s), s).toBe(false)
  })
})
