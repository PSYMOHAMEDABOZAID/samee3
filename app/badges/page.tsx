'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Award, Lock } from 'lucide-react'
import { dayKey, loadReadingLog, type ReadingLog } from '@/lib/reading-log'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

export default function BadgesPage() {
  const [log, setLog] = useState<ReadingLog>({ days: {}, last: 1 })
  useEffect(() => setLog(loadReadingLog()), [])

  const stats = useMemo(() => {
    const pages = new Set<number>()
    Object.values(log.days).forEach((l) => l.forEach((p) => pages.add(p)))
    let streak = 0
    const d = new Date()
    if (!(log.days[dayKey(d)] || []).length) d.setDate(d.getDate() - 1)
    while ((log.days[dayKey(d)] || []).length) { streak++; d.setDate(d.getDate() - 1) }
    let best = 0, run = 0
    Object.keys(log.days).sort().forEach((k, i, arr) => {
      if (!(log.days[k] || []).length) return
      const prev = i > 0 ? new Date(arr[i - 1].replace(/-(\d)(?!\d)/g, '-0$1')) : null
      const cur = new Date(k.replace(/-(\d)(?!\d)/g, '-0$1'))
      run = prev && Math.round((cur.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1
      best = Math.max(best, run)
    })
    return { pages: pages.size, streak, best: Math.max(best, streak), days: Object.keys(log.days).filter((k) => (log.days[k] || []).length).length }
  }, [log])

  const badges = [
    { t: 'البداية', d: 'اقرأ أول صفحة', ok: stats.pages >= 1, p: `${Math.min(stats.pages, 1)}/1` },
    { t: 'عشر صفحات', d: 'اقرأ ١٠ صفحات مختلفة', ok: stats.pages >= 10, p: `${Math.min(stats.pages, 10)}/10` },
    { t: 'جزء كامل', d: 'اقرأ ٢٠ صفحة مختلفة', ok: stats.pages >= 20, p: `${Math.min(stats.pages, 20)}/20` },
    { t: 'خمسون صفحة', d: 'اقرأ ٥٠ صفحة مختلفة', ok: stats.pages >= 50, p: `${Math.min(stats.pages, 50)}/50` },
    { t: 'مئة صفحة', d: 'اقرأ ١٠٠ صفحة مختلفة', ok: stats.pages >= 100, p: `${Math.min(stats.pages, 100)}/100` },
    { t: 'نصف المصحف', d: 'اقرأ ٣٠٢ صفحة مختلفة', ok: stats.pages >= 302, p: `${Math.min(stats.pages, 302)}/302` },
    { t: 'ختمة كاملة', d: 'اقرأ ٦٠٤ صفحات مختلفة', ok: stats.pages >= 604, p: `${Math.min(stats.pages, 604)}/604` },
    { t: 'ثلاثة أيام', d: 'اقرأ ٣ أيام متتالية', ok: stats.best >= 3, p: `${Math.min(stats.best, 3)}/3` },
    { t: 'أسبوع', d: 'اقرأ ٧ أيام متتالية', ok: stats.best >= 7, p: `${Math.min(stats.best, 7)}/7` },
    { t: 'شهر', d: 'اقرأ ٣٠ يومًا متتاليًا', ok: stats.best >= 30, p: `${Math.min(stats.best, 30)}/30` },
  ]
  const won = badges.filter((b) => b.ok).length

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
      <h1 className="text-2xl font-bold text-[#234956]">إنجازاتي</h1>
      <p className="mt-1 text-sm text-[#5b6b70]">تتحسب من قراءتك في المصحف، وبتتخزن على جهازك فقط. {ar(won)} من {ar(badges.length)}.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {badges.map((b) => (
          <div key={b.t} className={`rounded-2xl border p-3 text-center ${b.ok ? 'border-[#c8963e] bg-[#fbf3e1]' : 'border-[#d9e4e8] bg-white opacity-70'}`}>
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-white">
              {b.ok ? <Award size={22} className="text-[#c8963e]" /> : <Lock size={18} className="text-[#8a979b]" />}
            </div>
            <div className="mt-2 font-bold text-[#234956]">{b.t}</div>
            <div className="mt-1 text-xs text-[#5b6b70]">{b.d}</div>
            {!b.ok && <div className="mt-1 text-xs font-bold text-[#8a6d2b]">{b.p.replace(/\d+/g, (m) => ar(Number(m)))}</div>}
          </div>
        ))}
      </div>
    </main>
  )
}
