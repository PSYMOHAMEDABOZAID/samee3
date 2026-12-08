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

const TOKEN = /<tajweed class=(\w+)>([^<]*)<\/tajweed>|<span class=end>[^<]*<\/span>|([^<]+)/g

/** يحوّل نص quran.com الملوّن إلى عناصر React دون HTML خام. */
export function renderTajweed(html: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let i = 0
  for (const m of html.matchAll(TOKEN)) {
    if (m[1]) {
      const rule = TAJWEED_RULES[m[1]]
      nodes.push(
        <span key={i++} style={rule ? { color: rule.color } : undefined} title={rule?.label}>{m[2]}</span>,
      )
    } else if (m[3]) nodes.push(m[3])
  }
  return nodes
}

const cache = new Map<number, Record<string, string> | null>()
export async function loadTajweedSurah(surah: number): Promise<Record<string, string> | null> {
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
  type Frame = { color?: string; label?: string; kids: ReactNode[] }
  const root: Frame = { kids: [] }
  const stack: Frame[] = [root]
  let key = 0
  for (const m of word.matchAll(/<rule class=([\w-]+)>|<\/rule>|([^<]+)/g)) {
    if (m[1]) {
      const rule = TAJWEED_RULES[m[1]]
      stack.push({ color: rule?.color, label: rule?.label, kids: [] })
    } else if (m[2]) {
      stack[stack.length - 1].kids.push(m[2])
    } else if (stack.length > 1) {
      const f = stack.pop() as Frame
      stack[stack.length - 1].kids.push(<span key={key++} style={f.color ? { color: f.color } : undefined}>{f.kids}</span>)
    }
  }
  while (stack.length > 1) {
    const f = stack.pop() as Frame
    stack[stack.length - 1].kids.push(<span key={key++} style={f.color ? { color: f.color } : undefined}>{f.kids}</span>)
  }
  return root.kids
}

const pageCache = new Map<number, TajweedPage>()
export type TajweedPage = { p: number; l: Record<string, string[]>; s: [number, number][] }
export async function loadTajweedPage(page: number): Promise<TajweedPage | null> {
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
