import { NextResponse } from 'next/server'
import { edgeCacheMatch, edgeCachePut } from '@/lib/server/edge-cache'
export const dynamic = 'force-dynamic'

const REPOSITORY = 'PSYMOHAMEDABOZAID/samee3'
const APK_URL = `https://github.com/${REPOSITORY}/releases/download/samee3-tv/SAMEE3-TV.apk`
const WEBOS_URL = `https://github.com/${REPOSITORY}/releases/download/samee3-tv/SAMEE3-webOS.ipk`
const HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': 'SAMEE3-TV-Release' }
const CACHE_PATH = 'tv-release/v2'
const LAST_GOOD_PATH = 'tv-release/v2-last-good'

/** GitHub API is rate-limited/blocked from Worker egress (apk:null live even
 * though the release asset exists), so fall back to probing the download
 * URL directly with HEAD. */
async function exists(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      headers: HEADERS,
      signal: AbortSignal.timeout(7000),
    })
    return response.status >= 200 && response.status < 400
  } catch {
    return false
  }
}

async function resolve(): Promise<{ apk: string | null; webos: string | null }> {
  try {
    const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases/tags/samee3-tv`, {
      headers: HEADERS,
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    })
    if (response.ok) {
      const data = await response.json() as { assets?: { name: string; state: string; size: number; browser_download_url: string }[] }
      const asset = data.assets?.find(item => item.name === 'SAMEE3-TV.apk' && item.state === 'uploaded' && item.size > 1000000 && item.browser_download_url === APK_URL)
      const webos = data.assets?.find(item => item.name === 'SAMEE3-webOS.ipk' && item.state === 'uploaded' && item.size > 1000 && item.browser_download_url === WEBOS_URL)
      if (asset && webos) return { apk: APK_URL, webos: WEBOS_URL }
      if (asset || webos) {
        const [apkOk, webosOk] = await Promise.all([
          asset ? Promise.resolve(true) : exists(APK_URL),
          webos ? Promise.resolve(true) : exists(WEBOS_URL),
        ])
        return { apk: apkOk ? APK_URL : null, webos: webosOk ? WEBOS_URL : null }
      }
    }
  } catch { /* fall through to HEAD probe */ }
  const [apk, webos] = await Promise.all([exists(APK_URL), exists(WEBOS_URL)])
  return { apk: apk ? APK_URL : null, webos: webos ? WEBOS_URL : null }
}

export async function GET() {
  const cached = await edgeCacheMatch(CACHE_PATH)
  if (cached) return cached
  const result = await resolve()
  if (result.apk || result.webos) {
    const response = NextResponse.json(result, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' },
    })
    await edgeCachePut(CACHE_PATH, response)
    await edgeCachePut(LAST_GOOD_PATH, NextResponse.json(result, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    }))
    return response
  }
  const lastGood = await edgeCacheMatch(LAST_GOOD_PATH)
  if (lastGood) {
    return new Response(await lastGood.text(), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' },
    })
  }
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
}
