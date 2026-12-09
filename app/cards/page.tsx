'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, Check, GraduationCap, RefreshCw } from 'lucide-react'
import { SUNNI_LIBRARY_BOOKS } from '@/lib/islamic/sunniLibrary'
import { MOTAFAG_HADITHS } from '@/lib/motafaq-hadiths'

type Hadith = { idInBook: number; arabic: string; title?: string; source?: string }
type Collection = { id: string; name: string }

const COLLECTIONS: Collection[] = [
  { id: 'motafaq', name: 'المتفق عليه' },
  { id: 'nawawi40', name: 'الأربعون النووية' },
  { id: 'qudsi40', name: 'الأربعون القدسية' },
  { id: 'shahwaliullah40', name: 'أربعون شاه ولي الله' },
]

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
const memKey = (id: string) => `samee3_cards_mem_${id}`
const cacheKey = (id: string) => `samee3_cards_cache_${id}`

function readMem(id: string): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(memKey(id)) || '[]')
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : []
  } catch { return [] }
}

export default function CardsPage() {
  const [tab, setTab] = useState<string>('motafaq')
  const [hadiths, setHadiths] = useState<Hadith[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [index, setIndex] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [mem, setMem] = useState<number[]>([])

  const load = useCallback(async (id: string) => {
    setLoading(true); setError(''); setIndex(0); setHidden(false)
    setMem(readMem(id))
    if (id === 'motafaq') {
      setHadiths(MOTAFAG_HADITHS)
      setLoading(false)
      return
    }
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey(id)) || 'null')
      if (cached && Array.isArray(cached) && cached.length) setHadiths(cached)
    } catch { /* ignore */ }
    try {
      const res = await fetch(`/api/hadith/${id}/chapter/0`)
      const data = await res.json()
      const list: Hadith[] = (data?.hadiths || [])
        .filter((h: { arabic?: string }) => typeof h?.arabic === 'string' && h.arabic.length > 10)
        .map((h: { idInBook: number; arabic: string }) => ({ idInBook: h.idInBook, arabic: h.arabic }))
      if (!list.length) throw new Error('empty')
      setHadiths(list)
      try { localStorage.setItem(cacheKey(id), JSON.stringify(list)) } catch { /* ignore */ }
    } catch {
      setHadiths((prev) => {
        if (!prev.length) setError('تعذّر تحميل الأحاديث. تحقّق من الاتصال — أول تحميل يحتاج إنترنت، وبعدها تشتغل دون اتصال.')
        return prev
      })
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (tab !== 'books') void load(tab)
  }, [tab, load])

  const current = hadiths[index]
  const memorized = current ? mem.includes(current.idInBook) : false

  function toggleMem() {
    if (!current) return
    const next = memorized ? mem.filter((n) => n !== current.idInBook) : [...mem, current.idInBook]
    setMem(next)
    try { localStorage.setItem(memKey(tab), JSON.stringify(next)) } catch { /* ignore */ }
  }

  function go(delta: number) {
    setHidden(false)
    setIndex((i) => Math.min(hadiths.length - 1, Math.max(0, i + delta)))
  }

  return (
    <main dir="rtl" className="min-h-screen bg-mushaf-paper px-4 pb-32 pt-6">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-mushaf-teal"><ArrowRight size={18} aria-hidden="true" />الرئيسية</Link>
        <h1 className="mt-5 text-2xl font-black text-mushaf-dark">بطاقات الحفظ والملخصات</h1>
        <p className="mt-1 text-sm text-gray-500">احفظ المتون بطاقة بطاقة، وراجع ملخصات كتب المكتبة. تقدّمك محفوظ على جهازك فقط.</p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {COLLECTIONS.map((c) => (
            <button key={c.id} type="button" onClick={() => setTab(c.id)} className={`rounded-2xl px-3 py-2.5 text-xs font-black transition ${tab === c.id ? 'bg-mushaf-teal text-white shadow-md' : 'bg-white text-mushaf-dark'}`}>{c.name}</button>
          ))}
          <button type="button" onClick={() => setTab('books')} className={`rounded-2xl px-3 py-2.5 text-xs font-black transition ${tab === 'books' ? 'bg-mushaf-teal text-white shadow-md' : 'bg-white text-mushaf-dark'}`}>ملخصات الكتب</button>
        </div>

        {tab === 'books' ? (
          <div className="mt-5 grid gap-3">
            {SUNNI_LIBRARY_BOOKS.map((book) => (
              <div key={book.id} className="rounded-3xl border border-mushaf-border/30 bg-white p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-mushaf-paper text-mushaf-gold"><BookOpen size={20} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-mushaf-dark">{book.title}</p>
                    <p className="mt-0.5 text-xs text-gray-400">{book.author} · {book.level}</p>
                    <p className="mt-2 text-sm leading-7 text-gray-600">{book.description}</p>
                    <Link href={`/islamic-library/book/${book.id}`} className="mt-3 inline-flex items-center gap-1 rounded-xl bg-mushaf-paper px-4 py-2 text-xs font-bold text-mushaf-teal">صفحة الكتاب في المكتبة</Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <div className="rounded-2xl bg-white p-3 text-center text-xs font-black text-mushaf-teal shadow-sm">
              حفظت {ar(mem.length)} من {ar(hadiths.length || 42)}
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-mushaf-paper">
                <div className="h-full rounded-full bg-mushaf-gold transition-all" style={{ width: `${hadiths.length ? (mem.length / hadiths.length) * 100 : 0}%` }} />
              </div>
            </div>

            {error && <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-sm font-bold text-amber-800">{error}<button type="button" onClick={() => void load(tab)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-mushaf-teal px-4 py-2 text-white"><RefreshCw size={15} />إعادة المحاولة</button></div>}

            {!error && (loading && !hadiths.length ? (
              <p className="mt-8 text-center text-sm font-bold text-mushaf-teal">جاري تحميل البطاقات...</p>
            ) : current ? (
              <>
                <div className="mt-4 w-full rounded-3xl border border-mushaf-border/30 bg-white p-6 text-center shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-black text-mushaf-gold">
                      {current.source || <>الحديث {ar(current.idInBook)}</>} {memorized && '· حفظته ✓'}
                    </p>
                    <button type="button" onClick={() => setHidden((h) => !h)} className="rounded-xl bg-mushaf-paper px-3 py-1.5 text-[11px] font-bold text-mushaf-teal">
                      {hidden ? 'أظهر النص' : 'إخفاء النص للتسميع'}
                    </button>
                  </div>
                  {hidden ? (
                    <p className="my-8 text-sm font-bold text-gray-400">النص مخفي — سمّعه من حفظك، ثم اضغط «أظهر النص» للمراجعة.</p>
                  ) : (
                    <>
                      {current.title && <p className="mt-4 text-sm font-black text-mushaf-teal">{current.title}</p>}
                      <p dir="rtl" className="mt-3 text-xl leading-[2.4] text-mushaf-dark" style={{ fontFamily: '"Amiri Quran", serif', wordSpacing: 0, textRendering: 'optimizeLegibility' }}>{current.arabic}</p>
                    </>
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => go(1)} disabled={index >= hadiths.length - 1} className="flex-1 rounded-2xl bg-mushaf-teal px-4 py-3 text-sm font-bold text-white disabled:opacity-40">التالي</button>
                  <button type="button" onClick={toggleMem} className={`flex-1 rounded-2xl px-4 py-3 text-sm font-bold ${memorized ? 'bg-emerald-600 text-white' : 'bg-mushaf-gold text-white'}`}>
                    {memorized ? <span className="inline-flex items-center gap-1"><Check size={15} />حفظته</span> : 'حفظته ✓'}
                  </button>
                  <button type="button" onClick={() => go(-1)} disabled={index === 0} className="flex-1 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-mushaf-teal disabled:opacity-40">السابق</button>
                </div>
              </>
            ) : null)}
          </div>
        )}

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] text-gray-400"><GraduationCap size={14} />الأحاديث من مصدر الفرقان عبر مكتبة سميع، وتُحفظ على جهازك بعد أول تحميل.</p>
      </div>
    </main>
  )
}
