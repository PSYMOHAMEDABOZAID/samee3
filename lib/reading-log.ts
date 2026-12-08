/** سجل قراءة محلي: الصفحات اللي اتقرأت كل يوم (صفحة تتحسب بعد ٨ ثواني فتحها). */
const KEY = 'samee3_reading_log_v1'
export type ReadingLog = { days: Record<string, number[]>; last: number }

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function loadReadingLog(): ReadingLog {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { days: v.days && typeof v.days === 'object' ? v.days : {}, last: Number(v.last) || 1 }
  } catch { return { days: {}, last: 1 } }
}

export function markPageRead(page: number) {
  if (!Number.isInteger(page) || page < 1 || page > 604) return
  try {
    const log = loadReadingLog()
    const k = dayKey()
    const list = log.days[k] || []
    if (!list.includes(page)) list.push(page)
    log.days[k] = list
    log.last = page
    localStorage.setItem(KEY, JSON.stringify(log))
  } catch { /* ignore */ }
}
