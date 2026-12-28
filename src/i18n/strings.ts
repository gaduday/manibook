import type { ExtractErrorKind } from '../ai/errors'
import type { AiId, AiInfo } from '../lib/ai'
import type { NetworkId } from '../lib/networks'
import type { ServiceId } from '../lib/services'

export type Lang = 'en' | 'vi'

export const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'vi', label: 'Tiếng Việt' },
] as const

export function isLang(x: unknown): x is Lang {
  return x === 'en' || x === 'vi'
}

export interface Strings {
  appName: string
  settings: string
  upcoming: string
  past: string
  clients: string
  bookingView: string
  search: string
  searchPlaceholder: string
  bookingCount: (n: number) => string
  nextVisit: (when: string) => string
  lastVisit: (when: string) => string
  noPhone: string
  noUpcoming: string
  noPast: string
  noMatch: string
  firstRunTitle: string
  firstRunHint: string
  newBooking: string
  today: string
  tomorrow: string
  yesterday: string
  back: string
  bookingTitle: string
  loading: string
  notFound: string
  save: string
  saveAndCalendar: string
  addToCalendar: string
  delete: string
  deleteConfirm: string
  saveError: string
  deleteError: string
  message: string
  call: string
  filled: (n: number) => string
  name: string
  phone: string
  network: string
  handle: string
  date: string
  time: string
  services: string
  otherService: string
  note: string
  errName: string
  errPhone: string
  errDate: string
  errTime: string
  serviceLabels: Record<ServiceId, string>
  networks: Record<NetworkId, string>
  aiTitle: string
  addScreenshots: string
  pasteScreenshot: string
  pasteNone: string
  remove: string
  screenshotAlt: (n: number) => string
  pasteChat: string
  fillForm: string
  reading: string
  extractErrors: Record<ExtractErrorKind, (ai: AiInfo) => string>
  /** Short reasons for `backupUsed`. */
  failReasons: Record<ExtractErrorKind, string>
  backupUsed: (main: string, reason: string, backup: string) => string
  backupFailed: (backup: string) => string
  aiSection: string
  mainAi: string
  mainAiHint: string
  apiKeys: string
  apiKeyLabel: (ai: string) => string
  saveKey: string
  keySaved: string
  getKey: (site: string) => string
  keyHelp: Record<AiId, string>
  geminiKeyNote: string
  language: string
  appearance: string
  themeAuto: string
  themeLight: string
  themeDark: string
  backupSection: string
  backupHint: string
  noBackup: string
  lastBackup: (date: string) => string
  downloadBackup: string
  restoreBackup: string
  restoreConfirm: (n: number) => string
  restoreResult: (added: number, updated: number, skipped: number) => string
  notBackup: string
  icsPhone: string
  reminder: string
  locale: string
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    appName: 'Béa',
    settings: 'Settings',
    upcoming: 'Upcoming',
    past: 'Past',
    clients: 'Clients',
    bookingView: 'Booking view',
    search: 'Search',
    searchPlaceholder: 'Name, phone or username',
    bookingCount: (n) => (n === 1 ? '1 booking' : `${n} bookings`),
    nextVisit: (when) => `Next: ${when}`,
    lastVisit: (when) => `Last: ${when}`,
    noPhone: 'No phone number',
    noUpcoming: 'No upcoming bookings',
    noPast: 'No past bookings',
    noMatch: 'No bookings match your search',
    firstRunTitle: 'No bookings yet',
    firstRunHint:
      'Tap New booking, then add a chat screenshot. The AI fills in the details for you.',
    newBooking: 'New booking',
    today: 'Today',
    tomorrow: 'Tomorrow',
    yesterday: 'Yesterday',
    back: 'Back',
    bookingTitle: 'Booking',
    loading: 'Loading…',
    notFound: 'Booking not found',
    save: 'Save',
    saveAndCalendar: 'Save & add to Calendar',
    addToCalendar: 'Add to Calendar',
    delete: 'Delete',
    deleteConfirm: 'Delete this booking?',
    saveError: 'Could not save. Check that this phone has free storage.',
    deleteError: 'Could not delete. Try again.',
    message: 'Message',
    call: 'Call',
    filled: (n) =>
      n === 0
        ? 'The AI found nothing to fill. Fill the form by hand.'
        : n === 1
          ? 'Filled 1 field. Check it, then tap Save.'
          : `Filled ${n} fields. Check them, then tap Save.`,
    name: 'Name',
    phone: 'Phone number',
    network: 'Network',
    handle: 'Username or link',
    date: 'Date',
    time: 'Time',
    services: 'Services',
    otherService: 'Other service',
    note: 'Note',
    errName: 'Enter a name',
    errPhone: 'Check the phone number',
    errDate: 'Pick a date',
    errTime: 'Pick a time',
    serviceLabels: {
      natural: 'Natural nails',
      extensions: 'Nail extensions',
      pedicure: 'Pedicure',
      lashLift: 'Lash lift',
      lashExtensions: 'Lash extensions',
      other: 'Other',
    },
    networks: {
      facebook: 'Facebook',
      instagram: 'Instagram',
      threads: 'Threads',
      tiktok: 'TikTok',
      zalo: 'Zalo',
      whatsapp: 'WhatsApp',
      sms: 'Text message',
      phone: 'Phone call',
      other: 'Other',
    },
    aiTitle: 'Fill with AI',
    addScreenshots: 'Add screenshots',
    pasteScreenshot: 'Paste screenshot',
    pasteNone: 'No screenshot to paste. Copy a screenshot first.',
    remove: 'Remove',
    screenshotAlt: (n) => `Screenshot ${n}`,
    pasteChat: 'Paste chat text',
    fillForm: 'Fill form',
    reading: 'Reading…',
    extractErrors: {
      'no-key': () => 'Add an AI key in Settings first.',
      empty: () => 'Add a screenshot or paste the chat first.',
      offline: () => "No internet connection. Try again when you're online.",
      'bad-key': (ai) => `Your ${ai.label} API key was not accepted. Check it in Settings.`,
      'no-balance': (ai) => `Your ${ai.label} balance is empty. Top up at ${ai.keySite}.`,
      busy: (ai) => `${ai.label} is busy right now. Try again in a minute.`,
      refused: () => "The AI couldn't read this chat. Please fill the form by hand.",
      'bad-response': () => "The AI reply didn't make sense. Try again or fill the form by hand.",
      failed: () => 'Something went wrong. Try again.',
    },
    failReasons: {
      'no-key': 'no key',
      empty: 'no chat',
      offline: 'could not connect',
      'bad-key': 'key not accepted',
      'no-balance': 'no credit left',
      busy: 'busy',
      refused: 'refused to read the chat',
      'bad-response': 'unclear answer',
      failed: 'unknown error',
    },
    backupUsed: (main, reason, backup) => `${main} didn't work (${reason}). ${backup} filled this in.`,
    backupFailed: (backup) => `The backup, ${backup}, didn't work either.`,
    aiSection: 'AI',
    mainAi: 'Main AI',
    mainAiHint: 'If it fails, the other AI takes over when it has a key.',
    apiKeys: 'API keys',
    apiKeyLabel: (ai) => `${ai} API key`,
    saveKey: 'Save key',
    keySaved: 'Key saved ✓',
    getKey: (site) => `Get a key at ${site}`,
    keyHelp: {
      gemini: 'It stays on this phone. About 0.6¢ per import.',
      deepseek: 'It stays on this phone. About 0.1¢ per import.',
    },
    geminiKeyNote:
      'With a free Gemini key, Google can use your chats and people may read them. Turn on billing for the key to stop this.',
    language: 'Language',
    appearance: 'Appearance',
    themeAuto: 'Auto',
    themeLight: 'Light',
    themeDark: 'Dark',
    backupSection: 'Backup',
    backupHint: 'Download a backup every week. Bookings live only on this phone.',
    noBackup: 'No backup yet',
    lastBackup: (date) => `Last backup: ${date}`,
    downloadBackup: 'Download backup',
    restoreBackup: 'Restore from backup',
    restoreConfirm: (n) =>
      `Restore ${n} bookings from this backup? Bookings with the same ID will be replaced.`,
    restoreResult: (a, u, s) => `Added ${a}, updated ${u}, skipped ${s}`,
    notBackup: 'This file is not a Béa backup.',
    icsPhone: 'Phone',
    reminder: 'Reminder',
    locale: 'en-US',
  },
  vi: {
    appName: 'Béa',
    settings: 'Cài đặt',
    upcoming: 'Sắp tới',
    past: 'Đã qua',
    clients: 'Khách',
    bookingView: 'Chế độ xem lịch hẹn',
    search: 'Tìm kiếm',
    searchPlaceholder: 'Tên, SĐT hoặc tài khoản',
    bookingCount: (n) => `${n} lịch hẹn`,
    nextVisit: (when) => `Sắp tới: ${when}`,
    lastVisit: (when) => `Gần nhất: ${when}`,
    noPhone: 'Chưa có số điện thoại',
    noUpcoming: 'Không có lịch hẹn sắp tới',
    noPast: 'Không có lịch hẹn đã qua',
    noMatch: 'Không tìm thấy lịch hẹn phù hợp',
    firstRunTitle: 'Chưa có lịch hẹn nào',
    firstRunHint:
      'Bấm Lịch hẹn mới, rồi thêm ảnh chụp đoạn chat. AI sẽ tự điền thông tin cho bạn.',
    newBooking: 'Lịch hẹn mới',
    today: 'Hôm nay',
    tomorrow: 'Ngày mai',
    yesterday: 'Hôm qua',
    back: 'Quay lại',
    bookingTitle: 'Lịch hẹn',
    loading: 'Đang tải…',
    notFound: 'Không tìm thấy lịch hẹn',
    save: 'Lưu',
    saveAndCalendar: 'Lưu và thêm vào Lịch',
    addToCalendar: 'Thêm vào Lịch',
    delete: 'Xóa',
    deleteConfirm: 'Xóa lịch hẹn này?',
    saveError: 'Không lưu được. Hãy kiểm tra bộ nhớ trống của điện thoại.',
    deleteError: 'Không xóa được. Hãy thử lại.',
    message: 'Nhắn tin',
    call: 'Gọi',
    filled: (n) =>
      n === 0
        ? 'AI không tìm thấy thông tin để điền. Hãy điền bằng tay.'
        : `Đã điền ${n} mục. Hãy kiểm tra rồi bấm Lưu.`,
    name: 'Tên khách',
    phone: 'Số điện thoại',
    network: 'Mạng xã hội',
    handle: 'Tên tài khoản hoặc link',
    date: 'Ngày',
    time: 'Giờ',
    services: 'Dịch vụ',
    otherService: 'Dịch vụ khác',
    note: 'Ghi chú',
    errName: 'Nhập tên khách',
    errPhone: 'Kiểm tra lại số điện thoại',
    errDate: 'Chọn ngày',
    errTime: 'Chọn giờ',
    serviceLabels: {
      natural: 'Tay thật',
      extensions: 'Tay úp',
      pedicure: 'Chân',
      lashLift: 'Uốn mi',
      lashExtensions: 'Nối mi',
      other: 'Khác',
    },
    networks: {
      facebook: 'Facebook',
      instagram: 'Instagram',
      threads: 'Threads',
      tiktok: 'TikTok',
      zalo: 'Zalo',
      whatsapp: 'WhatsApp',
      sms: 'Tin nhắn SMS',
      phone: 'Gọi điện',
      other: 'Khác',
    },
    aiTitle: 'Điền bằng AI',
    addScreenshots: 'Thêm ảnh chụp màn hình',
    pasteScreenshot: 'Dán ảnh chụp',
    pasteNone: 'Không có ảnh để dán. Hãy sao chép ảnh chụp trước.',
    remove: 'Xóa ảnh',
    screenshotAlt: (n) => `Ảnh ${n}`,
    pasteChat: 'Dán đoạn chat',
    fillForm: 'Điền thông tin',
    reading: 'Đang đọc…',
    extractErrors: {
      'no-key': () => 'Hãy thêm khóa AI trong Cài đặt trước.',
      empty: () => 'Hãy thêm ảnh chụp hoặc dán đoạn chat trước.',
      offline: () => 'Không có kết nối mạng. Hãy thử lại khi có mạng.',
      'bad-key': (ai) => `Khóa API ${ai.label} không đúng. Hãy kiểm tra trong Cài đặt.`,
      'no-balance': (ai) => `Tài khoản ${ai.label} đã hết tiền. Hãy nạp thêm tại ${ai.keySite}.`,
      busy: (ai) => `${ai.label} đang bận. Hãy thử lại sau một phút.`,
      refused: () => 'AI không đọc được đoạn chat này. Hãy điền bằng tay.',
      'bad-response': () => 'AI trả lời không hợp lệ. Hãy thử lại hoặc điền bằng tay.',
      failed: () => 'Đã có lỗi. Hãy thử lại.',
    },
    failReasons: {
      'no-key': 'chưa có khóa',
      empty: 'chưa có đoạn chat',
      offline: 'không kết nối được',
      'bad-key': 'khóa không đúng',
      'no-balance': 'hết tiền',
      busy: 'đang bận',
      refused: 'từ chối đọc đoạn chat',
      'bad-response': 'trả lời không rõ',
      failed: 'lỗi không rõ',
    },
    backupUsed: (main, reason, backup) => `${main} không được (${reason}). ${backup} đã điền thay.`,
    backupFailed: (backup) => `AI dự phòng ${backup} cũng không được.`,
    aiSection: 'AI',
    mainAi: 'AI chính',
    mainAiHint: 'Nếu AI chính lỗi, AI còn lại sẽ làm thay khi đã có khóa.',
    apiKeys: 'Khóa API',
    apiKeyLabel: (ai) => `Khóa API ${ai}`,
    saveKey: 'Lưu khóa',
    keySaved: 'Đã lưu khóa ✓',
    getKey: (site) => `Lấy khóa tại ${site}`,
    keyHelp: {
      gemini: 'Khóa chỉ lưu trên điện thoại này. Khoảng 0,6¢ mỗi lần đọc.',
      deepseek: 'Khóa chỉ lưu trên điện thoại này. Khoảng 0,1¢ mỗi lần đọc.',
    },
    geminiKeyNote:
      'Với khóa Gemini miễn phí, Google có thể dùng đoạn chat và có người đọc. Hãy bật thanh toán cho khóa để tránh điều này.',
    language: 'Ngôn ngữ',
    appearance: 'Giao diện',
    themeAuto: 'Tự động',
    themeLight: 'Sáng',
    themeDark: 'Tối',
    backupSection: 'Sao lưu',
    backupHint:
      'Hãy tải bản sao lưu mỗi tuần. Lịch hẹn chỉ lưu trên điện thoại này.',
    noBackup: 'Chưa sao lưu lần nào',
    lastBackup: (date) => `Sao lưu gần nhất: ${date}`,
    downloadBackup: 'Tải bản sao lưu',
    restoreBackup: 'Khôi phục từ bản sao lưu',
    restoreConfirm: (n) =>
      `Khôi phục ${n} lịch hẹn từ bản sao lưu này? Lịch hẹn trùng ID sẽ bị thay thế.`,
    restoreResult: (a, u, s) => `Đã thêm ${a}, cập nhật ${u}, bỏ qua ${s}`,
    notBackup: 'Tệp này không phải bản sao lưu Béa.',
    icsPhone: 'SĐT',
    reminder: 'Nhắc lịch',
    locale: 'vi-VN',
  },
}
