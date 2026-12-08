'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, RefreshCw, X, Trophy } from 'lucide-react'

type Ayah = { numberInSurah: number; text: string; surah: { number: number; name: string } }
type Question = { surahName: string; surahNumber: number; ayahNumber: number; prompt: string; options: string[]; answer: number }

const STORE = 'samee3_quiz_v1'
const ROUND = 10

const arabicNumber = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function loadPage(page: number): Promise<Ayah[]> {
  const res = await fetch(`/api/quran?riwaya=hafs&page=${page}`, { cache: 'force-cache' })
  const data = await res.json()
  if (!data?.success || !Array.isArray(data.ayahs)) throw new Error('load')
  return data.ayahs as Ayah[]
}

async function buildQuestion(): Promise<Question> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const page = 2 + Math.floor(Math.random() * 600)
    const ayahs = await loadPage(page)
    const usable = ayahs.map((a, i) => ({ a, i })).filter(({ a, i }) => i + 1 < ayahs.length && ayahs[i + 1].surah.number === a.surah.number)
    if (usable.length < 1 || ayahs.length < 4) continue
    const pick = usable[Math.floor(Math.random() * usable.length)]
    const next = ayahs[pick.i + 1]
    const wrong = shuffle(ayahs.filter(x => x.text !== next.text && x.text !== pick.a.text)).slice(0, 3).map(x => x.text)
    if (wrong.length < 3) continue
    const options = shuffle([next.text, ...wrong])
    return {
      surahName: pick.a.surah.name,
      surahNumber: pick.a.surah.number,
      ayahNumber: pick.a.numberInSurah,
      prompt: pick.a.text,
      options,
      answer: options.indexOf(next.text),
    }
  }
  throw new Error('build')
}

function readBest(): number {
  try { return Number(JSON.parse(localStorage.getItem(STORE) || '{}').best) || 0 } catch { return 0 }
}

export default function QuizPage() {
  const [question, setQuestion] = useState<Question | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [asked, setAsked] = useState(0)
  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const next = useCallback(async () => {
    setLoading(true); setError(''); setPicked(null)
    try { setQuestion(await buildQuestion()) } catch { setError('تعذر تحميل السؤال. تأكد من الاتصال وحاول مرة أخرى.') }
    setLoading(false)
  }, [])

  useEffect(() => { setBest(readBest()); void next() }, [next])

  const finished = asked >= ROUND && picked !== null

  function choose(index: number) {
    if (!question || picked !== null) return
    setPicked(index)
    const ok = index === question.answer
    setAsked(n => n + 1)
    setStreak(s => ok ? s + 1 : 0)
    if (ok) {
      const total = score + 1
      setScore(total)
      if (total > best) {
        setBest(total)
        try { localStorage.setItem(STORE, JSON.stringify({ best: total })) } catch { /* ignore */ }
      }
    }
  }

  function restart() { setScore(0); setAsked(0); setStreak(0); void next() }

  return (
    <main dir="rtl" className="min-h-screen bg-mushaf-paper px-4 pb-32 pt-6">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-mushaf-teal"><ArrowRight size={18} aria-hidden="true" />الرئيسية</Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-black text-mushaf-gold shadow-sm"><Trophy size={14} aria-hidden="true" />أفضل نتيجة {best}</span>
        </div>
        <h1 className="mt-5 text-2xl font-black text-mushaf-dark">أكمل الآية</h1>
        <p className="mt-1 text-sm text-gray-500">اقرأ الآية، ثم اختر الآية التي تليها مباشرة. {ROUND} أسئلة في كل جولة.</p>

        <div className="mt-4 flex gap-3 text-center text-xs font-black">
          <div className="flex-1 rounded-2xl bg-white p-3 shadow-sm"><div className="text-lg text-mushaf-teal">{score}/{ROUND}</div>النتيجة</div>
          <div className="flex-1 rounded-2xl bg-white p-3 shadow-sm"><div className="text-lg text-mushaf-teal">{Math.min(asked + (picked === null ? 1 : 0), ROUND)}</div>السؤال</div>
          <div className="flex-1 rounded-2xl bg-white p-3 shadow-sm"><div className="text-lg text-mushaf-gold">{streak}</div>متتالية</div>
        </div>

        {error && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center text-sm font-bold text-amber-800">{error}<button type="button" onClick={() => void next()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-mushaf-teal px-4 py-2 text-white"><RefreshCw size={16} aria-hidden="true" />إعادة المحاولة</button></div>}

        {!error && finished && (
          <div className="mt-5 rounded-3xl bg-white p-7 text-center shadow-sm">
            <p className="text-lg font-black text-mushaf-dark">انتهت الجولة</p>
            <p className="mt-2 text-3xl font-black text-mushaf-teal">{score} من {ROUND}</p>
            <p className="mt-2 text-sm text-gray-500">{score >= 8 ? 'ما شاء الله، حفظك متقن.' : score >= 5 ? 'جيد، راجع الآيات التي أخطأت فيها.' : 'استمر في المراجعة وستتحسن بإذن الله.'}</p>
            <button type="button" onClick={restart} className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-mushaf-teal px-6 py-3 text-sm font-bold text-white"><RefreshCw size={16} aria-hidden="true" />جولة جديدة</button>
          </div>
        )}

        {!error && !finished && (
          <div className="mt-5 rounded-3xl bg-white p-5 shadow-sm">
            {loading || !question ? <p className="py-10 text-center text-sm font-bold text-mushaf-teal">جاري تجهيز السؤال...</p> : (
              <>
                <p className="text-xs font-bold text-gray-400">سورة {question.surahName} - الآية {question.ayahNumber}</p>
                <p dir="rtl" className="mt-3 font-uthmani text-[1.65rem] leading-[2.5] text-mushaf-dark" style={{ fontFamily: '"KFGQPC Uthmanic Script HAFS", serif', wordSpacing: 0, textRendering: 'optimizeLegibility' }}>{question.prompt} <span className="text-mushaf-gold">﴿{arabicNumber(question.ayahNumber)}﴾</span></p>
                <p className="mt-4 text-sm font-black text-mushaf-teal">ما الآية التي بعدها؟</p>
                <div className="mt-3 grid gap-2">
                  {question.options.map((option, index) => {
                    const done = picked !== null
                    const right = index === question.answer
                    const cls = !done ? 'border-mushaf-border/50 bg-mushaf-paper hover:bg-white' : right ? 'border-emerald-400 bg-emerald-50' : index === picked ? 'border-rose-400 bg-rose-50' : 'border-mushaf-border/30 bg-mushaf-paper opacity-60'
                    return (
                      <button key={index} type="button" disabled={done} onClick={() => choose(index)} className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-right transition ${cls}`}>
                        <span dir="rtl" className="font-uthmani text-[1.45rem] leading-[2.4]" style={{ fontFamily: '"KFGQPC Uthmanic Script HAFS", serif', wordSpacing: 0 }}>{option}</span>
                        {done && right && <Check size={20} className="shrink-0 text-emerald-600" aria-label="الإجابة الصحيحة" />}
                        {done && !right && index === picked && <X size={20} className="shrink-0 text-rose-600" aria-label="إجابة خاطئة" />}
                      </button>
                    )
                  })}
                </div>
                {picked !== null && (
                  <button type="button" onClick={() => void next()} className="mt-4 w-full rounded-2xl bg-mushaf-teal px-5 py-3 text-sm font-bold text-white">السؤال التالي</button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
