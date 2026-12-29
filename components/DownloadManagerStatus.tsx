'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { CheckCircle2, Download, Pause, Play, X } from 'lucide-react'
import {
  dismissDownload,
  downloadStateSnapshot,
  initDownloadManager,
  pauseDownload,
  resumeDownload,
  serverDownloadStateSnapshot,
  subscribeDownloads,
} from '@/lib/download-manager'

/**
 * Global download card: visible on every section while a job runs, so
 * progress is clear wherever the user navigates. Mounted in the root
 * layout; also boots auto-resume of a persisted job.
 */
export default function DownloadManagerStatus() {
  const state = useSyncExternalStore(subscribeDownloads, downloadStateSnapshot, serverDownloadStateSnapshot)

  useEffect(() => { initDownloadManager() }, [])

  if (state.status === 'idle') return null
  const percent = state.total ? Math.min(100, Math.floor((state.done / state.total) * 100)) : 0
  const active = state.status === 'running' || state.status === 'waiting'

  return (
    <div dir="rtl" role="status" aria-live="polite"
      className="fixed inset-x-3 bottom-24 z-[290] mx-auto max-w-md rounded-3xl border border-[#dac299] bg-[#fffdf8]/97 p-4 text-right shadow-2xl backdrop-blur sm:inset-x-auto sm:left-4 sm:right-auto sm:w-[380px]">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f5e8cf] text-[#98723c]">
          {state.status === 'complete' ? <CheckCircle2 size={20} /> : <Download size={20} className={active ? 'animate-pulse' : ''} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-[#173c51]">{state.title || 'التحميل'}</p>
          <p className="mt-0.5 text-xs leading-5 text-slate-600">{state.message}</p>
        </div>
        {active ? (
          <button type="button" onClick={pauseDownload} aria-label="إيقاف التحميل مؤقتًا"
            className="flex shrink-0 items-center gap-1 rounded-xl bg-[#173c51] px-3 py-2 text-xs font-bold text-white">
            <Pause size={14} /> إيقاف
          </button>
        ) : state.status === 'paused' ? (
          <button type="button" onClick={resumeDownload} aria-label="استكمال التحميل"
            className="flex shrink-0 items-center gap-1 rounded-xl bg-[#173c51] px-3 py-2 text-xs font-bold text-white">
            <Play size={14} /> استكمال
          </button>
        ) : (
          <button type="button" onClick={dismissDownload} aria-label="إغلاق"
            className="shrink-0 rounded-xl p-2 text-[#15566b]"><X size={16} /></button>
        )}
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#efe3c8]" aria-hidden="true">
        <div className="h-full rounded-full bg-[#b98a3e] transition-all duration-500" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1.5 text-xs font-bold text-[#98723c]">
        {percent}٪ · {state.done} من {state.total} صفحة
        {state.status === 'waiting' ? ' · بانتظار الاتصال، سيستكمل وحده' : ''}
      </p>
    </div>
  )
}
