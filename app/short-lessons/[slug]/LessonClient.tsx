'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Lock,
  PlayCircle,
} from 'lucide-react'
import {
  loadCertificate,
  loadWatched,
  makeCertificateCode,
  saveCertificate,
  saveWatched,
  type LessonCertificate,
  type ShortLesson,
} from '@/lib/short-lessons'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

export default function LessonClient({ lesson }: { lesson: ShortLesson }) {
  const [watched, setWatched] = useState<number[]>([])
  const [current, setCurrent] = useState<number>(1)
  const [cert, setCert] = useState<LessonCertificate | null>(null)
  const [nameInput, setNameInput] = useState('')
  const playerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const w = loadWatched(lesson.slug)
    setWatched(w)
    setCert(loadCertificate(lesson.slug))
    const firstOpen = lesson.episodes.find((e) => e.youtubeId && !w.includes(e.n))
    const firstPublished = lesson.episodes.find((e) => e.youtubeId)
    setCurrent((firstOpen || firstPublished || lesson.episodes[0]).n)
  }, [lesson])

  const episode = lesson.episodes.find((e) => e.n === current) || lesson.episodes[0]
  const publishedCount = lesson.episodes.filter((e) => e.youtubeId).length
  const doneCount = watched.filter((n) => lesson.episodes.some((e) => e.n === n)).length
  const allDone = doneCount >= lesson.episodes.length && publishedCount >= lesson.episodes.length
  const pct = Math.round((doneCount / lesson.episodes.length) * 100)

  const toggleWatched = (n: number) => {
    const next = watched.includes(n) ? watched.filter((x) => x !== n) : [...watched, n]
    setWatched(next)
    saveWatched(lesson.slug, next)
  }

  const openEpisode = (n: number) => {
    setCurrent(n)
    playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const issueCertificate = () => {
    const name = nameInput.trim()
    if (!name || cert) return
    const date = new Date().toISOString().slice(0, 10)
    const c: LessonCertificate = {
      name,
      date,
      code: makeCertificateCode(lesson.slug, name, date),
    }
    saveCertificate(lesson.slug, c)
    setCert(c)
  }

  const verifyUrl = useMemo(() => {
    if (!cert || typeof window === 'undefined') return ''
    return `${window.location.origin}/short-lessons/verify?code=${encodeURIComponent(cert.code)}`
  }, [cert])

  const downloadCertificate = async (lang: 'ar' | 'en') => {
    if (!cert) return
    const W = 1600
    const H = 1131
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#fdfaf2'
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = '#c8963e'
    ctx.lineWidth = 6
    ctx.strokeRect(36, 36, W - 72, H - 72)
    ctx.lineWidth = 2
    ctx.strokeRect(56, 56, W - 112, H - 112)
    ctx.fillStyle = '#234956'
    ctx.textAlign = 'center'
    const rtl = lang === 'ar'
    ctx.direction = rtl ? 'rtl' : 'ltr'
    ctx.font = 'bold 64px system-ui, sans-serif'
    ctx.fillText(rtl ? 'شهادة إتمام' : 'Certificate of Completion', W / 2, 210)
    ctx.fillStyle = '#8a6d2b'
    ctx.font = '36px system-ui, sans-serif'
    ctx.fillText(rtl ? 'تطبيق سميع — دروس مختصرة' : 'Samee3 App — Short Lessons', W / 2, 275)
    ctx.fillStyle = '#40565e'
    ctx.font = '34px system-ui, sans-serif'
    ctx.fillText(
      rtl ? 'تشهد إدارة تطبيق سميع بأن' : 'This is to certify that',
      W / 2,
      390,
    )
    ctx.fillStyle = '#175e4c'
    ctx.font = 'bold 72px system-ui, sans-serif'
    ctx.fillText(cert.name, W / 2, 500)
    ctx.fillStyle = '#40565e'
    ctx.font = '36px system-ui, sans-serif'
    ctx.fillText(
      rtl
        ? `قد أتمّ درس «${lesson.title}» كاملًا (${lesson.episodes.length} حلقة مختصرة)`
        : `has completed the lesson "${lesson.titleEn}" (${lesson.episodes.length} episodes)`,
      W / 2,
      600,
    )
    ctx.font = '30px system-ui, sans-serif'
    ctx.fillText(
      rtl ? `بتاريخ ${cert.date}` : `Date: ${cert.date}`,
      W / 2,
      680,
    )
    // QR (verification link) — drawn if the image loads, code text always present.
    try {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('qr'))
        img.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(verifyUrl)}`
      })
      ctx.drawImage(img, W / 2 - 110, 730, 220, 220)
    } catch {}
    ctx.direction = 'ltr'
    ctx.fillStyle = '#5b6b70'
    ctx.font = '26px monospace'
    ctx.fillText(cert.code, W / 2, 1000)
    ctx.font = '24px system-ui, sans-serif'
    ctx.fillText('samee3.pmz-app.workers.dev/short-lessons/verify', W / 2, 1045)
    const a = document.createElement('a')
    a.download = `samee3-certificate-${lesson.slug}-${lang}.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
  }

  return (
    <main dir="rtl" className="mx-auto max-w-md px-4 pb-24 pt-6">
      <Link
        href="/short-lessons"
        className="mb-4 inline-flex items-center gap-1 text-sm text-[#234956]"
      >
        <ArrowRight size={16} /> دروس مختصرة
      </Link>

      <div className="overflow-hidden rounded-3xl bg-gradient-to-l from-[#234956] to-[#175e4c] px-5 py-6 text-white shadow-sm">
        <h1 className="text-2xl font-extrabold">{lesson.title}</h1>
        <p className="mt-1 text-sm text-white/85">{lesson.subtitle}</p>
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-[#e8c877] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-1 text-xs text-white/85">
            أكملت {ar(doneCount)} من {ar(lesson.episodes.length)} حلقة
            {publishedCount < lesson.episodes.length &&
              ` — المنشور حتى الآن ${ar(publishedCount)} حلقة`}
          </div>
        </div>
      </div>

      <div ref={playerRef} className="mt-5 scroll-mt-4">
        <div className="overflow-hidden rounded-3xl border border-[#d9e4e8] bg-black shadow-sm">
          {episode.youtubeId ? (
            <div className="relative aspect-video w-full">
              <iframe
                key={episode.youtubeId}
                src={`https://www.youtube-nocookie.com/embed/${episode.youtubeId}?rel=0`}
                title={episode.title}
                className="absolute inset-0 h-full w-full"
                allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#234956] to-[#12303b] px-6 text-center text-white">
              <PlayCircle size={44} className="text-[#e8c877]" />
              <div className="font-bold">الحلقة {ar(episode.n)} تُنشر قريبًا بإذن الله</div>
              <div className="text-xs leading-6 text-white/80">
                الحلقات تُضاف تباعًا هنا داخل سميع، وتقدّمك محفوظ على جهازك.
              </div>
            </div>
          )}
        </div>
        <h2 className="mt-3 text-lg font-bold leading-8 text-[#234956]">
          الحلقة {ar(episode.n)}: {episode.title}
        </h2>
        {episode.youtubeId && (
          <button
            onClick={() => toggleWatched(episode.n)}
            className={`mt-2 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${
              watched.includes(episode.n)
                ? 'bg-[#eaf5ed] text-[#175e4c]'
                : 'bg-[#175e4c] text-white'
            }`}
          >
            {watched.includes(episode.n) ? <CheckCircle2 size={18} /> : <Circle size={18} />}
            {watched.includes(episode.n) ? 'أكملت هذه الحلقة' : 'علّم أنك أكملتها'}
          </button>
        )}
      </div>

      <h3 className="mt-7 text-base font-bold text-[#234956]">حلقات الدرس</h3>
      <ol className="mt-3 space-y-2">
        {lesson.episodes.map((e) => {
          const done = watched.includes(e.n)
          const active = e.n === current
          return (
            <li key={e.n}>
              <button
                onClick={() => openEpisode(e.n)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-right transition ${
                  active
                    ? 'border-[#c8963e] bg-[#fbf3e1]'
                    : 'border-[#d9e4e8] bg-white hover:bg-[#f4f8f9]'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                    done ? 'bg-[#175e4c] text-white' : 'bg-[#e7eef0] text-[#234956]'
                  }`}
                >
                  {done ? <CheckCircle2 size={18} /> : ar(e.n)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-[#234956]">{e.title}</span>
                  <span className="mt-0.5 block text-xs text-[#5b6b70]">
                    {e.youtubeId ? (done ? 'مكتملة' : 'متاحة للمشاهدة') : 'قريبًا'}
                  </span>
                </span>
                {e.youtubeId ? (
                  <PlayCircle size={20} className="shrink-0 text-[#c8963e]" />
                ) : (
                  <Lock size={16} className="shrink-0 text-[#8a979b]" />
                )}
              </button>
            </li>
          )
        })}
      </ol>

      <section className="mt-7 rounded-3xl border border-[#e5d5ac] bg-[#fbf3e1] px-5 py-5">
        <div className="flex items-center gap-2 font-extrabold text-[#8a6d2b]">
          <Award size={22} /> شهادة إتمام الدرس
        </div>
        {!allDone && !cert && (
          <p className="mt-2 text-sm leading-7 text-[#6b5a33]">
            اللي يخلّص حلقات الدرس كلها ياخد شهادة إتمام باسمه. باقي لك{' '}
            {ar(lesson.episodes.length - doneCount)} حلقة.
          </p>
        )}
        {allDone && !cert && (
          <div className="mt-3">
            <p className="text-sm leading-7 text-[#6b5a33]">
              بارك الله فيك، أكملت الدرس كله. اكتب اسمك كما تحب أن يظهر في الشهادة — الاسم يُكتب
              مرة واحدة ولا يتغيّر بعدها.
            </p>
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="الاسم الكامل"
              className="mt-3 w-full rounded-2xl border border-[#d9c58a] bg-white px-4 py-3 text-sm text-[#234956] outline-none focus:border-[#c8963e]"
            />
            <button
              onClick={issueCertificate}
              disabled={!nameInput.trim()}
              className="mt-3 w-full rounded-2xl bg-[#175e4c] px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
            >
              إصدار الشهادة
            </button>
          </div>
        )}
        {cert && (
          <div className="mt-3 text-sm leading-7 text-[#6b5a33]">
            <p>
              شهادتك صادرة باسم <b>{cert.name}</b> بتاريخ {cert.date}.
            </p>
            <p dir="ltr" className="mt-1 break-all font-mono text-xs">
              {cert.code}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                onClick={() => downloadCertificate('ar')}
                className="inline-flex items-center justify-center gap-1 rounded-2xl bg-[#175e4c] px-3 py-3 text-sm font-bold text-white"
              >
                <Download size={16} /> شهادة عربية
              </button>
              <button
                onClick={() => downloadCertificate('en')}
                className="inline-flex items-center justify-center gap-1 rounded-2xl bg-[#234956] px-3 py-3 text-sm font-bold text-white"
              >
                <Download size={16} /> English
              </button>
            </div>
            {verifyUrl && (
              <a
                href={verifyUrl}
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#175e4c]"
              >
                <ExternalLink size={14} /> رابط التحقق من الشهادة
              </a>
            )}
          </div>
        )}
      </section>

      <section className="mt-5 rounded-3xl border border-[#d9e4e8] bg-white px-5 py-5">
        <h3 className="font-bold text-[#234956]">المصدر والمصادر</h3>
        <p className="mt-2 text-sm leading-7 text-[#40565e]">{lesson.description}</p>
        <p className="mt-2 text-sm leading-7 text-[#40565e]">{lesson.credit}</p>
        {lesson.materialUrl && (
          <a
            href={lesson.materialUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#175e4c] px-4 py-3 text-sm font-bold text-white"
          >
            <Download size={18} /> {lesson.materialLabel || 'تحميل المادة العلمية'}
          </a>
        )}
        {lesson.summaryUrl && (
          <a
            href={lesson.summaryUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex items-center gap-1 text-sm font-bold text-[#175e4c]"
          >
            <ExternalLink size={16} /> قائمة الملخص على يوتيوب
          </a>
        )}
        {lesson.originalUrl && (
          <a
            href={lesson.originalUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#175e4c]"
          >
            <ExternalLink size={16} /> السلسلة الأصلية كاملة على يوتيوب
          </a>
        )}
      </section>
    </main>
  )
}
