import { NextRequest, NextResponse } from 'next/server'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  // firebase-admin crashes on module load under Workers; answer unauthenticated
  // requests with JSON first and import it lazily only for real admin calls.
  if (!(request.headers.get('authorization') || '').startsWith('Bearer ')) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  }
  let admin: typeof import('@/lib/server/firebase-admin')
  let pushConfigured: typeof import('@/lib/server/web-push').pushConfigured
  try {
    admin = await import('@/lib/server/firebase-admin')
    pushConfigured = (await import('@/lib/server/web-push')).pushConfigured
  } catch {
    return NextResponse.json({ error: 'تعذر تحديث الإحصاءات الآن.' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
  if (!admin.adminConfigured()) return NextResponse.json({ error: 'إحصاءات التثبيت تحتاج إعداد حساب خدمة Firebase على الخادم.' }, { status: 503 })
  try { await admin.requireServerAdmin(request) } catch { return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 403 }) }
  try {
    const db = admin.serverDb()
    const results = await Promise.all([db.doc('appMetrics/installations').get(), db.doc('appMetrics/pushScheduler').get(), db.collection('webPushSubscriptions').count().get()])
    return NextResponse.json({ installations: results[0].data() || { total: 0, platforms: {} }, scheduler: results[1].data() || null, subscriptions: results[2].data().count, pushConfigured: pushConfigured() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return NextResponse.json({ error: 'تعذر تحديث الإحصاءات الآن.' }, { status: 502 }) }
}
