import { NextRequest, NextResponse } from 'next/server'
import { restDb, restConfigured } from '@/lib/server/firestore-rest'
import { limitedJson, sameOrigin } from '@/lib/server/http'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const json = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: { 'Cache-Control': 'no-store' } })

export function GET() {
  return json({ error: 'METHOD_NOT_ALLOWED' }, 405)
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: 'FORBIDDEN' }, 403)
  if (!restConfigured()) return json({ error: 'NOT_CONFIGURED' }, 503)
  let body: Record<string, unknown>
  try {
    body = await limitedJson(request, 2048)
  } catch {
    return json({ error: 'INVALID' }, 400)
  }
  if (typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/.test(body.id)
    || !['ios', 'android', 'desktop', 'tv'].includes(String(body.platform))
    || !['appinstalled', 'standalone', 'native'].includes(String(body.evidence))) {
    return json({ error: 'INVALID' }, 400)
  }
  try {
    const db = restDb(), reference = db.doc(`appInstallations/${body.id}`)
    await db.runTransaction(async tx => {
      const existing = await tx.get(reference), metrics = db.doc('appMetrics/installations')
      if (existing.exists) {
        if (Date.now() - Number(existing.data()?.lastSeenAt || 0) > 86400000) {
          tx.update(reference, { lastSeenAt: Date.now() })
        }
        return
      }
      const totals = await tx.get(metrics)
      const current = totals.data() || {}
      const platforms = current.platforms && typeof current.platforms === 'object'
        ? { ...(current.platforms as Record<string, unknown>) } : {}
      const platform = String(body.platform)
      platforms[platform] = Number(platforms[platform] || 0) + 1
      tx.set(reference, { platform, evidence: body.evidence, createdAt: Date.now(), lastSeenAt: Date.now() })
      // Full platforms map: the REST merge mask is top-level only, so a
      // partial nested map would drop the other platforms' counters.
      tx.set(metrics, {
        total: Number(current.total || 0) + 1,
        platforms,
        ...(totals.exists ? {} : { startedAt: new Date() }),
        updatedAt: new Date(),
      }, { merge: true })
    })
    return json({ ok: true })
  } catch { return json({ error: 'RETRY_LATER' }, 503) }
}
