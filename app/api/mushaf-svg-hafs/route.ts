import { NextRequest, NextResponse } from 'next/server'
import { gunzipSync } from 'node:zlib'
import { GET as originalSvgRoute } from '../mushaf-svg/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/*
 * رسم صفحة حفص (~600 كيلوبايت لكل صفحة) مبني مسبقًا ومضغوط في
 * public/quran-svg/hafs/<page>.json.gz. طبقة الأصول لا تسمح بإرسال
 * Content-Encoding من ملف _headers، فنمرّر نفس البايتات من هنا مع الهيدر
 * الصحيح: من غير فك ضغط، ومن غير JSON.stringify، ومن غير regex على 600 كيلو،
 * فتكلفة المعالج تبقى بعيدة عن حد الخطة المجانية (10ms).
 *
 * المحتوى مطابق حرفيًا لما كان يرجعه /api/mushaf-svg لحفص. ولو تعذّر الوصول
 * للملف الثابت لأي سبب، نرجع للراوت الأصلي حتى لا تظهر صفحة مكسورة أبدًا.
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
    // قراءة الملف من طبقة الأصول مباشرة عبر ASSETS binding: fetch عادي لنفس
    // العنوان يعود للـWorker نفسه (open-next يعيد كتابة المسارات) ويفشل.
    const host =
      request.headers.get('host') ||
      request.headers.get('x-forwarded-host') ||
      new URL(request.url).host
    const protocol = host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https'
    const assetUrl = `${protocol}://${host}/quran-svg/hafs/${page}.json.gz`

    let assets: { fetch: (input: Request) => Promise<Response> } | null = null
    try {
      const mod = await import('@opennextjs/cloudflare')
      const context = await mod.getCloudflareContext({ async: true })
      assets = (context?.env as { ASSETS?: { fetch: (input: Request) => Promise<Response> } })?.ASSETS ?? null
    } catch {
      assets = null
    }

    const asset = assets
      ? await assets.fetch(new Request(assetUrl))
      : await fetch(assetUrl, { cache: 'no-store' })

    if (asset.ok) {
      // فك الضغط فقط: ~165 كيلوبايت ← 600 كيلوبايت، أرخص بكتير من إعادة
      // بناء الـSVG (fetch + regex + JSON.stringify ≈ 18ms).
      // لا نرسل Content-Encoding: gzip لأن الحافة تعيد ضغط الرد بنفسها
      // فتصبح البايتات مضغوطة مرتين ويفشل JSON.parse في المتصفح.
      const body = gunzipSync(Buffer.from(await asset.arrayBuffer())).toString('utf8')
      if (body.startsWith('{"success":true')) {
        return new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      }
    }
  } catch {
    // نسقط للراوت الأصلي بدل إظهار صفحة مكسورة.
  }

  return originalSvgRoute(request)
}
