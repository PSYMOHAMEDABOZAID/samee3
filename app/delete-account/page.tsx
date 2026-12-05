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
        <li>افتح التطبيق أو الموقع وسجّل الدخول.</li>
        <li>اذهب إلى صفحة <a href="/profile">الملف الشخصي</a> ثم اضغط «حذف حسابي» في آخر الصفحة.</li>
        <li>اكتب كلمة المرور للتأكيد، ثم «حذف نهائي». يُحذف الحساب فورًا ولا يمكن التراجع.</li>
      </ol>
      <p>إن لم تستطع الدخول، سجّل الدخول عبر «نسيت كلمة المرور» ثم احذف الحساب، أو راسلنا على <a href="mailto:Abo3bdalr7man5080@gmail.com">Abo3bdalr7man5080@gmail.com</a> من البريد المسجّل به الحساب.</p>
      <h2>ما الذي يُحذف</h2>
      <p>الاسم والبريد الإلكتروني وحساب الدخول وتقدّم المكتبة والشهادات والمحفوظات والرسائل.</p>
      <p>البيانات المحفوظة على جهازك فقط (مثل الروايات المحمّلة) تُمسح بحذف التطبيق أو مسح بياناته.</p>
      <p>
        سياسة الخصوصية الكاملة: <a href="/privacy">/privacy</a>
      </p>
    </main>
  )
}
