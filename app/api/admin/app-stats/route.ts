import { NextRequest, NextResponse } from 'next/server'
import { countRestCollection, requireRestAdmin, restConfigured, restDb } from '@/lib/server/firestore-rest'
import { validatePushConfiguration } from '@/lib/server/push-config'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Same check as lib/server/web-push pushConfigured(), without importing
// that module (it pulls the web-push package) just for a boolean.
const pushConfigured = () => validatePushConfiguration(process.env).ok && restConfigured()

export async function GET(request: NextRequest) {
  // Firestore/Auth over REST + WebCrypto: firebase-admin crashes on
  // module load under Workers (gRPC), which made this route return 502.
  if (!(request.headers.get('authorization') || '').startsWith('Bearer ')) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  }
  if (!restConfigured()) return NextResponse.json({ error: 'إحصاءات التثبيت تحتاج إعداد حساب خدمة Firebase على الخادم.' }, { status: 503 })
  try { await requireRestAdmin(request) } catch { return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 403 }) }
  try {
    const db = restDb()
    const [installations, scheduler, subscriptions] = await Promise.all([
      db.doc('appMetrics/installations').get(),
      db.doc('appMetrics/pushScheduler').get(),
      countRestCollection('webPushSubscriptions'),
    ])
    return NextResponse.json({ installations: installations.data() || { total: 0, platforms: {} }, scheduler: scheduler.data() || null, subscriptions, pushConfigured: pushConfigured() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return NextResponse.json({ error: 'تعذر تحديث الإحصاءات الآن.' }, { status: 502 }) }
}
