'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Award, ChevronLeft, Clock3, PlayCircle } from 'lucide-react'
import { SHORT_LESSONS, loadWatched } from '@/lib/short-lessons'

const ar = (n: number) =>
  String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

export default function ShortLessonsPage() {
  const [progress, setProgress] = useState<Record<string, number>>({})
  useEffect(() => {
    const p: Record<string, number> = {}
    SHORT_LESSONS.forEach((l) => {
      p[l.slug] = loadWatched(l.slug).length
    })
    setProgress(p)
  }, [])

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]">
        <ArrowRight size={16} /> الرئيسية
      </Link>
      <h1 className="text-2xl font-bold text-[#234956]">دروس مختصرة</h1>
      <p className="mt-1 text-sm leading-7 text-[#5b6b70]">
        دروس مرئية مختصرة تُشاهد داخل سميع، حلقة بعد حلقة. من يُنهي حلقات الدرس كلها يحصل على
        شهادة إتمام.
      </p>

      <div className="mt-5 space-y-4">
        {SHORT_LESSONS.map((lesson) => {
          const total = lesson.episodes.length
          const published = lesson.episodes.filter((e) => e.youtubeId).length
          const watched = Math.min(progress[lesson.slug] || 0, total)
          const pct = total ? Math.round((watched / total) * 100) : 0
          return (
            <Link
              key={lesson.slug}
              href={`/short-lessons/${lesson.slug}`}
              className="block overflow-hidden rounded-3xl border border-[#d9e4e8] bg-white shadow-sm transition hover:shadow-md"
            >
              <div className="bg-gradient-to-l from-[#234956] to-[#175e4c] px-5 py-6 text-white">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xl font-extrabold">{lesson.title}</div>
                    <div className="mt-1 text-xs leading-6 text-white/85">{lesson.subtitle}</div>
                  </div>
                  <PlayCircle size={40} className="shrink-0 text-[#e8c877]" />
                </div>
              </div>
              <div className="px-5 py-4">
                <p className="text-sm leading-7 text-[#40565e]">{lesson.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[#8a6d2b]">
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={14} /> {ar(total)} حلقة مختصرة
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Award size={14} /> شهادة عند الإتمام
                  </span>
                  {published === 0 && <span className="text-[#5b6b70]">الحلقات تُنشر تباعًا</span>}
                </div>
                {watched > 0 && (
                  <div className="mt-3">
                    <div className="h-2 overflow-hidden rounded-full bg-[#e7eef0]">
                      <div
                        className="h-full rounded-full bg-[#c8963e] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 text-xs text-[#5b6b70]">
                      أكملت {ar(watched)} من {ar(total)} حلقة
                    </div>
                  </div>
                )}
                <div className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#175e4c]">
                  ابدأ الدرس <ChevronLeft size={16} />
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </main>
  )
}
