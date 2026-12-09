'use client'

// Root crash fallback: renders without the root layout, so it must not rely on
// Tailwind chunks (a failed chunk may be exactly why we are here). Inline styles only.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#faf7ef', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ textAlign: 'center', padding: '24px', maxWidth: '360px' }}>
          <p style={{ fontSize: '18px', fontWeight: 800, color: '#194f43', margin: '0 0 12px' }}>حصلت مشكلة في فتح التطبيق</p>
          <p style={{ fontSize: '14px', lineHeight: 1.9, color: '#6b7280', margin: '0 0 20px' }}>
            غالبًا بسبب ضعف الاتصال بالإنترنت. حاول مرة أخرى.
          </p>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{ minHeight: '44px', borderRadius: '12px', border: 0, background: '#194f43', color: '#fff', padding: '0 24px', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}
            >
              إعادة المحاولة
            </button>
            <a
              href="/"
              style={{ minHeight: '44px', display: 'inline-flex', alignItems: 'center', borderRadius: '12px', background: '#f7efdf', color: '#194f43', padding: '0 24px', fontSize: '14px', fontWeight: 700, textDecoration: 'none' }}
            >
              الرئيسية
            </a>
          </div>
        </div>
      </body>
    </html>
  )
}
