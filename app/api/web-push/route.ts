import { NextRequest, NextResponse } from 'next/server'
import { limitedJson, sameOrigin } from '@/lib/server/http'
import { validatePushConfiguration } from '@/lib/server/push-config'
// lib/server/web-push pulls firebase-admin/web-push, whose module load
// crashes on Workers; load it lazily inside POST only.
const pushConfiguration = () => { const k = validatePushConfiguration(process.env); return !k.ok ? k : (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)) ? k : { ok: false, code: 'MISSING_SERVER_CREDENTIALS' } as const }
import { parseWebSettings } from '@/lib/web-reminders'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
function failureDetails(error: unknown) {
  const record = error && typeof error === 'object' ? error as Record<string, unknown> : {}
  const message = error instanceof Error ? error.message : ''
  let category = error instanceof SyntaxError ? 'INVALID_JSON' : 'UNCLASSIFIED'
  if (/vapid.*private.?key/i.test(message)) category = 'INVALID_VAPID_PRIVATE_KEY'
  else if (/vapid.*public.?key/i.test(message)) category = 'INVALID_VAPID_PUBLIC_KEY'
  else if (/subject/i.test(message)) category = 'INVALID_VAPID_SUBJECT'
  else if (/invalid signature/i.test(message)) category = 'INVALID_SIGNATURE'
  const code = typeof record.code === 'number' && Number.isFinite(record.code) ? record.code
    : typeof record.code === 'string' && /^(?:ERR_[A-Z0-9_]+|(?:auth|app|firestore)\/[a-z0-9-]+|[A-Z_]{1,40})$/.test(record.code) ? record.code : null
  const statusCode = typeof record.statusCode === 'number' && Number.isInteger(record.statusCode)
    && record.statusCode >= 100 && record.statusCode <= 599 ? record.statusCode : null
  const knownReasons = ['VapidPkHashMismatch', 'BadJwtToken', 'BadAuthorizationHeader', 'ExpiredProviderToken', 'InvalidProviderToken', 'BadDeviceToken', 'DeviceTokenNotForTopic', 'TopicDisallowed', 'Unregistered', 'UnauthorizedRegistration', 'InvalidRegistration', 'MismatchSenderId', 'NotRegistered']
  const body = typeof record.body === 'string' ? record.body.slice(0, 4096) : ''
  const providerReason = knownReasons.find(reason => body.includes(reason)) || null
  // Never log the raw error, body, headers, endpoint, keys, or credentials.
  return { category, code, statusCode, providerReason }
}
export function GET() {
  const status = pushConfiguration()
  return json({ configured: status.ok, publicKey: status.ok ? process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_KEY : null,
    code: status.code, error: status.ok ? null : 'إعداد الإشعارات على الخادم غير صالح. يلزم مراجعة مفتاحي VAPID معًا وإعادة النشر من الإدارة.' })
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: 'هذا الطلب يجب أن يأتي من تطبيق سميع.' }, 403)
  if (!pushConfiguration().ok) return json({ error: 'إشعارات الويب تحتاج إكمال إعداد الخادم من الإدارة.' }, 503)
  const { authorizedSubscription, registerWebPush, sendWebNotification, validSubscription, webPushSchedulerStatus } = await import('@/lib/server/web-push')
  let action = 'parse'
  try {
    const body = await limitedJson(request)
    if (['subscribe', 'test', 'status', 'unsubscribe'].includes(String(body.action))) action = String(body.action)
    if (body.action === 'subscribe') {
      const settings = parseWebSettings(body.settings), subscription = validSubscription(body.subscription)
      return json(await registerWebPush(subscription, settings, typeof body.token === 'string' ? body.token : undefined))
    }
    const { reference, data } = await authorizedSubscription(String(body.id || ''), String(body.token || ''))
    if (body.action === 'unsubscribe') { await reference.delete(); return json({ ok: true }) }
    if (body.action === 'test') {
      const allowed = await reference.firestore.runTransaction(async tx => {
        const latest = await tx.get(reference)
        if (Number(latest.data()?.lastTestAt || 0) > Date.now() - 30000) return false
        tx.update(reference, { lastTestAt: Date.now() }); return true
      })
      if (!allowed) return json({ error: 'انتظر نصف دقيقة قبل تكرار الاختبار.' }, 429)
      const response = await sendWebNotification(data.subscription, { title: 'اختبار إشعارات سميع', body: 'هذا اختبار وصول إشعار من الخادم إلى هذا الجهاز.', url: '/notifications', tag: `samee3-test-${Date.now()}` })
      return json({ ok: true, accepted: true, providerStatus: response.statusCode, scheduler: await webPushSchedulerStatus() })
    }
    if (body.action === 'status') return json({ next: (data.events || []).slice(0, 8), lastError: data.lastError || '', scheduler: await webPushSchedulerStatus() })
    return json({ error: 'طلب غير صالح.' }, 400)
  } catch (error) {
    console.error('SAMEE3_WEB_PUSH_FAILURE', { action, ...failureDetails(error) })
    const message = error instanceof Error ? error.message : ''
    if (message === 'UNAUTHORIZED') return json({ error: 'الاشتراك غير متاح. فعّل الإشعارات من جديد.' }, 401)
    if (/إعدادات|اختر|اكتب|حدد|إحداثيات|المنطقة|المفاتيح|مفاتيح|اشتراك|عنوان|خدمة|راجع|بداية|أعد إيقاف/.test(message)) return json({ error: message }, 400)
    return json({ error: 'تعذر حفظ أو إرسال الإشعارات. تحقق من الاتصال وإعداد الخادم ثم أعد المحاولة.' }, 502)
  }
}
