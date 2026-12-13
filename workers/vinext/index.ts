import app from 'vinext/server/fetch-handler'

const NODE_ORIGIN = 'https://samee3.onrender.com'
const NODE_ROUTES: Readonly<Record<string, readonly string[]>> = {
  '/api/account/delete': ['POST'],
  '/api/admin/app-stats': ['GET'],
  '/api/cron/reminders': ['GET', 'POST'],
  '/api/installations': ['POST'],
  '/api/web-push': ['GET', 'POST'],
}
const FORWARD_HEADERS = ['authorization', 'content-type', 'origin', 'sec-fetch-site']
const reply = (status: number, error: string, extra?: Record<string, string>) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store', ...extra } })

export default {
  async fetch(request: Request, ...args: Parameters<typeof app.fetch> extends [Request, ...infer A] ? A : never): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname.replace(/\/$/, '')
    const methods = NODE_ROUTES[path]
    if (!Object.hasOwn(NODE_ROUTES, path) || !methods) return app.fetch(request, ...args)
    if (!methods.includes(request.method)) return reply(405, 'METHOD_NOT_ALLOWED', { Allow: methods.join(', ') })
    // Leave the original Origin intact. Render must authorize the exact deployed Worker
    // origin using SAMEE3_PUBLIC_ORIGIN; never manufacture trusted headers.
    if (request.method === 'POST' && path !== '/api/cron/reminders' &&
        (request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site')) {
      return reply(403, 'FORBIDDEN')
    }
    const headers = new Headers()
    for (const name of FORWARD_HEADERS) {
      const value = request.headers.get(name)
      if (value !== null) headers.set(name, value)
    }
    try {
      const result = await fetch(NODE_ORIGIN + path + url.search, {
        method: request.method,
        body: request.method === 'POST' ? request.body : undefined,
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(75_000),
      })
      if (!result.headers.get('content-type')?.includes('application/json')) {
        return reply(502, 'BACKEND_UNAVAILABLE')
      }
      return new Response(result.body, { status: result.status, headers: {
        'Content-Type': result.headers.get('content-type')!,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      } })
    } catch {
      return reply(502, 'BACKEND_UNAVAILABLE')
    }
  },
}
