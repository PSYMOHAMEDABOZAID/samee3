'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, Moon } from 'lucide-react'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

function hijri(d: Date) {
  const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  return { day: get('day'), month: get('month'), year: get('year') }
}

/** Days until 1 Ramadan (0 = it is Ramadan now). */
function daysToRamadan(now: Date): { inRamadan: boolean; day: number; left: number } {
  const h = hijri(now)
  if (h.month === 9) return { inRamadan: true, day: h.day, left: 0 }
  for (let i = 1; i <= 400; i++) {
    const d = new Date(now.getTime() + i * 86400000)
    const x = hijri(d)
    if (x.month === 9 && x.day === 1) return { inRamadan: false, day: 0, left: i }
  }
  return { inRamadan: false, day: 0, left: 0 }
}

export default function RamadanPage() {
  const [info, setInfo] = useState<ReturnType<typeof daysToRamadan> | null>(null)
  useEffect(() => { try { setInfo(daysToRamadan(new Date())) } catch { setInfo(null) } }, [])

  // 604 pages over 30 days = about 20 pages a day (one juz).
  const day = info?.inRamadan ? Math.min(30, info.day) : 1
  const start = (day - 1) * 20 + 1
  const end = day === 30 ? 604 : day * 20

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"><ArrowRight size={16} /> الرئيسية</Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold text-[#234956]"><Moon size={22} className="text-[#c8963e]" /> رمضان</h1>
      <p className="mt-1 text-sm text-[#5b6b70]">خطة بسيطة لختمة في رمضان: جزء واحد (٢٠ صفحة) كل يوم. تتحدد من تاريخ اليوم الهجري على جهازك.</p>

      {info && (
        <section className="mt-4 rounded-2xl border border-[#d9e4e8] bg-white p-4 text-center">
          {info.inRamadan ? (
            <>
              <div className="text-sm text-[#5b6b70]">النهارده</div>
              <div className="mt-1 text-3xl font-bold text-[#234956]">اليوم {ar(info.day)} من رمضان</div>
            </>
          ) : (
            <>
              <div className="text-sm text-[#5b6b70]">باقي على رمضان</div>
              <div className="mt-1 text-3xl font-bold text-[#234956]">{ar(info.left)} يوم</div>
              <div className="mt-1 text-xs text-[#7a878b]">التقدير حسب التقويم الهجري، وقد يختلف يومًا حسب رؤية الهلال.</div>
            </>
          )}
        </section>
      )}

      <section className="mt-3 rounded-2xl border border-[#d9e4e8] bg-white p-4 text-center">
        <div className="text-sm text-[#5b6b70]">{info?.inRamadan ? 'وردك اليوم للختمة' : 'وردك في أول يوم'}</div>
        <div className="mt-1 text-2xl font-bold text-[#234956]">من صفحة {ar(start)} إلى {ar(end)}</div>
        <Link href={`/mushaf?riwaya=hafs&page=${start}`} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#234956] px-5 py-3 font-bold text-white"><BookOpen size={18} /> ابدأ القراءة</Link>
      </section>
      <p className="mt-3 text-xs text-[#7a878b]">قراءتك بتتسجل لوحدها في «وردي اليومي» لو فضلت في الصفحة ثواني.</p>
    </main>
  )
}
