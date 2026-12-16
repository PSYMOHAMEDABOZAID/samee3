// Workers Cache API helper. On workers.dev there is no zone cache in front
// of the Worker, so Cache-Control/s-maxage alone never caches anything and
// every request re-runs the handler (the CPU cost that exceeded the free
// plan's 10ms/invocation limit). caches.default is per-datacenter and keyed
// by a synthetic URL we control; bump the version segment to invalidate.
type EdgeCache = {
  match(request: Request): Promise<Response | undefined>
  put(request: Request, response: Response): Promise<void>
}

function edgeCache(): EdgeCache | null {
  const caches = (globalThis as { caches?: { default?: EdgeCache } }).caches
  return caches?.default ?? null
}

export function edgeCacheKey(path: string): Request {
  return new Request(`https://samee3-edge-cache.internal/${path}`)
}

export async function edgeCacheMatch(path: string): Promise<Response | null> {
  const cache = edgeCache()
  if (!cache) return null
  try {
    const hit = await cache.match(edgeCacheKey(path))
    return hit ?? null
  } catch {
    return null
  }
}

export async function edgeCachePut(path: string, response: Response): Promise<void> {
  const cache = edgeCache()
  if (!cache || !response.ok) return
  try {
    await cache.put(edgeCacheKey(path), response.clone())
  } catch {
    // Caching is best-effort; never fail the request over it.
  }
}
