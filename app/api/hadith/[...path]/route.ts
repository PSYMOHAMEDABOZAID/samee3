import { NextResponse } from 'next/server'
import { edgeCacheMatch, edgeCachePut } from '@/lib/server/edge-cache'
export const dynamic = 'force-dynamic'
const BASE = 'https://alfurqan.online/api/v1/hadith'
// Hadith book/chapter content is static; cache it at the edge (workers.dev
// has no zone cache, so s-maxage alone would never store anything).
const CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'
export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  if (!path.length || path.length > 5 || path.some((part) => !/^[a-zA-Z0-9_-]{1,100}$/.test(part))) return NextResponse.json({ error: 'مسار الحديث غير صالح.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  const url = new URL(`${BASE}/${path.map(encodeURIComponent).join('/')}`)
  new URL(request.url).searchParams.forEach((value, key) => { if (['page', 'limit', 'per_page', 'search', 'q'].includes(key) && value.length < 250) url.searchParams.set(key, value) })
  const cachePath = `hadith/v1/${path.join('/')}?${url.searchParams.toString()}`
  const cached = await edgeCacheMatch(cachePath)
  if (cached) return cached
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(18000) })
    if (!response.ok) return NextResponse.json({ error: 'تعذر تحميل الأحاديث من المصدر.' }, { status: response.status >= 400 && response.status < 500 ? response.status : 502, headers: { 'Cache-Control': 'no-store' } })
    const payload: unknown = await response.json()
    const result = NextResponse.json(payload, { headers: { 'Cache-Control': CACHE_CONTROL } })
    await edgeCachePut(cachePath, result)
    return result
  } catch { return NextResponse.json({ error: 'تعذر الاتصال بمصدر الأحاديث. حاول مجددًا أو افتح المحفوظ على جهازك.' }, { status: 502, headers: { 'Cache-Control': 'no-store' } }) }
}
