import { NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'

const REPOSITORY = 'PSYMOHAMEDABOZAID/samee3'
const APK_URL = `https://github.com/${REPOSITORY}/releases/download/samee3-tv/SAMEE3-TV.apk`
const WEBOS_URL = `https://github.com/${REPOSITORY}/releases/download/samee3-tv/SAMEE3-webOS.ipk`
const HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': 'SAMEE3-TV-Release' }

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

export async function GET() {
  try {
    const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases/tags/samee3-tv`, {
      headers: HEADERS,
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(7000),
    })
    if (response.ok) {
      const data = await response.json() as { assets?: { name: string; state: string; size: number; browser_download_url: string }[] }
      const asset = data.assets?.find(item => item.name === 'SAMEE3-TV.apk' && item.state === 'uploaded' && item.size > 1000000 && item.browser_download_url === APK_URL)
      const webos = data.assets?.find(item => item.name === 'SAMEE3-webOS.ipk' && item.state === 'uploaded' && item.size > 1000 && item.browser_download_url === WEBOS_URL)
      if (asset || webos) {
        return NextResponse.json({ apk: asset ? APK_URL : null, webos: webos ? WEBOS_URL : null })
      }
    }
  } catch { /* fall through to HEAD probe */ }
  const [apk, webos] = await Promise.all([exists(APK_URL), exists(WEBOS_URL)])
  return NextResponse.json({ apk: apk ? APK_URL : null, webos: webos ? WEBOS_URL : null })
}
