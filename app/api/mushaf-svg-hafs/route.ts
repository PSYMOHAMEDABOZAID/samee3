import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/*
 * رسم صفحة حفص (~600 كيلوبايت لكل صفحة) مبني مسبقًا ومضغوط في
 * public/quran-svg/hafs/<page>.json.gz. طبقة الأصول لا تسمح بإرسال
 * Content-Encoding من ملف _headers، فنمرّر نفس البايتات من هنا مع الهيدر
 * الصحيح. لا فك ضغط ولا JSON.stringify ولا regex: تمرير بايتات فقط، فتكلفة
 * المعالج تبقى بعيدة عن حد الخطة المجانية (10ms).
 *
 * المحتوى مطابق حرفيًا لما كان يرجعه /api/mushaf-svg لحفص، والراوت الأصلي
 * باقٍ كما هو لبقية الروايات وللاستخدام المباشر.
 */
export async function GET(request: NextRequest) {
  const page = Number(request.nextUrl.searchParams.get('page') || '1')

  if (!Number.isInteger(page) || page < 1 || page > 604) {
    return NextResponse.json(
      { error: 'رقم الصفحة غير صحيح.', page },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  try {
    const asset = await fetch(
      new URL(`/quran-svg/hafs/${page}.json.gz`, request.url),
      { cache: 'no-store' },
    )

    if (!asset.ok || !asset.body) {
      return NextResponse.json(
        { error: 'تعذر تحميل صفحة المصحف.', page },
        { status: 502, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return new Response(asset.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Encoding': 'gzip',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return NextResponse.json(
      { error: 'تعذر تحميل صفحة المصحف.', page },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
