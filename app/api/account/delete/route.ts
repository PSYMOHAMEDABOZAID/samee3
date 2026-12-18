import { NextRequest, NextResponse } from 'next/server'
import { sameOrigin } from '@/lib/server/http'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Deletes the signed-in user's own account and data. The user must have signed in again within the last 5 minutes.
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
  const authorization = request.headers.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  try {
    // firebase-admin crashes on module load under Workers; import lazily so
    // the guards above answer with JSON instead of a bare 500.
    const { adminConfigured, serverAuth, serverDb } = await import('@/lib/server/firebase-admin')
    if (!adminConfigured()) return NextResponse.json({ error: 'NOT_CONFIGURED' }, { status: 503 })
    const token = await serverAuth().verifyIdToken(authorization.slice(7), true)
    if (Date.now() / 1000 - Number(token.auth_time || 0) > 300) return NextResponse.json({ error: 'REAUTH_REQUIRED' }, { status: 401 })
    const db = serverDb(), uid = token.uid
    const profile = await db.doc(`users/${uid}`).get()
    if (profile.data()?.role === 'admin') return NextResponse.json({ error: 'ADMIN_ACCOUNT' }, { status: 403 })
    await db.recursiveDelete(db.doc(`conversations/${uid}`))
    await db.recursiveDelete(db.doc(`users/${uid}`))
    await serverAuth().deleteUser(uid)
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return NextResponse.json({ error: 'RETRY_LATER' }, { status: 503 }) }
}
