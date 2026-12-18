import { adhkarPublicOrigin, filterAdhkarAudio, simpleAdhkarAudio } from '@/lib/adhkar-developer-api'
import { adhkarApiOptions, adhkarApiResponse } from '@/lib/adhkar-api-response'
import { edgeCacheMatch, edgeCachePut } from '@/lib/server/edge-cache'
export async function GET(request: Request) {
  const url = new URL(request.url)
  // Static versioned dataset; the default page is ~750KB, so serve repeats
  // from the edge cache instead of rebuilding/filtering on every request.
  const cachePath = `adhkar-items/v1?${url.searchParams.toString()}`
  const cached = await edgeCacheMatch(cachePath)
  if (cached) return cached
  try {
    const format = url.searchParams.get('format')
    if (format && format !== 'simple') throw new Error('Invalid format')
    const response = adhkarApiResponse(format === 'simple' ? simpleAdhkarAudio(url.searchParams, adhkarPublicOrigin(process.env.SAMEE3_PUBLIC_ORIGIN)) : filterAdhkarAudio(url.searchParams))
    await edgeCachePut(cachePath, response)
    return response
  }
  catch (error) { return adhkarApiResponse({ error: error instanceof Error ? error.message : 'Invalid query' }, 400) }
}
export const OPTIONS = adhkarApiOptions
