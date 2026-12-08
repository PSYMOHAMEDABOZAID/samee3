'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Palette } from 'lucide-react'
import { loadTajweedSurah, renderTajweed } from '@/lib/quran/tajweed'

/** تلوين التجويد للآية المحددة. حفص فقط؛ باقي الروايات لها رسالة صريحة بدل ألوان غير دقيقة. */
export default function TajweedAyah({ surah, ayah, riwaya, page }: { surah: number; ayah: number; riwaya: string; page?: number }) {
  const [html, setHtml] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    setHtml(''); setOpen(false)
    if (riwaya !== 'hafs') return
    void loadTajweedSurah(surah).then((d) => { if (alive && d) setHtml(d[String(ayah)] || '') })
    return () => { alive = false }
  }, [surah, ayah, riwaya])

  const box = { margin: '14px 0', borderRadius: 16, border: '1px solid #d9e4e8', background: '#f4f8f9', padding: 12 } as const
  if (riwaya !== 'hafs') {
    return (
      <div style={box}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#234956', fontSize: 14 }}><Palette size={18} /> تلوين التجويد</div>
        <p style={{ marginTop: 6, fontSize: 12.5, lineHeight: 1.9, color: '#5b6b70' }}>
          ألوان التجويد متاحة حاليًا لرواية حفص فقط. لا توجد بيانات تجويد مجانية موثوقة لهذه الرواية، وبدل ما نعرض ألوان غير دقيقة تركناها بدون تلوين.
        </p>
      </div>
    )
  }
  if (!html) return null
  return (
    <div style={box}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8, fontWeight: 700, color: '#234956', fontSize: 14 }}>
        <Palette size={18} /> الآية بألوان التجويد
        <span style={{ marginInlineStart: 'auto', fontSize: 12, fontWeight: 500 }}>{open ? 'إخفاء' : 'عرض'}</span>
      </button>
      {open ? (
        <div>
          <p dir="rtl" style={{ fontFamily: '"Amiri Quran", serif', fontSize: 26, lineHeight: 2.3, marginTop: 10, color: '#1b2b30' }}>{renderTajweed(html)}</p>
          <Link href={`/tajweed?page=${page || 1}`} style={{ fontSize: 12.5, color: '#234956', textDecoration: 'underline' }}>افتح الصفحة كاملة بألوان التجويد</Link>
        </div>
      ) : null}
    </div>
  )
}
