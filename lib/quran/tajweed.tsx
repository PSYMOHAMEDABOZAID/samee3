import type { ReactNode } from 'react'

/** ألوان أحكام التجويد لرواية حفص عن عاصم (البيانات: quran.com / quran-tajweed). */
export const TAJWEED_RULES: Record<string, { label: string; color: string }> = {
  ham_wasl: { label: 'همزة وصل', color: '#8a8f98' },
  slnt: { label: 'حرف لا يُنطق', color: '#8a8f98' },
  laam_shamsiyah: { label: 'لام شمسية', color: '#8a8f98' },
  madda_normal: { label: 'مد طبيعي', color: '#c2680a' },
  madda_permissible: { label: 'مد جائز (٢ أو ٤ أو ٦)', color: '#e08a00' },
  madda_obligatory_mottasel: { label: 'مد واجب متصل', color: '#d32f2f' },
  madda_obligatory_monfasel: { label: 'مد جائز منفصل', color: '#e0572b' },
  madda_obligatory: { label: 'مد واجب متصل / منفصل', color: '#d32f2f' },
  madda_necessary: { label: 'مد لازم (٦ حركات)', color: '#8e1b1b' },
  qalaqah: { label: 'قلقلة', color: '#1d5fd1' },
  ikhafa: { label: 'إخفاء', color: '#d6249f' },
  ikhafa_shafawi: { label: 'إخفاء شفوي', color: '#d6249f' },
  idgham_ghunnah: { label: 'إدغام بغنة', color: '#1f9d55' },
  idgham_wo_ghunnah: { label: 'إدغام بلا غنة', color: '#6aa31a' },
  idgham_shafawi: { label: 'إدغام شفوي', color: '#1f9d55' },
  idgham_mutajanisayn: { label: 'إدغام متجانسين', color: '#0f8f86' },
  idgham_mutaqaribayn: { label: 'إدغام متقاربين', color: '#0f8f86' },
  iqlab: { label: 'إقلاب', color: '#7b3fd0' },
  ghunnah: { label: 'غنة (حركتان)', color: '#0b86c7' },
}

export const TAJWEED_LEGEND: { label: string; color: string }[] = (() => {
  const seen = new Set<string>()
  const out: { label: string; color: string }[] = []
  for (const r of Object.values(TAJWEED_RULES)) {
    const key = r.label
    if (seen.has(key)) continue
    seen.add(key)
    out.push(r)
  }
  return out
})()


/**
 * تقسيم الكلمة إلى spans ملوّنة يكسر اتصال الحروف العربية في بعض المتصفحات.
 * نضيف ZWJ عند الحد فقط إذا كان الحرف قبل الحد يتصل بما بعده والحرف بعده
 * يقبل الاتصال، فيبقى الشكل متصلًا دون تغيير الحروف نفسها.
 */
const NON_JOINING_AFTER = new Set([...'اأإآدذرزوؤةىٰ'])
const MARKS = /[\u064b-\u065f\u0670\u06d6-\u06ed]/
function baseLetters(text: string): string[] {
  return [...text].filter((ch) => !MARKS.test(ch))
}
export function joinAcrossSpans(prev: string, next: string): boolean {
  const a = baseLetters(prev).pop()
  const b = baseLetters(next)[0]
  if (!a || !b) return false
  if (!/[\u0621-\u064a\u0671-\u06d3]/.test(a) || !/[\u0621-\u064a\u0671-\u06d3]/.test(b)) return false
  return !NON_JOINING_AFTER.has(a) && b !== 'ء'
}
const ZWJ = '\u200d'

const TOKEN = /<tajweed class=(\w+)>([^<]*)<\/tajweed>|<span class=end>[^<]*<\/span>|([^<]+)/g

/** يحوّل نص quran.com الملوّن إلى عناصر React دون HTML خام. */
export function renderTajweed(html: string): ReactNode[] {
  const segments: { text: string; rule?: string }[] = []
  for (const m of html.matchAll(TOKEN)) {
    if (m[1]) segments.push({ text: m[2], rule: m[1] })
    else if (m[3]) segments.push({ text: m[3] })
  }
  return segments.map((segment, i) => {
    const next = segments[i + 1]
    const text = next && joinAcrossSpans(segment.text, next.text) ? segment.text + ZWJ : segment.text
    const prev = segments[i - 1]
    const joined = prev && joinAcrossSpans(prev.text, segment.text) ? ZWJ + text : text
    if (!segment.rule) return joined
    const rule = TAJWEED_RULES[segment.rule]
    return (
      <span key={i} style={rule ? { color: rule.color } : undefined} title={rule?.label}>{joined}</span>
    )
  })
}

const cache = new Map<number, Record<string, string> | null>()
export async function loadTajweedSurah(surah: number): Promise<Record<string, string> | null> {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return null
  if (cache.has(surah)) return cache.get(surah) || null
  try {
    const res = await fetch(`/data/tajweed/${String(surah).padStart(3, '0')}.json`)
    if (!res.ok) return null
    const data = (await res.json()) as Record<string, string>
    cache.set(surah, data)
    return data
  } catch {
    return null
  }
}

/** يحوّل كلمة بصيغة <rule class=..> (قد تكون متداخلة) إلى عناصر React بدون HTML خام. */
export function renderRuleWord(word: string): ReactNode[] {
  const segments: { text: string; color?: string }[] = []
  const stack: (string | undefined)[] = []
  for (const m of word.matchAll(/<rule class=([\w-]+)>|<\/rule>|([^<]+)/g)) {
    if (m[1]) stack.push(TAJWEED_RULES[m[1]]?.color)
    else if (m[2]) segments.push({ text: m[2], color: stack[stack.length - 1] })
    else if (stack.length) stack.pop()
  }
  return segments.map((segment, i) => {
    const prev = segments[i - 1]
    const next = segments[i + 1]
    let text = segment.text
    if (prev && joinAcrossSpans(prev.text, text)) text = ZWJ + text
    if (next && joinAcrossSpans(segment.text, next.text)) text += ZWJ
    return segment.color
      ? <span key={i} style={{ color: segment.color }}>{text}</span>
      : text
  })
}

const pageCache = new Map<number, TajweedPage>()
export type TajweedPage = { p: number; l: Record<string, string[]>; s: [number, number][] }
export async function loadTajweedPage(page: number): Promise<TajweedPage | null> {
  if (!Number.isInteger(page) || page < 1 || page > 604) return null
  if (pageCache.has(page)) return pageCache.get(page) || null
  try {
    const res = await fetch(`/data/tajweed-pages/${String(page).padStart(3, '0')}.json`)
    if (!res.ok) return null
    const data = (await res.json()) as TajweedPage
    pageCache.set(page, data)
    return data
  } catch {
    return null
  }
}
