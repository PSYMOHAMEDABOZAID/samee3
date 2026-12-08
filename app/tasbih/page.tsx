'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, RotateCcw } from 'lucide-react'

const STORE = 'samee3_tasbih_v1'
const PHRASES = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'اللهم صل على محمد']
const TARGETS = [33, 100, 1000]
const digits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }

type State = { phrase: number; target: number; count: number; day: string; total: number }
const fresh = (): State => ({ phrase: 0, target: 33, count: 0, day: today(), total: 0 })

export default function TasbihPage() {
  const [s, setS] = useState<State>(fresh)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(STORE) || '{}')
      const base = fresh()
      const loaded = { ...base, ...v }
      if (loaded.day !== base.day) loaded.total = 0
      loaded.day = base.day
      setS(loaded)
    } catch { /* ignore */ }
    setReady(true)
  }, [])
  useEffect(() => { if (ready) try { localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* ignore */ } }, [s, ready])

  const tap = () => {
    setS((p) => {
      const count = p.count + 1
      const done = count >= p.target
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(done ? [60, 40, 60] : 15)
      return { ...p, count: done ? 0 : count, total: p.total + 1 }
    })
  }
  const pct = Math.min(100, Math.round((s.count / s.target) * 100))
  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6 text-center">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
      <h1 className="text-2xl font-bold text-[#234956]">المسبحة</h1>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {PHRASES.map((p, i) => (
          <button key={p} type="button" onClick={() => setS({ ...s, phrase: i, count: 0 })}
            className={`rounded-full border px-3 py-2 text-sm ${s.phrase === i ? 'border-[#234956] bg-[#234956] text-white' : 'border-[#d9e4e8] bg-white text-[#234956]'}`}>{p}</button>
        ))}
      </div>
      <p className="mt-6 text-3xl" style={{ fontFamily: '"Amiri Quran", serif' }}>{PHRASES[s.phrase]}</p>
      <button type="button" onClick={tap} aria-label="سبّح"
        className="relative mx-auto mt-5 flex h-56 w-56 select-none items-center justify-center rounded-full text-white shadow-xl active:scale-95"
        style={{ background: `conic-gradient(#c8963e ${pct * 3.6}deg, #234956 0deg)`, touchAction: 'manipulation', transition: 'transform .08s' }}>
        <span className="flex h-44 w-44 items-center justify-center rounded-full bg-[#234956] text-6xl font-bold">{digits(s.count)}</span>
      </button>
      <p className="mt-3 text-sm text-[#5b6b70]">من {digits(s.target)} · إجمالي اليوم {digits(s.total)}</p>
      <div className="mt-4 flex justify-center gap-2">
        {TARGETS.map((t) => (
          <button key={t} type="button" onClick={() => setS({ ...s, target: t, count: 0 })}
            className={`rounded-xl border px-4 py-2 text-sm ${s.target === t ? 'border-[#c8963e] bg-[#fbf6ea] font-bold' : 'border-[#d9e4e8] bg-white'}`}>{digits(t)}</button>
        ))}
      </div>
      <button type="button" onClick={() => setS({ ...s, count: 0 })} className="mx-auto mt-5 inline-flex items-center gap-1 text-sm text-[#5b6b70]"><RotateCcw size={15} /> تصفير العدّاد</button>
    </main>
  )
}
