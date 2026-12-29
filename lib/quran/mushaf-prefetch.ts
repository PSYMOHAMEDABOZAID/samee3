'use client'

import {
  MUSHAF_PAGE_CACHE, pageDataUrl, pageImageUrl, pageSvgUrl, readingMapUrl,
  matchPageCache, matchReadingMapCache, readCachedJson, storeJsonCompressed, isQuotaError, compactSvgArt,
} from './mushaf-cache'
import type { RiwayaId } from './Samee3DataAdapter'

/**
 * Two parts, downloaded in this order by the manager:
 *  - "text": ayah JSON (~4KB/page). Alone it makes every page readable
 *    offline, so it is fetched for all 604 pages first.
 *  - "art": printed-page SVG (~600KB/page), stored gzipped so the full
 *    mushaf fits Safari's quota. A quota refusal returns "quota", not a
 *    retryable failure; reading continues from the saved text.
 */
export type PrefetchPart = 'text' | 'art'
export type PrefetchResult = 'saved' | 'quota' | 'failed'

async function fetchWithTimeout(url: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController()
  const stop = () => controller.abort()
  if (signal?.aborted) controller.abort()
  signal?.addEventListener('abort', stop, { once: true })
  const timeout = window.setTimeout(() => controller.abort(), 30000)
  try {
    const response = await fetch(url, { ...init, signal: controller.signal })
    const data = await response.clone().blob()
    if (data.size > 16 * 1024 * 1024 || controller.signal.aborted) {
      throw new Error('لم تكتمل صفحة المصحف أو تجاوزت الحجم المسموح.')
    }
    return new Response(data, { status: response.status, statusText: response.statusText, headers: response.headers })
  } finally {
    window.clearTimeout(timeout)
    signal?.removeEventListener('abort', stop)
  }
}

const ayahsOf = (data: unknown): unknown[] => {
  const value = data as { ayahs?: unknown; data?: { ayahs?: unknown } } | null
  if (Array.isArray(value?.ayahs)) return value.ayahs
  if (Array.isArray(value?.data?.ayahs)) return value.data.ayahs
  return []
}

async function ensureReadingMap(cache: Cache, riwaya: RiwayaId, signal?: AbortSignal): Promise<PrefetchResult> {
  try {
    const indexUrl = readingMapUrl(riwaya)
    if (!await matchReadingMapCache(cache, riwaya)) {
      if (!navigator.onLine) return 'failed'
      const response = await fetchWithTimeout(indexUrl, { cache: 'force-cache', headers: { Accept: 'application/json' } }, signal)
      if (!response.ok) return 'failed'
      const data = await response.clone().json().catch(() => null) as { locations?: unknown } | null
      if (!Array.isArray(data?.locations) || !data.locations.length || signal?.aborted) return 'failed'
      await storeJsonCompressed(cache, indexUrl, data)
    }
    return 'saved'
  } catch (error) {
    return isQuotaError(error) ? 'quota' : 'failed'
  }
}

async function prefetchText(cache: Cache, riwaya: RiwayaId, page: number, signal?: AbortSignal): Promise<PrefetchResult> {
  const map = await ensureReadingMap(cache, riwaya, signal)
  if (map !== 'saved') return map
  const pageUrl = pageDataUrl(riwaya, page)
  try {
    const cached = await matchPageCache(cache, riwaya, page)
    if (cached && ayahsOf(await readCachedJson(cached.clone()).catch(() => null)).length) return 'saved'
  } catch { /* fall through to network */ }
  if (!navigator.onLine) return 'failed'
  try {
    const response = await fetchWithTimeout(pageUrl, { cache: 'force-cache', headers: { Accept: 'application/json' } }, signal)
    if (!response.ok) return 'failed'
    const data = await response.json().catch(() => null)
    if (!ayahsOf(data).length) return 'failed'
    await cache.put(pageUrl, new Response(JSON.stringify(data), {
      headers: { 'Content-Type': 'application/json' },
    }))
    return 'saved'
  } catch (error) {
    return isQuotaError(error) ? 'quota' : 'failed'
  }
}

async function prefetchArt(cache: Cache, riwaya: RiwayaId, page: number, signal?: AbortSignal): Promise<PrefetchResult> {
  const svgUrl = pageSvgUrl(riwaya, page)
  let svgOk = false
  try {
    const cachedSvg = await cache.match(svgUrl)
    if (cachedSvg) {
      const data = await readCachedJson(cachedSvg.clone()).catch(() => null) as { success?: unknown; svg?: unknown } | null
      if (data?.success && data?.svg) svgOk = true
    }
  } catch { /* fall through to network */ }
  if (!svgOk) {
    if (!navigator.onLine) return 'failed'
    try {
      const response = await fetchWithTimeout(svgUrl, { cache: 'no-store' }, signal)
      if (!response.ok) return 'failed'
      const data = await response.json().catch(() => null) as { success?: unknown; svg?: unknown } | null
      if (!data?.success || !data?.svg) return 'failed'
      await storeJsonCompressed(cache, svgUrl, data)
    } catch (error) {
      return isQuotaError(error) ? 'quota' : 'failed'
    }
  }
  if (riwaya === 'sousi' || riwaya === 'bazzi') {
    const imageUrl = pageImageUrl(riwaya, page)
    try {
      const cachedImage = await cache.match(imageUrl)
      if (cachedImage?.ok && (cachedImage.headers.get('content-type') || '').startsWith('image/')) return 'saved'
    } catch { /* fall through to network */ }
    if (!navigator.onLine) return 'failed'
    try {
      const response = await fetchWithTimeout(imageUrl, { cache: 'force-cache' }, signal)
      if (!response.ok || !(response.headers.get('content-type') || '').startsWith('image/')) return 'failed'
      await cache.put(imageUrl, response)
    } catch (error) {
      return isQuotaError(error) ? 'quota' : 'failed'
    }
  }
  return 'saved'
}

export async function prefetchMushafPagePart(
  riwaya: RiwayaId, page: number, part: PrefetchPart, signal?: AbortSignal,
): Promise<PrefetchResult> {
  if (signal?.aborted || typeof window === 'undefined' || !('caches' in window)) return 'failed'
  const safePage = Math.min(604, Math.max(1, Math.floor(page) || 1))
  const cache = await caches.open(MUSHAF_PAGE_CACHE).catch(() => null)
  if (!cache) return 'failed'
  return part === 'text'
    ? prefetchText(cache, riwaya, safePage, signal)
    : prefetchArt(cache, riwaya, safePage, signal)
}

export async function prefetchMushafPage(riwaya: RiwayaId, page: number, signal?: AbortSignal): Promise<boolean> {
  const text = await prefetchMushafPagePart(riwaya, page, 'text', signal)
  if (text !== 'saved') return false
  return (await prefetchMushafPagePart(riwaya, page, 'art', signal)) === 'saved'
}

/**
 * صفحات رسم حُفظت قبل التقريب تأكل ~١٥٧ كيلوبايت للصفحة فتمنع بقية
 * المصحف من الدخول في مساحة سفاري. تُعاد كتابتها محليًا مقربة (~٥٤)
 * دون أي شبكة، فتتحرر المساحة ويكمل التحميل التلقائي الباقي.
 */
export async function compactStoredMushafArt(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return
  const cache = await caches.open(MUSHAF_PAGE_CACHE).catch(() => null)
  if (!cache) return
  for (const request of await cache.keys().catch(() => [] as Request[])) {
    try {
      const url = new URL(request.url)
      if (!url.pathname.startsWith('/api/mushaf-svg')) continue
      // رسم بإصدار قديم (تقريب أتلف الحروف) يُحذف ليُعاد تنزيله سليمًا
      // صامتًا، ولا يبقى آكلًا مساحة سفاري.
      const current = url.pathname === '/api/mushaf-svg-hafs'
        ? url.searchParams.get('v') === '3'
        : url.searchParams.get('v') === '6'
      if (!current) { await cache.delete(request); continue }
      const stored = await cache.match(request)
      if (!stored) continue
      const blob = await stored.clone().blob()
      if (blob.size <= 90 * 1024) continue
      const data = await readCachedJson(stored).catch(() => null) as { success?: unknown; svg?: unknown } | null
      if (!data?.success || typeof data.svg !== 'string') continue
      await storeJsonCompressed(cache, request.url, { ...data, svg: compactSvgArt(data.svg) })
    } catch { /* صفحة واحدة متعثرة لا توقف الباقي */ }
  }
}
