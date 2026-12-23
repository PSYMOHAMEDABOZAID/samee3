'use client'

import { useEffect, useState } from 'react'
import { ScrollText } from 'lucide-react'

const cache = new Map<number, Record<string, string[]> | null>()

/** السور التي لها ملف أسباب نزول فعليًا في public/data/asbab — غيرها لا يُطلب أصلًا حتى لا يحدث 404. */
const AVAILABLE_SURAHS = new Set([
  2, 3, 4, 5, 6, 7, 8, 9, 13, 16, 17, 18, 19, 21, 22, 24, 25, 28, 29, 31,
  33, 36, 38, 39, 41, 43, 44, 46, 47, 48, 49, 54, 58, 59, 60, 61, 62, 63,
  64, 66, 72, 74, 75, 80, 92, 93, 96, 108, 111, 112,
])

async function loadSurah(surah: number): Promise<Record<string, string[]> | null> {
  if (!AVAILABLE_SURAHS.has(surah)) return null
  if (cache.has(surah)) return cache.get(surah) || null
  try {
    const res = await fetch(`/data/asbab/${String(surah).padStart(3, '0')}.json`)
    if (!res.ok) { cache.set(surah, null); return null }
    const data = (await res.json()) as Record<string, string[]>
    cache.set(surah, data)
    return data
  } catch {
    return null
  }
}

/** سبب النزول: من كتاب «صحيح أسباب النزول» (إبراهيم العلي)، يظهر فقط للآيات التي لها سبب صحيح. */
export default function AsbabNuzul({ surah, ayahs }: { surah: number; ayahs: number[] }) {
  const [items, setItems] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const key = ayahs.join(',')

  useEffect(() => {
    let alive = true
    setOpen(false)
    setItems([])
    void loadSurah(surah).then((data) => {
      if (!alive || !data) return
      const found: string[] = []
      for (const n of key.split(',')) for (const t of data[n] || []) if (!found.includes(t)) found.push(t)
      setItems(found)
    })
    return () => { alive = false }
  }, [surah, key])

  if (!items.length) return null
  return (
    <div className="samee3-asbab" style={{ margin: '14px 0', borderRadius: 16, border: '1px solid #e7d5b0', background: '#fbf6ea', padding: 12 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8, fontWeight: 700, color: '#6f5320', fontSize: 14 }}
        aria-expanded={open}
      >
        <ScrollText size={18} /> سبب نزول هذه الآية
        <span style={{ marginInlineStart: 'auto', fontSize: 12, fontWeight: 500 }}>{open ? 'إخفاء' : 'عرض'}</span>
      </button>
      {open ? (
        <div dir="rtl" style={{ marginTop: 10, fontSize: 14, lineHeight: 2, color: '#3b3a36', maxHeight: 260, overflowY: 'auto' }}>
          {items.map((t, i) => (
            <p key={i} style={{ whiteSpace: 'pre-wrap', margin: i ? '12px 0 0' : 0 }}>{t}</p>
          ))}
          <small style={{ display: 'block', marginTop: 10, color: '#8a7a55', fontSize: 11 }}>المصدر: «صحيح أسباب النزول، دراسة حديثية» لإبراهيم محمد العلي</small>
        </div>
      ) : null}
    </div>
  )
}
