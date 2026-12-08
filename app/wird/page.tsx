'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, Flame } from 'lucide-react'
import { dayKey, loadReadingLog, type ReadingLog } from '@/lib/reading-log'

const GOAL_KEY = 'samee3_wird_goal_v1'
const GOALS = [1, 2, 4, 5, 10, 20]
const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
const shiftDay = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return dayKey(d) }

export default function WirdPage() {
  const [log, setLog] = useState<ReadingLog>({ days: {}, last: 1 })
  const [goal, setGoal] = useState(4)

  useEffect(() => {
    setLog(loadReadingLog())
    const g = Number(localStorage.getItem(GOAL_KEY))
    if (GOALS.includes(g)) setGoal(g)
  }, [])

  const stats = useMemo(() => {
    const todayCount = (log.days[dayKey()] || []).length
    const everRead = new Set<number>()
    Object.values(log.days).forEach((list) => list.forEach((p) => everRead.add(p)))
    let streak = 0
    for (let i = todayCount >= goal ? 0 : 1; i < 400; i++) {
      if ((log.days[shiftDay(-i)] || []).length >= goal) streak++
      else break
    }
    const week = Array.from({ length: 7 }, (_, i) => (log.days[shiftDay(i - 6)] || []).length)
    return { todayCount, everRead, streak, week }
  }, [log, goal])

  const pct = Math.min(100, Math.round((stats.todayCount / goal) * 100))
  const khatmaPct = Math.round((stats.everRead.size / 604) * 100)
  const maxWeek = Math.max(goal, ...stats.week)

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
      <h1 className="text-2xl font-bold text-[#234956]">وردي اليومي</h1>
      <p className="mt-1 text-sm text-[#5b6b70]">الصفحات اللي بتفتحها في المصحف وتقعد فيها كام ثانية بتتحسب لوحدها.</p>

      <section className="mt-4 rounded-2xl border border-[#d9e4e8] bg-white p-4 text-center">
        <div className="text-sm text-[#5b6b70]">النهارده</div>
        <div className="mt-1 text-4xl font-bold text-[#234956]">{ar(stats.todayCount)} <span className="text-lg font-normal">من {ar(goal)} صفحات</span></div>
        <div className="mx-auto mt-3 h-3 w-full overflow-hidden rounded-full bg-[#e8eef0]"><div className="h-full rounded-full bg-[#c8963e]" style={{ width: `${pct}%` }} /></div>
        <p className="mt-2 text-sm text-[#5b6b70]">{stats.todayCount >= goal ? 'ما شاء الله، خلصت وردك النهارده' : `باقي ${ar(goal - stats.todayCount)} صفحات على وردك`}</p>
        <Link href={`/mushaf?riwaya=hafs&page=${log.last}`} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#234956] px-5 py-3 font-bold text-white"><BookOpen size={18} /> كمّل من صفحة {ar(log.last)}</Link>
      </section>

      <section className="mt-3 flex items-center justify-between rounded-2xl border border-[#d9e4e8] bg-white p-4">
        <div className="flex items-center gap-2 font-bold text-[#234956]"><Flame size={20} className="text-[#d9822b]" /> أيام متتالية</div>
        <div className="text-2xl font-bold">{ar(stats.streak)}</div>
      </section>

      <section className="mt-3 rounded-2xl border border-[#d9e4e8] bg-white p-4">
        <div className="mb-2 text-sm font-bold text-[#234956]">هدفي كل يوم (صفحات)</div>
        <div className="flex flex-wrap gap-2">
          {GOALS.map((g) => (
            <button key={g} type="button" onClick={() => { setGoal(g); try { localStorage.setItem(GOAL_KEY, String(g)) } catch { /* ignore */ } }}
              className={`rounded-xl border px-4 py-2 text-sm ${goal === g ? 'border-[#c8963e] bg-[#fbf6ea] font-bold' : 'border-[#d9e4e8]'}`}>{ar(g)}</button>
          ))}
        </div>
        <p className="mt-2 text-xs text-[#839092]">{ar(604 / goal > 0 ? Math.ceil(604 / goal) : 0)} يوم لختمة كاملة بالهدف ده.</p>
      </section>

      <section className="mt-3 rounded-2xl border border-[#d9e4e8] bg-white p-4">
        <div className="mb-2 text-sm font-bold text-[#234956]">آخر ٧ أيام</div>
        <div className="flex h-24 items-end gap-2">
          {stats.week.map((n, i) => (
            <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
              <div className="w-full rounded-t-md" style={{ height: `${Math.max(4, (n / maxWeek) * 80)}px`, background: n >= goal ? '#c8963e' : '#9fb7bf' }} />
              <span className="text-[10px] text-[#839092]">{ar(n)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-3 rounded-2xl border border-[#d9e4e8] bg-white p-4">
        <div className="mb-1 flex items-center justify-between text-sm font-bold text-[#234956]"><span>خريطة ختمتي</span><span>{ar(khatmaPct)}٪ · {ar(stats.everRead.size)} من ٦٠٤ صفحة</span></div>
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: 'repeat(30, minmax(0, 1fr))' }} aria-label="خريطة الصفحات المقروءة">
          {Array.from({ length: 604 }, (_, i) => (
            <div key={i} title={`صفحة ${i + 1}`} className="aspect-square rounded-[2px]" style={{ background: stats.everRead.has(i + 1) ? '#c8963e' : '#e8eef0' }} />
          ))}
        </div>
        <p className="mt-2 text-xs text-[#839092]">كل مربع صفحة. المضيء اللي قريتها، والباقي لسه.</p>
      </section>
    </main>
  )
}
