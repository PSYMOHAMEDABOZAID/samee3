import { NextRequest, NextResponse } from 'next/server'
import { sameOrigin } from '@/lib/server/http'
import {
  deleteRestAuthUser,
  recursiveDeleteRest,
  restConfigured,
  restDb,
  verifyRestIdToken,
} from '@/lib/server/firestore-rest'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Deletes the signed-in user's own account and data. The user must have signed in again within the last 5 minutes.
// Auth/Firestore over REST + WebCrypto: firebase-admin crashes on module
// load under Workers (gRPC), which made this route return 503.
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
  const authorization = request.headers.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  try {
    if (!restConfigured()) return NextResponse.json({ error: 'NOT_CONFIGURED' }, { status: 503 })
    const token = await verifyRestIdToken(authorization.slice(7), true)
    if (Date.now() / 1000 - Number(token.auth_time || 0) > 300) return NextResponse.json({ error: 'REAUTH_REQUIRED' }, { status: 401 })
    const uid = token.uid
    const profile = await restDb().doc(`users/${uid}`).get()
    if (profile.data()?.role === 'admin') return NextResponse.json({ error: 'ADMIN_ACCOUNT' }, { status: 403 })
    await recursiveDeleteRest(`conversations/${uid}`)
    await recursiveDeleteRest(`users/${uid}`)
    await deleteRestAuthUser(uid)
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return NextResponse.json({ error: 'RETRY_LATER' }, { status: 503 }) }
}
