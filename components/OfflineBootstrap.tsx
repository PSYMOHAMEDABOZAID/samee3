'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { appAudio } from '@/lib/app-audio'
import { currentOfflineCache, offlineRscKey, QUERY_INDEPENDENT_ROUTES } from '@/lib/offline-navigation'
import { loadAdhkarCatalog } from '@/lib/adhkar-catalog'
import {
  HADITH_BOOKS,
  getHadithBooks,
  getHadithBook,
  getHadithChapter,
} from '@/lib/hadith-catalog'

/**
 * Prepares non-private reading sections while the user is online.
 * Keeps the existing PWA caches, audio downloads, other riwayat and user data.
 * Mushaf pages are NEVER downloaded automatically (cancelled by the owner
 * after blank/distorted pages); the download notice offers explicit,
 * original-size downloads instead. No background audio or videos either.
 */

const PUBLIC_PAGES = [
  '/', '/mushaf', '/surahs', '/adhkar', '/adhkar/read', '/adhkar/recordings',
  '/hadith', '/audio', '/audio/alafasy-riwayat', '/prayer', '/islamic-library',
  '/offline', '/offline/manage', '/offline/test', '/notifications',
  '/notifications/hadith',
] as const

const isPublic = (path: string): boolean =>
  PUBLIC_PAGES.some((route) => route === path) ||
  /^\/islamic-library\/(?:level|book)\//.test(path)

const cacheName = currentOfflineCache

function safeResponse(response: Response, expected: 'html' | 'asset'): boolean {
  if (!response.ok || response.redirected || response.type === 'opaque') return false
  if (response.headers.has('Set-Cookie')) return false
  if (/private|no-store/i.test(response.headers.get('Cache-Control') || '')) return false
  const type = (response.headers.get('Content-Type') || '').toLowerCase()
  if (expected === 'html') return type.includes('text/html')
  return !type.includes('text/html')
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      resolve()
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

async function warmPublicSections(signal: AbortSignal): Promise<void> {
  const names = await caches.keys()
  const navName = cacheName(names, 'navigation')
  const assetsName = cacheName(names, 'assets')
  // The current service worker creates these caches during its installation.
  // Never invent a cache version the worker does not know about.
  if (!navName || !assetsName) return
  const nav = await caches.open(navName)
  const assets = await caches.open(assetsName)
  const rscName = cacheName(names, 'rsc')
  const rsc = rscName ? await caches.open(rscName) : null
  const assetUrls = new Set<string>()

  for (const path of PUBLIC_PAGES) {
    if (signal.aborted || !navigator.onLine) return
    try {
      const response = await fetch(path, {
        credentials: 'omit', cache: 'no-cache',
        headers: { Accept: 'text/html' }, signal,
      })
      if (!safeResponse(response, 'html')) continue
      if (new URL(response.url).pathname !== path) continue
      const html = await response.clone().text()
      await nav.put(new URL(path, location.origin).href, response)
      const found = html.match(/\/_next\/static\/[^"'<>\s]+/g) || []
      for (const part of found) {
        const normalized = part.replace(/&amp;/g, '&')
        const url = new URL(normalized, location.origin)
        if (url.origin === location.origin && url.pathname.startsWith('/_next/static/')) {
          assetUrls.add(url.href)
        }
      }
      if (rsc && QUERY_INDEPENDENT_ROUTES.has(path)) {
        // A full Flight response (without a router-state/prefetch header) can
        // restore this public route from any previous page without a reload.
        const flight = await fetch(path, { credentials: 'omit', cache: 'no-cache', signal, headers: { RSC: '1' } })
        if (safeResponse(flight, 'asset') && (flight.headers.get('Content-Type') || '').includes('text/x-component')) {
          await rsc.put(offlineRscKey(path, location.origin), flight)
        }
      }
    } catch { /* One missing page must not prevent preparing the others. */ }
  }

  // Precaching the HTML alone does not work: the Next.js scripts and CSS
  // referenced by those pages must also be present without connectivity.
  const all = Array.from(assetUrls).slice(0, 320)
  let index = 0
  const worker = async () => {
    while (index < all.length && !signal.aborted && navigator.onLine) {
      const url = all[index++]
      try {
        if (await assets.match(url)) continue
        const response = await fetch(url, { credentials: 'omit', signal })
        if (safeResponse(response, 'asset')) await assets.put(url, response)
      } catch { /* Retry on the next online visit. */ }
    }
  }
  await Promise.all([worker(), worker(), worker()])
}

async function warmOfflineText(signal: AbortSignal): Promise<void> {
  if (signal.aborted || !navigator.onLine) return
  try { await loadAdhkarCatalog() } catch { /* Local JSON can also be used. */ }
  if (signal.aborted || !navigator.onLine) return
  try { await getHadithBooks() } catch { /* The built-in catalogue is retained. */ }
  // Cache actual contents for the first chapter in each collection. Remaining
  // hadith chapters continue to use the app's existing on-demand cache.
  for (const book of HADITH_BOOKS) {
    if (signal.aborted || !navigator.onLine) return
    try {
      const result = await getHadithBook(book.id)
      const first = result.chapters[0]
      if (first) await getHadithChapter(book.id, first.id)
    } catch { /* Do not block other sections. */ }
  }
}

export default function OfflineBootstrap() {
  const router = useRouter()
  const [navigationMessage, setNavigationMessage] = useState('')
  useEffect(() => {
    if (!('caches' in window) || !('serviceWorker' in navigator) || !window.isSecureContext) return
    // TVs / old WebViews: heavy precaching can OOM
    // the renderer into a white screen. Reading still works online and
    // explicit downloads are untouched.
    const chromeMajor = Number((navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1] || 999)
    let tvMode = false
    try { tvMode = localStorage.getItem('samee3_tv_mode') === '1' } catch {}
    if (tvMode || chromeMajor < 90 || /SMART-TV|SmartTV|Android TV|GoogleTV|AFT[A-Z]|Fire TV|Tizen|webOS|BRAVIA/i.test(navigator.userAgent)) return
    let disposed = false
    let running = false
    let pending = false
    let controller: AbortController | null = null
    const start = async () => {
      if (disposed || running || !navigator.onLine) return
      running = true
      controller = new AbortController()
      const signal = controller.signal
      try {
        // The SW registration component installs/updates the existing worker.
        // This component never unregisters it or clears any caches.
        await delay(1800, signal)
        if (signal.aborted || !navigator.onLine) return
        await Promise.allSettled([
          warmPublicSections(signal),
          warmOfflineText(signal),
        ])
      } catch (error) {
        console.warn('SAMEE3: offline preparation will resume on the next visit.', error)
      } finally {
        running = false
        if (!disposed && pending && navigator.onLine) {
          pending = false
          void start()
        }
      }
    }
    const onOffline = () => controller?.abort()
    const onOnline = () => {
      if (running) pending = true
      else void start()
    }
    const onControllerChange = () => {
      // On first install the SW may finish after the initial cache scan.
      if (running) pending = true
      else void start()
    }
    const onClick = (event: MouseEvent) => {
      if (navigator.onLine || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return
      const link = target.closest<HTMLAnchorElement>('a[href]')
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
      let url: URL
      try { url = new URL(link.href) } catch { return }
      if (url.origin !== location.origin || !isPublic(url.pathname)) return
      event.preventDefault()
      event.stopPropagation()
      void (async () => {
        try {
          const name = cacheName(await caches.keys(), 'rsc')
          const cache = name ? await caches.open(name) : null
          const saved = await cache?.match(offlineRscKey(url.href, location.origin), { ignoreVary: true }) ||
            (QUERY_INDEPENDENT_ROUTES.has(url.pathname) ? await cache?.match(offlineRscKey(url.pathname, location.origin), { ignoreVary: true }) : null)
          if (saved) { setNavigationMessage(''); router.push(url.pathname + url.search + url.hash); return }
        } catch { /* the saved HTML may still be usable */ }
        const playback = appAudio.getSnapshot()
        if (playback.playing || playback.loading) {
          setNavigationMessage('هذه الصفحة لم يكتمل تجهيزها دون إنترنت. اتصل بالإنترنت لفتحها مع استمرار الصوت.')
          return
        }
        location.assign(url.href)
      })()
    }
    const timer = window.setTimeout(() => { void start() }, 350)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('click', onClick, true)
    return () => {
      disposed = true
      controller?.abort()
      window.clearTimeout(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('click', onClick, true)
    }
  }, [router])
  return navigationMessage ? <aside dir="rtl" role="status" className="fixed inset-x-4 top-4 z-[135] mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900" onClick={() => setNavigationMessage('')}>{navigationMessage}</aside> : null
}
