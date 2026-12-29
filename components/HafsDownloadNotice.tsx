'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { BookOpen, CheckCircle2, Download, Layers, MousePointerClick, Wifi, X } from 'lucide-react'
import { downloadStateSnapshot, serverDownloadStateSnapshot, startMushafDownload, subscribeDownloads } from '@/lib/download-manager'
import { DOWNLOADS_CHANGED, inspectMushafDownloads, TOTAL_MUSHAF_PAGES } from '@/lib/quran/mushaf-downloads'
import type { RiwayaId } from '@/lib/quran/Samee3DataAdapter'

const DISMISS_KEY = 'samee3_hafs_notice_dismissed_until'
const ALL_RIWAYAT: RiwayaId[] = ['hafs', 'warsh', 'qalun', 'douri', 'shubah', 'sousi', 'bazzi']

const STEPS = [
  { icon: Wifi, text: 'اتأكد إن النت شغال، ويفضّل واي فاي.' },
  { icon: BookOpen, text: 'افتح «المصحف» من الشريط اللي تحت.' },
  { icon: MousePointerClick, text: 'اضغط أيقونة التحميل ⬇ اللي فوق في صفحة المصحف.' },
  { icon: Download, text: 'اختر «تحميل حفص كاملة» ثم «بدء تحميل الصفحات».' },
  { icon: Layers, text: 'وعشان الروايات كلها: اختر «تحميل الروايات السبع كاملة» بدل حفص.' },
  { icon: CheckCircle2, text: 'سيبه يكمّل، وبعدها المصحف يشتغل معاك من غير نت.' },
]

export default function HafsDownloadNotice() {
  const [show, setShow] = useState(false)
  const [saved, setSaved] = useState(0)
  const [stepsOpen, setStepsOpen] = useState(false)
  const download = useSyncExternalStore(subscribeDownloads, downloadStateSnapshot, serverDownloadStateSnapshot)

  useEffect(() => {
    let alive = true
    const check = async () => {
      if (!navigator.onLine) return
      try {
        if (Number(localStorage.getItem(DISMISS_KEY) || 0) > Date.now()) return
      } catch { /* show anyway */ }
      const summary = await inspectMushafDownloads()
      if (!alive || !summary.supported) return
      const count = summary.completed.hafs.size
      setSaved(count)
      setShow(count < TOTAL_MUSHAF_PAGES)
    }
    const timer = window.setTimeout(() => { void check() }, 1200)
    window.addEventListener('online', check)
    window.addEventListener(DOWNLOADS_CHANGED, check)
    return () => {
      alive = false
      window.clearTimeout(timer)
      window.removeEventListener('online', check)
      window.removeEventListener(DOWNLOADS_CHANGED, check)
    }
  }, [])

  const active = download.status === 'running' || download.status === 'waiting'
  if (!show || active) return null

  const dismiss = () => {
    setShow(false)
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + 24 * 60 * 60 * 1000)) } catch { /* ignore */ }
  }
  const start = (targets: RiwayaId[], title: string) => {
    setShow(false)
    startMushafDownload(targets, title)
  }

  return (
    <div dir="rtl" role="dialog" aria-label="تنبيه تحميل مصحف حفص"
      className="fixed inset-x-3 bottom-24 z-[295] mx-auto max-w-md rounded-3xl border border-[#dac299] bg-[#fffdf8]/98 p-4 text-right shadow-2xl backdrop-blur sm:inset-x-auto sm:left-4 sm:right-auto sm:w-[390px]">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f5e8cf] text-[#98723c]">
          <BookOpen size={22} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-[#173c51]">حمّل مصحف حفص عشان يشتغل من غير نت 📖</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            لسه حفص مش محمّلة كاملة على جهازك{saved > 0 ? ` (${saved} من ${TOTAL_MUSHAF_PAGES} صفحة)` : ''}.
            حمّلها دلوقتي وانت متصل، وبعدها تقرأ المصحف دون إنترنت. وتقدر كمان تحمّل الروايات السبع كاملة.
          </p>
        </div>
        <button type="button" onClick={dismiss} aria-label="إغلاق التنبيه"
          className="shrink-0 rounded-xl p-2 text-[#15566b]"><X size={16} /></button>
      </div>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => start(['hafs'], 'تحميل حفص كاملة')}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#173c51] px-3 py-3 text-sm font-extrabold text-white">
          <Download size={17} /> تحميل حفص دلوقتي
        </button>
        <button type="button" onClick={() => start(ALL_RIWAYAT, 'تحميل الروايات السبع كاملة')}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-[#cba465] bg-[#fff3df] px-3 py-3 text-sm font-extrabold text-[#805d2b]">
          <Layers size={17} /> الروايات كلها
        </button>
      </div>

      <button type="button" onClick={() => setStepsOpen((v) => !v)} aria-expanded={stepsOpen}
        className="mt-2 w-full rounded-2xl px-3 py-2 text-xs font-extrabold text-[#15566b]">
        {stepsOpen ? 'إخفاء الطريقة' : 'شوف الطريقة بالخطوات المصوّرة 👇'}
      </button>
      {stepsOpen && (
        <ol className="mt-1 space-y-2">
          {STEPS.map((step, i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl bg-[#faf3e3] px-3 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#98723c] shadow-sm">
                <step.icon size={17} />
              </span>
              <span className="text-xs font-bold leading-5 text-[#173c51]">{i + 1}. {step.text}</span>
            </li>
          ))}
        </ol>
      )}
      <button type="button" onClick={dismiss} className="mt-2 w-full py-1 text-xs font-bold text-slate-500">لاحقًا</button>
    </div>
  )
}
