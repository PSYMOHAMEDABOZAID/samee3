'use client'

import { MUSHAF_PAGE_CACHE, pageDataUrl, pageImageUrl, pageSvgUrl, readingMapUrl, matchPageCache, matchReadingMapCache } from './mushaf-cache'
import type { RiwayaId } from './Samee3DataAdapter'

/**
 * Page prefetch extracted from the mushaf screen so the global download
 * manager can run it from any route. A page counts as saved only when every
 * part the reader needs offline (text JSON + SVG, plus the page image for
 * sousi/bazzi) is in Cache Storage and validated.
 */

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

export async function prefetchMushafPage(riwaya: RiwayaId, page: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted || typeof window === 'undefined' || !('caches' in window)) return false
  const safePage = Math.min(604, Math.max(1, Math.floor(page) || 1))
  const cache = await caches.open(MUSHAF_PAGE_CACHE).catch(() => null)
  if (!cache) return false

  try {
    const indexUrl = readingMapUrl(riwaya)
    if (!await matchReadingMapCache(cache, riwaya)) {
      const response = await fetchWithTimeout(indexUrl, { cache: 'force-cache', headers: { Accept: 'application/json' } }, signal)
      if (!response.ok) return false
      const data = await response.clone().json().catch(() => null) as { locations?: unknown } | null
      if (!Array.isArray(data?.locations) || !data.locations.length || signal?.aborted) return false
      await cache.put(indexUrl, response)
    }
  } catch { return false }

  let pageOk = false
  const pageUrl = pageDataUrl(riwaya, safePage)
  try {
    const cached = await matchPageCache(cache, riwaya, safePage)
    if (cached && ayahsOf(await cached.clone().json().catch(() => null)).length) pageOk = true
  } catch { /* fall through to network */ }
  if (!pageOk && navigator.onLine) {
    try {
      const response = await fetchWithTimeout(pageUrl, { cache: 'force-cache', headers: { Accept: 'application/json' } }, signal)
      if (response.ok && ayahsOf(await response.clone().json().catch(() => null)).length) {
        pageOk = true
        try { await cache.put(pageUrl, response) } catch { pageOk = false }
      }
    } catch { /* retry is the manager's job */ }
  }

  let svgOk = false
  const svgUrl = pageSvgUrl(riwaya, safePage)
  try {
    const cachedSvg = await cache.match(svgUrl)
    if (cachedSvg) {
      const data = await cachedSvg.clone().json().catch(() => null) as { success?: unknown; svg?: unknown } | null
      if (data?.success && data?.svg) svgOk = true
    }
  } catch { /* fall through to network */ }
  if (!svgOk && navigator.onLine) {
    try {
      const response = await fetchWithTimeout(svgUrl, { cache: 'force-cache' }, signal)
      if (response.ok) {
        const data = await response.clone().json().catch(() => null) as { success?: unknown; svg?: unknown } | null
        if (data?.success && data?.svg) {
          svgOk = true
          try { await cache.put(svgUrl, response) } catch { svgOk = false }
        }
      }
    } catch { /* retry is the manager's job */ }
  }

  let imageOk = true
  if (riwaya === 'sousi' || riwaya === 'bazzi') {
    imageOk = false
    const imageUrl = pageImageUrl(riwaya, safePage)
    try {
      const cachedImage = await cache.match(imageUrl)
      if (cachedImage?.ok && (cachedImage.headers.get('content-type') || '').startsWith('image/')) imageOk = true
    } catch { /* fall through to network */ }
    if (!imageOk && navigator.onLine) {
      try {
        const response = await fetchWithTimeout(imageUrl, { cache: 'force-cache' }, signal)
        if (response.ok && (response.headers.get('content-type') || '').startsWith('image/')) {
          await cache.put(imageUrl, response).then(() => { imageOk = true }).catch(() => undefined)
        }
      } catch { /* retry is the manager's job */ }
    }
  }

  return pageOk && svgOk && imageOk
}
