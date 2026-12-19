// app/layout.tsx
import './globals.css'
import type { Metadata, Viewport } from 'next'
import { Suspense, type ReactNode } from 'react'
import { AuthProvider } from '@/context/AuthContext'
import BottomNav from '@/components/BottomNav'
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration'
import ConnectionBanner from '@/components/ConnectionBanner'
import OfflineBootstrap from '@/components/OfflineBootstrap'
import AudioFocus from '@/components/AudioFocus'
import RiwayatDownloadStatus from '@/components/RiwayatDownloadStatus'
import DownloadManagerStatus from '@/components/DownloadManagerStatus'
import NowPlayingReturn from '@/components/NowPlayingReturn'
import AppExperience from '@/components/AppExperience'
import Samee3WidgetSync from '@/components/Samee3WidgetSync'
import PersistentAudioPlayer from '@/components/PersistentAudioPlayer'
import Samee3SleepTimer from '@/components/Samee3SleepTimer'
import { APP_BUILD_ID } from '@/lib/app-version'

const iconVersion = encodeURIComponent(APP_BUILD_ID)

export const metadata: Metadata = {
  title: { default: 'مصحف سميع | القرآن الكريم كاملًا بالروايات السبع والتلاوات والأذكار', template: '%s | مصحف سميع' },
  description: 'مصحف سميع: اقرأ القرآن الكريم كاملًا بالروايات السبع، واستمع لتلاوات القرآن، واقرأ أذكار الصباح والمساء والأحاديث، وتابع مواقيت الصلاة وورد الحفظ، مع إمكانية العمل دون إنترنت.',
  applicationName: 'مصحف سميع',
  manifest: '/manifest.json',
  keywords: ['مصحف سميع', 'القرآن الكريم كاملا', 'المصحف', 'قرآن', 'روايات القرآن السبع', 'تلاوات القرآن', 'استماع القرآن', 'أذكار الصباح والمساء', 'مواقيت الصلاة', 'أحاديث', 'حفظ القرآن', 'ورد يومي', 'تحميل القرآن'],
  authors: [{ name: 'مصحف سميع' }], creator: 'مصحف سميع', publisher: 'مصحف سميع',
  robots: { index: true, follow: true },
  verification: { google: 'qrE4ccZqX_xQa2U1ZyFkBdLbonkikdt8X4sVLPxF2w8' },
  icons: {
    apple: [{ url: `/apple-touch-icon.png?v=${iconVersion}`, sizes: '180x180', type: 'image/png' }],
    icon: [
      { url: `/icon-192.png?v=${iconVersion}`, type: 'image/png', sizes: '192x192' },
      { url: `/icon-512.png?v=${iconVersion}`, type: 'image/png', sizes: '512x512' },
      { url: `/icon.svg?v=${iconVersion}`, type: 'image/svg+xml', sizes: 'any' },
    ],
    shortcut: [{ url: `/icon.svg?v=${iconVersion}`, type: 'image/svg+xml', sizes: 'any' }],
  },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'مصحف سميع' },
  formatDetection: { telephone: false },
  metadataBase: new URL('https://samee3.pmz-app.workers.dev'),
  alternates: { canonical: './' },
  openGraph: {
    type: 'website',
    siteName: 'مصحف سميع',
    locale: 'ar_AR',
    url: 'https://samee3.pmz-app.workers.dev/',
    title: 'مصحف سميع — القرآن الكريم كاملًا بالروايات السبع والتلاوات والأذكار',
    description: 'اقرأ القرآن الكريم كاملًا بالروايات السبع، واستمع للتلاوات، واقرأ أذكار الصباح والمساء، وتابع مواقيت الصلاة وورد الحفظ.',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'مصحف سميع' }],
  },
  twitter: {
    card: 'summary',
    title: 'مصحف سميع',
    description: 'مصحف القرآن الكريم والتلاوات والأذكار ومواقيت الصلاة.',
    images: ['/icon-512.png'],
  },
}

export const viewport: Viewport = {
  themeColor: '#8A642D', width: 'device-width', initialScale: 1, viewportFit: 'cover',
}

// ES5-only detector: runs before React. A site that renders but cannot hydrate is not "working".
// The Quran and download portal is plain HTML and cannot enter a redirect loop.
const legacyBrowserDetector = `(function(){
  if (/^\\/legacy(?:\\/|$)/.test(location.pathname)) return;
  var ok = typeof Promise !== 'undefined' && typeof Map !== 'undefined' &&
    typeof Set !== 'undefined' && typeof Symbol !== 'undefined' &&
    typeof fetch === 'function' && typeof AbortController !== 'undefined' &&
    typeof Object.assign === 'function';
  try { if (ok) ok = (new Function('var x={a:{b:1}}; return x?.a?.b ?? 0;'))() === 1; }
  catch(e) { ok = false; }
  if (!ok) location.replace('/legacy/index.html');
})();`

const samee3JsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': 'https://samee3.pmz-app.workers.dev/#website',
      name: 'مصحف سميع',
      alternateName: 'سميع',
      url: 'https://samee3.pmz-app.workers.dev/',
      inLanguage: 'ar',
      description: 'موقع ومنصة سميع القرآنية: المصحف بالروايات، التلاوات، الأذكار، مواقيت الصلاة، الورد والحفظ.',
      publisher: { '@id': 'https://samee3.pmz-app.workers.dev/#organization' },
    },
    {
      '@type': 'Organization',
      '@id': 'https://samee3.pmz-app.workers.dev/#organization',
      name: 'مصحف سميع',
      url: 'https://samee3.pmz-app.workers.dev/',
      logo: 'https://samee3.pmz-app.workers.dev/icon-512.png',
    },
    {
      '@type': 'MobileApplication',
      name: 'مصحف سميع',
      operatingSystem: 'Android',
      applicationCategory: 'LifestyleApplication',
      url: 'https://samee3.pmz-app.workers.dev/downloads',
      installUrl: 'https://play.google.com/store/apps/details?id=app.samee3.quran',
      inLanguage: 'ar',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="ar" dir="rtl">
    <head><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(samee3JsonLd) }} /><script dangerouslySetInnerHTML={{ __html: legacyBrowserDetector }} /><script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('samee3_dark_v1')==='1')document.documentElement.classList.add('samee3-dark')}catch(e){}" }} /></head>
    <body className="min-h-screen antialiased">
      <noscript>
        <div style={{ padding: '16px', textAlign: 'center', background: '#194f43', color: '#fff' }}>
          هذا المتصفح لا يشغّل JavaScript. يمكنك استخدام <a href="/legacy/index.html" style={{ color: '#f7d992', textDecoration: 'underline' }}>سميع للأجهزة القديمة</a> لقراءة المصحف وتحميل التطبيقات.
        </div>
      </noscript>
      <AuthProvider>
        <div className="min-h-screen">
          <Suspense fallback={<div dir="rtl" className="flex min-h-screen items-center justify-center text-[#8a642d]">جارٍ فتح سميع…</div>}>
            {children}
          </Suspense>
        </div>
        <BottomNav />
        <ServiceWorkerRegistration />
        <ConnectionBanner />
        <OfflineBootstrap />
        <AudioFocus />
        <RiwayatDownloadStatus />
        <DownloadManagerStatus />
        <Suspense fallback={null}><NowPlayingReturn /></Suspense>
        <AppExperience />
        <Samee3WidgetSync />
        <Suspense fallback={null}><PersistentAudioPlayer /></Suspense>
        <Suspense fallback={null}><Samee3SleepTimer /></Suspense>
      </AuthProvider>
    </body>
  </html>
}
