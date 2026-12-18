import rawConfig from '@/public/app-downloads.json'
import { parseDownloadConfig, resolveDownloads, type AppDownloads } from '@/lib/app-downloads'
import { edgeCacheMatch, edgeCachePut } from '@/lib/server/edge-cache'

const config = parseDownloadConfig(rawConfig)
const CACHE_PATH = 'app-downloads/v3'
const LAST_GOOD_PATH = 'app-downloads/v3-last-good'

function anyAvailable(downloads: AppDownloads): boolean {
  return [...downloads.windows, ...downloads.macos].some((entry) => entry.available)
}

/** GitHub's API is rate-limited/blocked from Worker egress intermittently,
 * which made known downloads flap available:false. The direct release URL
 * is reliable, so probe it with HEAD when the API check finds nothing. */
async function probe(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: 'HEAD', redirect: 'manual',
      headers: { 'User-Agent': 'Samee3-App-Downloads' },
      signal: AbortSignal.timeout(7000),
    })
    return response.status >= 200 && response.status < 400
  } catch { return false }
}

async function resolve(): Promise<AppDownloads> {
  let downloads: AppDownloads | null = null
  try {
    const response = await fetch(`https://api.github.com/repos/${config.repository}/releases/tags/${config.releaseTag}`, {
      cache: 'no-store', signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Samee3-App-Downloads' },
    })
    if (response.ok) downloads = resolveDownloads(config, await response.json())
  } catch { /* fall through to the HEAD probe */ }
  if (downloads && anyAvailable(downloads)) return downloads
  const probed = resolveDownloads(config, null)
  await Promise.all([...probed.windows, ...probed.macos].map(async (entry) => {
    const url = `https://github.com/${config.repository}/releases/download/${config.releaseTag}/${entry.assetName}`
    if (await probe(url)) { entry.available = true; entry.url = url }
  }))
  return anyAvailable(probed) ? probed : (downloads ?? probed)
}

export async function GET() {
  const cached = await edgeCacheMatch(CACHE_PATH)
  if (cached) return cached
  const downloads = await resolve()
  if (anyAvailable(downloads)) {
    const response = Response.json(downloads, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' },
    })
    await edgeCachePut(CACHE_PATH, response)
    // Long-lived copy so a later GitHub outage never hides known downloads.
    await edgeCachePut(LAST_GOOD_PATH, Response.json(downloads, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    }))
    return response
  }
  const lastGood = await edgeCacheMatch(LAST_GOOD_PATH)
  if (lastGood) {
    const body = await lastGood.text()
    return new Response(body, {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' },
    })
  }
  return Response.json(downloads, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
