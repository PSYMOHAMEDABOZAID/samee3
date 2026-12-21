'use client'

import { Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowRight, BadgeCheck, Search, XCircle } from 'lucide-react'
import { getShortLesson, parseCertificateCode } from '@/lib/short-lessons'

function VerifyInner() {
  const params = useSearchParams()
  const [input, setInput] = useState(params.get('code') || '')
  const [submitted, setSubmitted] = useState(params.get('code') || '')
  const result = useMemo(
    () => (submitted ? parseCertificateCode(submitted) : null),
    [submitted],
  )
  const lesson = result ? getShortLesson(result.slug) : null

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link href="/short-lessons" className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]">
        <ArrowRight size={16} /> دروس مختصرة
      </Link>
      <h1 className="text-2xl font-bold text-[#234956]">التحقق من شهادة</h1>
      <p className="mt-1 text-sm leading-7 text-[#5b6b70]">
        الصق كود الشهادة المكتوب أسفلها للتحقق من صحتها وبيانات صاحبها.
      </p>
      <div className="mt-4 flex gap-2">
        <input
          dir="ltr"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="SM-..."
          className="min-w-0 flex-1 rounded-2xl border border-[#d9e4e8] bg-white px-4 py-3 font-mono text-xs text-[#234956] outline-none focus:border-[#c8963e]"
        />
        <button
          onClick={() => setSubmitted(input)}
          className="inline-flex shrink-0 items-center gap-1 rounded-2xl bg-[#175e4c] px-4 py-3 text-sm font-bold text-white"
        >
          <Search size={16} /> تحقق
        </button>
      </div>

      {submitted &&
        (result && lesson ? (
          <section className="mt-5 rounded-3xl border border-[#bfe3cf] bg-[#eaf5ed] px-5 py-5">
            <div className="flex items-center gap-2 font-extrabold text-[#175e4c]">
              <BadgeCheck size={22} /> شهادة صحيحة
            </div>
            <dl className="mt-3 space-y-2 text-sm leading-7 text-[#234956]">
              <div>
                <dt className="inline font-bold">الاسم: </dt>
                <dd className="inline">{result.name}</dd>
              </div>
              <div>
                <dt className="inline font-bold">الدرس: </dt>
                <dd className="inline">
                  {lesson.title} — دروس مختصرة ({lesson.episodes.length} حلقة)
                </dd>
              </div>
              <div>
                <dt className="inline font-bold">تاريخ الإتمام: </dt>
                <dd className="inline">{result.date}</dd>
              </div>
            </dl>
          </section>
        ) : (
          <section className="mt-5 rounded-3xl border border-[#f0c9c9] bg-[#fdf0f0] px-5 py-5">
            <div className="flex items-center gap-2 font-extrabold text-[#9b2c2c]">
              <XCircle size={22} /> الكود غير صحيح
            </div>
            <p className="mt-2 text-sm leading-7 text-[#7a3a3a]">
              تأكد من نسخ الكود كاملًا كما هو مكتوب في الشهادة.
            </p>
          </section>
        ))}
    </main>
  )
}

export default function VerifyCertificatePage() {
  return (
    <Suspense>
      <VerifyInner />
    </Suspense>
  )
}
