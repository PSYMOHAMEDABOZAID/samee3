'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { SURAH_NAMES_AR } from '@/lib/quran/Samee3DataAdapter'
import { SURAH_START_PAGES } from '@/lib/quran/surah-pages'
import { HAFS_JUZ_RANGES } from '@/lib/quran/juz-boundaries'
import { TAJWEED_LEGEND, loadTajweedPage, renderRuleWord, type TajweedPage } from '@/lib/quran/tajweed'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ'

function surahOfPage(page: number) {
  let s = 1
  for (let i = 0; i < SURAH_START_PAGES.length; i++) if (SURAH_START_PAGES[i] <= page) s = i + 1
  return s
}

type Row = { kind: 'header'; surah: number } | { kind: 'basmala' } | { kind: 'text'; words: string[]; center: boolean } | { kind: 'empty' }

function buildRows(data: TajweedPage): Row[] {
  const max = data.p <= 2 ? 8 : 15
  const rows: Row[] = Array.from({ length: max }, () => ({ kind: 'empty' }))
  for (const [k, words] of Object.entries(data.l)) rows[Number(k) - 1] = { kind: 'text', words, center: false }
  for (const [surah, line] of data.s) {
    const i = line - 1
    if (surah === 1 || surah === 9) { if (i - 1 >= 0) rows[i - 1] = { kind: 'header', surah } }
    else {
      if (i - 1 >= 0) rows[i - 1] = { kind: 'basmala' }
      if (i - 2 >= 0) rows[i - 2] = { kind: 'header', surah }
    }
  }
  // السطر الأخير في السورة يتوسّط بدل التمدد
  rows.forEach((r, i) => {
    const next = rows[i + 1]
    if (r.kind === 'text' && next && (next.kind === 'header')) r.center = true
  })
  return rows
}

function Inner() {
  const router = useRouter()
  const params = useSearchParams()
  const raw = Number(params.get('page') || '1')
  const page = Number.isInteger(raw) && raw >= 1 && raw <= 604 ? raw : 1
  const [data, setData] = useState<TajweedPage | null>(null)
  const [failed, setFailed] = useState(false)
  const touch = useRef<number | null>(null)

  const go = useCallback((p: number) => {
    if (p < 1 || p > 604) return
    router.replace(`/tajweed?page=${p}`, { scroll: false })
  }, [router])

  useEffect(() => {
    let alive = true
    setFailed(false)
    void loadTajweedPage(page).then((d) => { if (!alive) return; if (d) setData(d); else setFailed(true) })
    if (page < 604) void loadTajweedPage(page + 1)
    if (page > 1) void loadTajweedPage(page - 1)
    return () => { alive = false }
  }, [page])

  const rows = data && data.p === page ? buildRows(data) : null
  const surah = surahOfPage(page)
  // حدود الأجزاء الحقيقية في مصحف المدينة (٦٠٤ صفحات)، لا تقريب حسابي
  const juz = HAFS_JUZ_RANGES.reduce((current, range) => (range.page <= page ? range.number : current), 1)

  return (
    <main dir="rtl" className="mx-auto max-w-md px-3 pb-24 pt-4"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        if (touch.current === null) return
        const dx = e.changedTouches[0].clientX - touch.current
        touch.current = null
        if (Math.abs(dx) > 60) go(dx > 0 ? page + 1 : page - 1)
      }}>
      <div className="flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
        <Link href={`/mushaf?riwaya=hafs&page=${page}`} className="text-sm text-[#234956] underline">افتح صفحة المصحف العادي</Link>
      </div>
      <h1 className="mt-2 text-lg font-bold text-[#234956]">المصحف بألوان التجويد · رواية حفص</h1>
      <div className="mt-2 flex gap-2">
        <select value={surah} onChange={(e) => go(SURAH_START_PAGES[Number(e.target.value) - 1])}
          className="min-w-0 flex-1 rounded-xl border border-[#d9e4e8] bg-white px-3 py-2 text-sm" aria-label="السورة">
          {SURAH_NAMES_AR.map((n, i) => <option key={i} value={i + 1}>{ar(i + 1)} · {n}</option>)}
        </select>
        <input type="number" min={1} max={604} value={page} onChange={(e) => go(Number(e.target.value))}
          className="w-20 rounded-xl border border-[#d9e4e8] bg-white px-2 py-2 text-center text-sm" aria-label="رقم الصفحة" />
      </div>
      <details className="mt-2 rounded-xl border border-[#d9e4e8] bg-[#f4f8f9] p-3">
        <summary className="cursor-pointer text-sm font-bold text-[#234956]">دليل الألوان</summary>
        <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {TAJWEED_LEGEND.map((r) => (<li key={r.label} className="flex items-center gap-2"><span style={{ background: r.color }} className="inline-block h-3 w-3 rounded-full" />{r.label}</li>))}
        </ul>
      </details>

      <div className="mt-3 rounded-lg border border-[#e7d5b0] bg-[#fffdf7] p-3 shadow-sm" style={{ containerType: 'inline-size' }}>
        <div className="mb-1 flex justify-between text-xs text-[#98723c]"><span>{SURAH_NAMES_AR[surah - 1]}</span><span>الجزء {ar(juz)}</span></div>
        {failed ? <p className="py-20 text-center text-sm text-red-700">تعذر تحميل الصفحة. جرّب مرة تانية.</p> : !rows ? <p className="py-20 text-center text-sm text-[#839092]">جارٍ التحميل…</p> : (
          <div style={{ display: 'grid', gridTemplateRows: `repeat(${rows.length}, 1fr)`, height: rows.length === 8 ? '118cqw' : '150cqw', fontFamily: '"Amiri Quran", serif', color: '#1b2b30' }}>
            {rows.map((r, i) => {
              if (r.kind === 'empty') return <div key={i} />
              if (r.kind === 'header') return (
                <div key={i} className="flex items-center justify-center" style={{ fontSize: '5cqw' }}>
                  <div className="w-full rounded border border-[#98723c] bg-[#f6ecd5] py-[0.2em] text-center font-bold text-[#6f5320]">سورة {SURAH_NAMES_AR[r.surah - 1]}</div>
                </div>)
              if (r.kind === 'basmala') return <div key={i} className="flex items-center justify-center" style={{ fontSize: '5.2cqw' }}>{BASMALA}</div>
              return (
                <div key={i} className="flex items-center" style={{ fontSize: '5.3cqw', justifyContent: r.center ? 'center' : 'space-between', gap: r.center ? '0.4em' : 0, whiteSpace: 'nowrap' }}>
                  {r.words.map((w, j) => w.startsWith('E') && /^E\d+$/.test(w)
                    ? <span key={j} style={{ color: '#98723c', fontSize: '0.8em' }}>﴿{ar(Number(w.slice(1)))}﴾</span>
                    : <span key={j}>{renderRuleWord(w)}</span>)}
                </div>)
            })}
          </div>
        )}
        <div className="mt-1 text-center text-xs text-[#98723c]">{ar(page)}</div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={() => go(page + 1)} disabled={page >= 604} className="inline-flex items-center gap-1 rounded-xl bg-[#234956] px-4 py-3 text-sm font-bold text-white disabled:opacity-40"><ChevronRight size={18} /> الصفحة التالية</button>
        <span className="text-xs text-[#839092]">اسحب لقلب الصفحة</span>
        <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} className="inline-flex items-center gap-1 rounded-xl border border-[#234956] px-4 py-3 text-sm font-bold text-[#234956] disabled:opacity-40">السابقة <ChevronLeft size={18} /></button>
      </div>
    </main>
  )
}

export default function TajweedPage() {
  return <Suspense fallback={null}><Inner /></Suspense>
}
