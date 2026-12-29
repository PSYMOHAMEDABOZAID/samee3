'use client'

import { announceMushafDownloadsChanged, inspectMushafDownloads, TOTAL_MUSHAF_PAGES } from './quran/mushaf-downloads'
import { compactStoredMushafArt, prefetchMushafPagePart, type PrefetchPart } from './quran/mushaf-prefetch'
import type { RiwayaId } from './quran/Samee3DataAdapter'
import { planAutoHafsDownload } from './quran/mushaf-riwaya'

/**
 * Global download manager.
 *
 * The job lives in module state — not in any page component — so moving
 * between sections (leaving the mushaf, opening adhkar/audio/…) never
 * cancels it. The job descriptor is persisted, so a reload or reopening
 * the PWA resumes automatically from Cache Storage progress. Network
 * loss or repeated failures switch the job to "waiting" and it retries
 * with backoff on its own; only an explicit pause stops it.
 *
 * Honest platform limit: iOS may suspend a closed PWA, so downloading
 * while the app is fully closed is OS-controlled. In-app navigation,
 * screen lock interruptions and network drops resume automatically.
 */

export type DownloadStatus = 'idle' | 'running' | 'waiting' | 'paused' | 'complete' | 'error'
export type DownloadState = {
  status: DownloadStatus
  title: string
  targets: RiwayaId[]
  done: number
  total: number
  failed: number
  message: string
  updatedAt: number
  /** تحميل حفص التلقائي صامت: لا بطاقة ولا شريط ولا رسالة تقدم. */
  silent: boolean
}

const STORAGE_KEY = 'samee3_download_job_v1'
const listeners = new Set<() => void>()
let state: DownloadState = {
  status: 'idle', title: '', targets: [], done: 0, total: 0, failed: 0, message: '', updatedAt: 0, silent: true,
}
let running = false
let pauseRequested = false
let initialized = false
let wakeWaiters: Array<() => void> = []

function emit(patch: Partial<DownloadState>) {
  state = { ...state, ...patch, updatedAt: Date.now() }
  listeners.forEach((fn) => fn())
}

function persist() {
  try {
    if (state.status === 'idle' || state.status === 'complete') {
      localStorage.removeItem(STORAGE_KEY)
      return
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      kind: 'mushaf-pages',
      targets: state.targets,
      paused: state.status === 'paused',
      silent: state.silent,
      done: state.done,
      total: state.total,
      updatedAt: Date.now(),
    }))
  } catch { /* progress still lives in Cache Storage */ }
}

export function subscribeDownloads(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const downloadStateSnapshot = () => state
export const serverDownloadStateSnapshot = (): DownloadState => state

function wake() {
  const waiters = wakeWaiters
  wakeWaiters = []
  waiters.forEach((fn) => fn())
}

const sleep = (ms: number) => new Promise<void>((resolve) => {
  const timer = window.setTimeout(resolve, ms)
  wakeWaiters.push(() => { window.clearTimeout(timer); resolve() })
})

async function waitForNetwork(): Promise<void> {
  while (!navigator.onLine && !pauseRequested) {
    emit({ status: 'waiting', message: 'انقطع الاتصال. سيستكمل التحميل تلقائيًا عند عودة الإنترنت.' })
    persist()
    await sleep(3000)
  }
}

async function runJob(targets: RiwayaId[]): Promise<void> {
  if (running) return
  running = true
  pauseRequested = false
  try {
    if (navigator.storage?.persist) void navigator.storage.persist().catch(() => false)
    const summary = await inspectMushafDownloads()
    if (!summary.supported) {
      emit({ status: 'error', message: 'حفظ الصفحات غير متاح في هذا المتصفح حاليًا.' })
      persist()
      return
    }
    // النص أولًا لكل الصفحات (خفيف، ويكفي للقراءة دون نت)، ثم رسم
    // الصفحات المطبوعة. ترتيب صفحة-صفحة كان يترك آخر المصحف بلا أي
    // حفظ إذا توقف التحميل أو امتلأت مساحة الجهاز في المنتصف.
    // تحرير مساحة الرسم المحفوظ قديمًا قبل طلب المزيد، ثم النص أولًا.
    if (targets.some((id) => summary.art[id].size < TOTAL_MUSHAF_PAGES)) {
      await compactStoredMushafArt().catch(() => undefined)
    }
    const queue: Array<{ id: RiwayaId; page: number; part: PrefetchPart }> = []
    for (const part of ['text', 'art'] as PrefetchPart[]) {
      for (const id of targets) {
        for (let page = 1; page <= TOTAL_MUSHAF_PAGES; page += 1) {
          if (!summary[part][id].has(page)) queue.push({ id, page, part })
        }
      }
    }
    const alreadyDone = targets.reduce((sum, id) => sum + summary.completed[id].size, 0)
    const total = targets.length * TOTAL_MUSHAF_PAGES
    emit({
      status: 'running', targets, total, done: alreadyDone, failed: 0,
      message: queue.length ? 'جاري التحميل… يمكنك التنقل بين الأقسام ولن يتوقف.' : 'اكتمل التحميل.',
    })
    persist()
    if (!queue.length) {
      emit({ status: 'complete', done: total, message: 'اكتمل حفظ الصفحات بالكامل.' })
      persist()
      announceMushafDownloadsChanged()
      return
    }

    const connection = (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean } }).connection
    const slow = connection?.saveData === true || connection?.effectiveType === '2g' || connection?.effectiveType === 'slow-2g'
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
    const parallel = slow ? 1 : ios ? 4 : 3

    let nextIndex = 0
    let quotaHit = false
    let quotaStreak = 0
    let done = alreadyDone
    let failed = 0
    let lastPersist = Date.now()

    const worker = async () => {
      while (!pauseRequested && nextIndex < queue.length) {
        const task = queue[nextIndex++]
        let saved = false
        // Retry the same page with growing backoff until it lands, the
        // user pauses, or storage is genuinely unavailable. A flaky
        // network must never end the whole job.
        for (let attempt = 0; !saved && !pauseRequested; attempt += 1) {
          await waitForNetwork()
          if (pauseRequested) break
          let result: 'saved' | 'quota' | 'failed' = 'failed'
          try { result = await prefetchMushafPagePart(task.id, task.page, task.part) } catch { result = 'failed' }
          if (result === 'quota') {
            // صفحة لم تدخل المساحة لا توقف المصحف كله: صفحات أصغر قد
            // تدخل، والمحاولة تتجدد في كل فتح. نتوقف هذه الجلسة فقط
            // بعد تعثرات متتالية كثيرة، والنص الكامل مضمون قبل الرسم.
            quotaHit = true
            quotaStreak += 1
            if (quotaStreak >= 30) nextIndex = queue.length
            break
          }
          if (result === 'saved') quotaStreak = 0
          saved = result === 'saved'
          if (!saved && !pauseRequested) {
            failed += 1
            emit({
              status: navigator.onLine ? 'waiting' : 'waiting',
              failed,
              message: navigator.onLine
                ? 'تعثرت بعض الصفحات مؤقتًا. إعادة المحاولة تلقائيًا…'
                : 'انقطع الاتصال. سيستكمل التحميل تلقائيًا عند عودة الإنترنت.',
            })
            persist()
            await sleep(Math.min(30000, 1000 * 2 ** Math.min(attempt, 5)))
            if (!pauseRequested) emit({ status: 'running', message: 'جاري التحميل… يمكنك التنقل بين الأقسام ولن يتوقف.' })
          }
        }
        if (saved && task.part === 'text') {
          done = Math.min(total, done + 1)
          emit({ done, status: 'running', message: 'جاري حفظ نص المصحف للقراءة دون إنترنت…' })
        } else if (saved) {
          emit({ status: 'running', message: 'اكتمل النص. جاري حفظ رسم الصفحات المطبوعة…' })
          if (Date.now() - lastPersist > 2000) { lastPersist = Date.now(); persist() }
        }
      }
    }
    await Promise.all(Array.from({ length: parallel }, () => worker()))

    if (pauseRequested) {
      emit({ status: 'paused', done, message: 'تم الإيقاف بطلبك. الصفحات المحفوظة باقية، واضغط استكمال متى شئت.' })
      persist()
      announceMushafDownloadsChanged()
      return
    }
    const verified = await inspectMushafDownloads()
    const finalDone = targets.reduce((sum, id) => sum + verified.text[id].size, 0)
    const textComplete = targets.every((id) => verified.text[id].size === TOTAL_MUSHAF_PAGES)
    const complete = targets.every((id) => verified.completed[id].size === TOTAL_MUSHAF_PAGES)
    emit({
      status: complete || (textComplete && quotaHit) ? 'complete' : 'waiting',
      done: finalDone,
      message: complete
        ? 'اكتمل حفظ الصفحات بالكامل. المصحف يعمل دون إنترنت.'
        : textComplete && quotaHit
          ? 'اكتمل حفظ نص المصحف كاملًا ويعمل دون إنترنت. مساحة الجهاز لا تكفي حاليًا لرسم كل الصفحات المطبوعة.'
          : 'تبقى صفحات قليلة. سيستكمل التحميل تلقائيًا.',
    })
    persist()
    announceMushafDownloadsChanged()
    if (!complete && !textComplete && !pauseRequested) {
      // Anything still missing goes through another automatic pass.
      running = false
      await sleep(5000)
      if (!pauseRequested && state.status === 'waiting') return runJob(targets)
    }
  } catch {
    if (!pauseRequested) {
      emit({ status: 'waiting', message: 'حدث تعثر مؤقت. سيستكمل التحميل تلقائيًا.' })
      persist()
      running = false
      await sleep(5000)
      if (!pauseRequested) return runJob(targets)
    }
  } finally {
    running = false
  }
}

export function startMushafDownload(targets: RiwayaId[], title = 'تحميل صفحات المصحف', manual = true): void {
  const unique = [...new Set(targets)]
  if (!unique.length) return
  pauseRequested = false
  emit({ status: 'running', title, targets: unique, silent: !manual, message: 'جاري تجهيز التحميل…' })
  persist()
  wake()
  if (!running) void runJob(unique)
}

export function pauseDownload(): void {
  pauseRequested = true
  wake()
  if (!running) {
    emit({ status: 'paused', message: 'تم الإيقاف بطلبك. الصفحات المحفوظة باقية.' })
    persist()
  }
}

export function resumeDownload(): void {
  if (!state.targets.length) return
  pauseRequested = false
  wake()
  emit({ status: 'running', message: 'جاري استكمال التحميل تلقائيًا…' })
  persist()
  if (!running) void runJob(state.targets)
}

export function dismissDownload(): void {
  if (state.status === 'complete' || state.status === 'error') {
    emit({ status: 'idle', done: 0, total: 0, failed: 0, message: '' })
    persist()
  }
}

/** Call once from the root layout: restores and auto-resumes a saved job. */
export function initDownloadManager(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  const onWake = () => {
    wake()
    if ((state.status === 'waiting') && !running && !pauseRequested && state.targets.length) {
      void runJob(state.targets)
    }
  }
  window.addEventListener('online', onWake)
  window.addEventListener('pageshow', onWake)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onWake() })

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as {
      kind?: string; targets?: RiwayaId[]; paused?: boolean; done?: number; total?: number; silent?: boolean
    } | null
    const savedTargets = saved?.kind === 'mushaf-pages' && Array.isArray(saved.targets) && saved.targets.length
      ? saved.targets
      : null
    if (savedTargets) {
      // حفص عن عاصم تُدمج دائمًا في أي مهمة محفوظة حتى تتحمل تلقائيًا
      // للعمل دون إنترنت، دون حذف أي رواية اختارها المستخدم. الإيقاف
      // الصريح يبقى محترمًا: لا تشغيل فوقه، والاستكمال يشمل حفص.
      const targets = [...new Set<RiwayaId>([...savedTargets, 'hafs'])]
      // التحميل التلقائي الصامت يستكمل دائمًا عند كل فتح؛ الإيقاف
      // المحترم هو إيقاف مهمة طلبها المستخدم بنفسه فقط.
      const paused = Boolean(saved?.paused) && saved?.silent === false
      emit({
        status: paused ? 'paused' : 'waiting',
        silent: saved?.silent !== false,
        title: 'تحميل صفحات المصحف',
        targets,
        done: saved?.done || 0,
        total: targets.length * TOTAL_MUSHAF_PAGES,
        message: paused ? 'التحميل موقوف بطلبك.' : 'استكمال التحميل تلقائيًا…',
      })
      persist()
      if (!paused) void runJob(targets)
      return
    }
  } catch { /* a corrupt descriptor must not block the app */ }

  // أول فتح دون أي مهمة محفوظة: صفحات حفص عن عاصم تتحمل تلقائيًا في
  // الخلفية حتى يعمل المصحف دون إنترنت ولو لم يحمّل المستخدم أي صفحة
  // بنفسه. إن كانت كاملة أصلًا لا يبدأ شيء ولا تظهر بطاقة تحميل، وإن
  // كان الجهاز غير متصل تنتظر المهمة وتستكمل وحدها عند عودة النت.
  void inspectMushafDownloads().then((summary) => {
    if (running || pauseRequested || state.status !== 'idle') return
    const targets = planAutoHafsDownload({
      savedTargets: null,
      paused: false,
      storageSupported: summary.supported,
      hafsSavedPages: summary.completed.hafs.size,
      totalPages: TOTAL_MUSHAF_PAGES,
    })
    if (targets?.length) {
      startMushafDownload(targets as RiwayaId[], 'تحميل مصحف حفص عن عاصم تلقائيًا', false)
    }
  }).catch(() => undefined)
}
