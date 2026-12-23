export default {
  scheduled(event, env, context) {
    context.waitUntil((async () => {
      if (!env.CRON_SECRET || !env.SAMEE3_ORIGIN) throw new Error('Configure CRON_SECRET and SAMEE3_ORIGIN')
      const origin = new URL(env.SAMEE3_ORIGIN)
      if (origin.protocol !== 'https:') throw new Error('HTTPS is required')
      const request = new Request(new URL('/api/cron/reminders', origin), {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
        signal: AbortSignal.timeout(55000),
      })
      // Prefer the service binding (no public-network round trip, and the
      // call cannot be cancelled by a lost edge connection); fall back to
      // plain fetch when the binding is not configured.
      const response = env.SAMEE3 && typeof env.SAMEE3.fetch === 'function'
        ? await env.SAMEE3.fetch(request)
        : await fetch(request)
      // Always drain the body: leaving it unread cancelled ~8% of cron
      // runs with "Network connection lost" in Cloudflare logs.
      const body = await response.text().catch(() => '')
      if (!response.ok) throw new Error(`Reminder scheduler HTTP ${response.status}${body ? `: ${body.slice(0, 200)}` : ''}`)
    })())
  },
  fetch() { return new Response('SAMEE3 scheduled reminders', { headers: { 'Content-Type': 'text/plain' } }) },
}
