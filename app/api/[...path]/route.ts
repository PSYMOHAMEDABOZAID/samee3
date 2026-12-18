import { NextResponse } from 'next/server'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Unknown /api/* paths return JSON, not the heavy HTML 404 page.
// Next.js routing prefers every concrete API route over this catch-all.
function notFound() {
  return NextResponse.json(
    { error: 'NOT_FOUND', message: 'مسار API غير موجود.' },
    { status: 404, headers: { 'Cache-Control': 'no-store' } },
  )
}
export const GET = notFound
export const POST = notFound
export const PUT = notFound
export const PATCH = notFound
export const DELETE = notFound
