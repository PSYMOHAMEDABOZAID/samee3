'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Share2 } from 'lucide-react'
import { dayKey, loadReadingLog, type ReadingLog } from '@/lib/reading-log'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

export default function ReportPage() {
  const [log, setLog] = useState<ReadingLog>({ days: {}, last: 1 })
  useEffect(() => setLog(loadReadingLog()), [])

  const week = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (6 - i))
      return { name: DAYS[d.getDay()], pages: (log.days[dayKey(d)] || []).length }
    })
  }, [log])

  const total = week.reduce((s, d) => s + d.pages, 0)
  const active = week.filter((d) => d.pages > 0).length
  const best = week.reduce((a, b) => (b.pages > a.pages ? b : a), week[0])
  const max = Math.max(1, ...week.map((d) => d.pages))
  const text = `تقريري الأسبوعي في سميع: قرأت ${ar(total)} صفحة في ${ar(active)} أيام من ٧.`

  async function share() {
    try {
      if (navigator.share) await navigator.share({ text, url: window.location.origin })
      else await navigator.clipboard.writeText(text)
    } catch {}
  }

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
      <h1 className="text-2xl font-bold text-[#234956]">تقريري الأسبوعي</h1>
      <p className="mt-1 text-sm text-[#5b6b70]">آخر ٧ أيام من قراءتك في المصحف. محفوظ على جهازك فقط.</p>

      <section className="mt-4 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl border border-[#d9e4e8] bg-white p-4"><div className="text-3xl font-bold text-[#234956]">{ar(total)}</div><div className="text-sm text-[#5b6b70]">صفحة</div></div>
        <div className="rounded-2xl border border-[#d9e4e8] bg-white p-4"><div className="text-3xl font-bold text-[#234956]">{ar(active)}<span className="text-lg font-normal"> / ٧</span></div><div className="text-sm text-[#5b6b70]">أيام قرأت فيها</div></div>
      </section>

      <section className="mt-3 rounded-2xl border border-[#d9e4e8] bg-white p-4">
        <div className="flex h-28 items-end gap-2">
          {week.map((d, i) => (
            <div key={i} className="flex flex-1 flex-col items-center justify-end">
              <div className="mb-1 text-xs text-[#5b6b70]">{d.pages ? ar(d.pages) : ''}</div>
              <div className="w-full rounded-t-md bg-[#c8963e]" style={{ height: `${Math.max(d.pages ? 8 : 3, (d.pages / max) * 80)}px`, opacity: d.pages ? 1 : 0.25 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-2">{week.map((d, i) => <div key={i} className="flex-1 text-center text-[10px] text-[#5b6b70]">{d.name}</div>)}</div>
      </section>

      <p className="mt-3 text-sm text-[#234956]">
        {total === 0 ? 'لسه ما قرأتش الأسبوع ده. صفحة واحدة النهارده بداية حلوة.' : `أكتر يوم قرأت فيه: ${best.name} (${ar(best.pages)} صفحة). بارك الله فيك.`}
      </p>
      <button type="button" onClick={share} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#234956] px-5 py-3 font-bold text-white"><Share2 size={17} /> شارك تقريري</button>
    </main>
  )
}
