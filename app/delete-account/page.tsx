import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'طلب حذف الحساب',
  description: 'كيفية طلب حذف حساب مصحف سميع وبياناته',
}

export default function DeleteAccountPage() {
  return (
    <main dir="rtl" lang="ar" style={{ maxWidth: 760, margin: '0 auto', padding: '24px 18px 120px', lineHeight: 2, fontSize: 17 }}>
      <h1 style={{ fontSize: 28 }}>طلب حذف الحساب — مصحف سميع</h1>
      <p>
        إن أنشأت حسابًا في «مصحف سميع» (تطبيق أندرويد app.samee3.quran أو الموقع)، يمكنك طلب حذفه مع بياناته.
      </p>
      <h2>الخطوات</h2>
      <ol>
        <li>سجّل الدخول إلى حسابك ثم افتح صفحة <a href="/messages">الرسائل</a>.</li>
        <li>أرسل رسالة بعنوان «حذف الحساب» من البريد المسجّل به الحساب.</li>
        <li>نحذف الحساب والبيانات المرتبطة به ونؤكد لك الحذف.</li>
      </ol>
      <h2>ما الذي يُحذف</h2>
      <p>الاسم والبريد الإلكتروني وحساب الدخول وتقدّم المكتبة والشهادات والمحفوظات والرسائل واشتراك الإشعارات.</p>
      <p>البيانات المحفوظة على جهازك فقط (مثل الروايات المحمّلة) تُمسح بحذف التطبيق أو مسح بياناته.</p>
      <p>
        سياسة الخصوصية الكاملة: <a href="/privacy">/privacy</a>
      </p>
    </main>
  )
}
