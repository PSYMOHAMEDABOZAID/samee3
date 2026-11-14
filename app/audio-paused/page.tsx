'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, Headphones } from 'lucide-react'
import { appAudio } from '@/lib/app-audio'

export default function AudioLibraryPausedPage() {
  useEffect(() => {
    // Stop only audio started by the standalone audio-library screens.
    // Adhkar playback and the Mushaf's independent audio element are untouched.
    const scope = appAudio.getSnapshot().scope
    if (scope === 'library' || scope === 'riwayat') {
      appAudio.stop(scope)
    }
  }, [])

  return (
    <main dir="rtl" className="min-h-screen bg-mushaf-paper px-4 py-8">
      <section className="mx-auto flex min-h-[72vh] max-w-xl flex-col items-center justify-center rounded-[2rem] border border-mushaf-border/40 bg-white p-7 text-center shadow-sm sm:p-10">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-mushaf-paper text-mushaf-teal">
          <Headphones size={36} aria-hidden="true" />
        </div>

        <h1 className="mt-6 text-2xl font-black text-mushaf-dark">
          المكتبة الصوتية
        </h1>

        <span className="mt-4 rounded-full border border-mushaf-gold/30 bg-mushaf-paper px-5 py-2 text-sm font-extrabold text-mushaf-gold">
          قريبًا بإذن الله
        </span>

        <p className="mt-4 max-w-sm text-sm leading-8 text-gray-500">
          نعمل على تطوير المكتبة الصوتية لتعود إليكم بصورة أفضل.
          ويمكنك الاستمرار في استخدام المصحف والأذكار بصورة طبيعية.
        </p>

        <div className="mt-7 flex w-full max-w-xs flex-col gap-3">
          <Link
            href="/mushaf"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-mushaf-teal px-5 py-3 text-sm font-bold text-white transition hover:opacity-90"
          >
            <BookOpen size={18} aria-hidden="true" />
            العودة إلى المصحف
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-mushaf-border/50 bg-mushaf-paper px-5 py-3 text-sm font-bold text-mushaf-teal transition hover:bg-white"
          >
            <ArrowRight size={17} aria-hidden="true" />
            العودة إلى الرئيسية
          </Link>
        </div>
      </section>
    </main>
  )
}
