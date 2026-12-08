'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { SURAH_NAMES_AR } from '@/lib/quran/Samee3DataAdapter'
import { TAJWEED_LEGEND, loadTajweedSurah, renderTajweed } from '@/lib/quran/tajweed'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

function Inner() {
  const router = useRouter()
  const params = useSearchParams()
  const raw = Number(params.get('surah') || '1')
  const surah = Number.isInteger(raw) && raw >= 1 && raw <= 114 ? raw : 1
  const [data, setData] = useState<Record<string, string> | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    setData(null); setFailed(false)
    void loadTajweedSurah(surah).then((d) => { if (!alive) return; if (d) setData(d); else setFailed(true) })
    return () => { alive = false }
  }, [surah])

  const keys = data ? Object.keys(data).map(Number).sort((a, b) => a - b) : []
  return (
    <main dir="rtl" className="mx-auto max-w-2xl px-4 pb-24 pt-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
      <h1 className="text-2xl font-bold text-[#234956]">القرآن بألوان التجويد</h1>
      <p className="mt-1 text-sm leading-7 text-[#5b6b70]">لرواية حفص عن عاصم. باقي الروايات ما فيهاش تلوين لأن مفيش بيانات تجويد مجانية موثوقة لها، ونفضّل ما نعرضش ألوان غلط.</p>
      <select
        value={surah}
        onChange={(e) => router.replace(`/tajweed?surah=${e.target.value}`)}
        className="mt-4 w-full rounded-xl border border-[#d9e4e8] bg-white px-3 py-3 text-base"
        aria-label="اختر السورة"
      >
        {SURAH_NAMES_AR.map((n, i) => <option key={i} value={i + 1}>{ar(i + 1)} · {n}</option>)}
      </select>
      <details className="mt-3 rounded-xl border border-[#d9e4e8] bg-[#f4f8f9] p-3">
        <summary className="cursor-pointer text-sm font-bold text-[#234956]">دليل الألوان</summary>
        <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {TAJWEED_LEGEND.map((r) => (
            <li key={r.label} className="flex items-center gap-2"><span style={{ background: r.color }} className="inline-block h-3 w-3 rounded-full" />{r.label}</li>
          ))}
        </ul>
      </details>
      <section className="mt-5 rounded-2xl border border-[#e7d5b0] bg-[#fffdf7] p-4">
        {surah !== 1 && surah !== 9 ? <p className="mb-3 text-center text-2xl" style={{ fontFamily: '"Amiri Quran", serif' }}>بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p> : null}
        {failed ? <p className="text-center text-sm text-red-700">تعذر تحميل السورة. جرّب مرة تانية.</p> : !data ? <p className="text-center text-sm text-[#839092]">جارٍ التحميل…</p> : (
          <p dir="rtl" style={{ fontFamily: '"Amiri Quran", serif', fontSize: 26, lineHeight: 2.5, textAlign: 'justify' }}>
            {keys.map((k) => (<span key={k}>{renderTajweed(data[String(k)])} <span style={{ color: '#98723c', fontSize: 20 }}>﴿{ar(k)}﴾</span> </span>))}
          </p>
        )}
      </section>
    </main>
  )
}

export default function TajweedPage() {
  return <Suspense fallback={null}><Inner /></Suspense>
}
