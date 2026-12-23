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
  title: { default: 'سميع | تطبيق سميع — مصحف سميع والقرآن الكريم بالقراءات والأذكار ومواقيت الصلاة', template: '%s | سميع — مصحف سميع' },
  description: 'سميع — تطبيق سميع ومصحف سميع: اقرأ القرآن الكريم كاملًا بالمصحف الإلكتروني بالقراءات العشر وروايات حفص وورش وقالون والبزي والسوسي، واستمع لتلاوات المنشاوي والعفاسي، واقرأ أذكار الصباح والمساء وحصن المسلم والأحاديث والدروس المختصرة في السيرة النبوية وقصص القرآن وقصص الصحابة، وتابع مواقيت الصلاة والأذان وحفظ القرآن، مجانًا وبدون إنترنت.',
  applicationName: 'سميع — مصحف سميع',
  manifest: '/manifest.json',
  keywords: ["سميع", "تطبيق سميع", "سميع قرآن", "سميع قران", "مصحف سميع", "تطبيق مصحف سميع", "القرآن الكريم", "القران الكريم", "المصحف", "مصحف", "قرآن", "قران", "قراءات", "القراءات", "القراءات العشر", "القراءات السبع", "روايات القرآن", "رواية حفص", "حفص", "ورش", "قالون", "البزي", "السوسي", "الدوري", "شعبة", "خلف", "خلاد", "الكسائي", "حمزة", "عاصم", "نافع", "ابن كثير", "أبو عمرو", "تلاوة", "تلاوات", "استماع القرآن", "استماع القران", "سماع القرآن", "تحميل القرآن", "تحميل القران", "تحميل المصحف", "قراءة القرآن", "ختمة", "ختمة قرآن", "حفظ القرآن", "حفظ القران", "ورد يومي", "أذكار", "اذكار", "أذكار الصباح", "أذكار المساء", "أذكار الصباح والمساء", "اذكار الصباح والمساء", "حصن المسلم", "أدعية", "ادعية", "دعاء", "مواقيت الصلاة", "مواقيت الصلاه", "أوقات الصلاة", "الأذان", "الاذان", "حديث", "أحاديث", "احاديث", "صحيح البخاري", "صحيح مسلم", "الأربعين النووية", "رياض الصالحين", "دروس مختصرة", "دروس مختصره", "السيرة النبوية", "السيره النبويه", "قصص القرآن", "قصص القران", "قصص الصحابة", "قصص الصحابه", "سنن مهجورة", "سنن مهجوره", "أصول الإيمان", "اصول الايمان", "شهادة", "مادة علمية", "ماده علميه", "المنشاوي", "محمد صديق المنشاوي", "العفاسي", "مشاري راشد العفاسي", "ماهر المعيقلي", "عبد الباسط عبد الصمد", "الحصري", "quran app", "samee3", "samee", "mushaf", "quran", "holy quran", "quran recitation", "listen quran", "download quran", "adhkar", "azkar", "prayer times", "adhan", "hadith", "seera", "quran stories", "morning adhkar", "evening adhkar", "hisnul muslim", "tajweed", "التجويد", "أحكام التجويد", "تفسير القرآن", "تفسير", "سورة الكهف", "سورة البقرة", "سورة يس", "سورة الملك", "آية الكرسي", "اية الكرسي", "الرقية الشرعية", "رقيه شرعيه", "المسبحة الإلكترونية", "تسبيح", "استغفار", "صلاة", "الصلاة", "القبلة", "اتجاه القبلة", "رمضان", "أدعية رمضان", "ليلة القدر", "مصحف إلكتروني", "مصحف الكتروني", "قرآن كامل", "قران كامل", "قرآن بدون إنترنت", "قران بدون نت", "تطبيق قرآن مجاني", "تطبيق قران مجاني", "أفضل تطبيق قرآن", "افضل تطبيق قران"],
  authors: [{ name: 'سميع' }], creator: 'سميع', publisher: 'سميع', category: 'القرآن الكريم والأذكار ومواقيت الصلاة',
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
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'سميع' },
  formatDetection: { telephone: false },
  metadataBase: new URL('https://samee3.pmz-app.workers.dev'),
  alternates: { canonical: './' },
  openGraph: {
    type: 'website',
    siteName: 'سميع — مصحف سميع',
    locale: 'ar_AR',
    url: 'https://samee3.pmz-app.workers.dev/',
    title: 'سميع | تطبيق سميع — مصحف سميع والقرآن الكريم بالقراءات والأذكار ومواقيت الصلاة',
    description: 'سميع — تطبيق سميع ومصحف سميع: اقرأ القرآن الكريم كاملًا بالمصحف الإلكتروني بالقراءات العشر وروايات حفص وورش وقالون والبزي والسوسي، واستمع لتلاوات المنشاوي والعفاسي، واقرأ أذكار الصباح والمساء وحصن المسلم والأحاديث والدروس المختصرة في السيرة النبوية وقصص القرآن وقصص الصحابة، وتابع مواقيت الصلاة والأذان وحفظ القرآن، مجانًا وبدون إنترنت.',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'مصحف سميع' }],
  },
  twitter: {
    card: 'summary',
    title: 'سميع — مصحف سميع والقرآن الكريم',
    description: 'سميع — تطبيق سميع ومصحف سميع: اقرأ القرآن الكريم كاملًا بالمصحف الإلكتروني بالقراءات العشر وروايات حفص وورش وقالون والبزي والسوسي، واستمع لتلاوات المنشاوي والعفاسي، واقرأ أذكار الصباح والمساء وحصن المسلم والأحاديث والدروس المختصرة في السيرة النبوية وقصص القرآن وقصص الصحابة، وتابع مواقيت الصلاة والأذان وحفظ القرآن، مجانًا وبدون إنترنت.',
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
  if (!ok) {
    if (location.pathname === '/mushaf') {
      var q = location.search || '';
      var page = (q.match(/[?&]page=(\d+)/) || [])[1] || '1';
      var riwaya = (q.match(/[?&]riwaya=([a-z]+)/) || [])[1] || 'hafs';
      location.replace('/api/legacy-quran?page=' + page + '&riwaya=' + riwaya);
    } else location.replace('/legacy/');
  }
})();`

// ES5 polyfills for Chrome 80-90 TVs/WebViews. Runs before any React chunk.
const legacyPolyfills = `(function(){
  try {
    if (typeof window.structuredClone !== 'function') {
      window.structuredClone = function(value) {
        return value === undefined ? value : JSON.parse(JSON.stringify(value));
      };
    }
    function at(index) {
      var length = this == null ? 0 : this.length >>> 0;
      var i = Number(index) || 0;
      if (i < 0) i += length;
      return i < 0 || i >= length ? undefined : this[i];
    }
    if (!Array.prototype.at) Array.prototype.at = at;
    if (!String.prototype.at) String.prototype.at = at;
    if (typeof Uint8Array !== 'undefined' && !Uint8Array.prototype.at) Uint8Array.prototype.at = at;
    if (window.crypto && typeof window.crypto.randomUUID !== 'function') {
      window.crypto.randomUUID = function() {
        var bytes = new Uint8Array(16);
        if (window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
        else for (var i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
        bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
        var hex = [];
        for (var j = 0; j < 256; j++) hex[j] = (j + 256).toString(16).slice(1);
        return hex[bytes[0]]+hex[bytes[1]]+hex[bytes[2]]+hex[bytes[3]]+'-'+hex[bytes[4]]+hex[bytes[5]]+'-'+hex[bytes[6]]+hex[bytes[7]]+'-'+hex[bytes[8]]+hex[bytes[9]]+'-'+hex[bytes[10]]+hex[bytes[11]]+hex[bytes[12]]+hex[bytes[13]]+hex[bytes[14]]+hex[bytes[15]];
      };
    }
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout !== 'function') {
      AbortSignal.timeout = function(milliseconds) {
        var controller = new AbortController();
        setTimeout(function() {
          try { controller.abort(new DOMException('Request timed out', 'TimeoutError')); }
          catch (e) { controller.abort(); }
        }, milliseconds);
        return controller.signal;
      };
    }
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any !== 'function') {
      AbortSignal.any = function(signals) {
        var controller = new AbortController();
        function abort(source) {
          try { controller.abort(source && source.reason); } catch (e) { controller.abort(); }
        }
        for (var i = 0; i < signals.length; i++) {
          if (signals[i].aborted) { abort(signals[i]); break; }
          (function(signal) {
            signal.addEventListener('abort', function() { abort(signal); }, { once: true });
          })(signals[i]);
        }
        return controller.signal;
      };
    }
  } catch (e) {}
})();`

// ES5 watchdog: a failed chunk/hydration must never leave an endless spinner.
const loadingWatchdog = `(function(){
  if (/^\\/legacy(?:\\/|$)/.test(location.pathname)) return;
  var started = Date.now(), shown = false, timer = null;
  function loading() {
    if (window.__samee3Hydrated) return false;
    var text = document.body ? (document.body.innerText || document.body.textContent || '') : '';
    return text.indexOf('جارٍ فتح الصفحة') !== -1 || text.indexOf('جارٍ فتح سميع') !== -1 ||
      text.replace(/\\s+/g, '').length < 8 || Date.now() - started > 10000;
  }
  window.addEventListener('error', function() {
    if (!window.__samee3Hydrated) setTimeout(function() { if (!window.__samee3Hydrated) show(); }, 3000);
  }, true);
  function retry() {
    var cleared = false;
    try { cleared = sessionStorage.getItem('samee3_shell_cleared_v1') === '1'; } catch (e) {}
    function reload() {
      var url = location.pathname + location.search;
      url += (location.search ? '&' : '?') + 'samee3_retry=' + Date.now();
      location.replace(url + location.hash);
    }
    if (cleared) { reload(); return; }
    try { sessionStorage.setItem('samee3_shell_cleared_v1', '1'); } catch (e) {}
    var jobs = [];
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        jobs.push(navigator.serviceWorker.getRegistrations().then(function(regs) {
          return Promise.all(regs.map(function(reg) { return reg.unregister(); }));
        }));
      }
    } catch (e) {}
    try {
      if (window.caches && caches.keys) {
        jobs.push(caches.keys().then(function(names) {
          return Promise.all(names.filter(function(name) {
            return /-(shell|navigation|assets|rsc)$/.test(name) || /shell|precache|workbox/.test(name);
          }).map(function(name) { return caches.delete(name); }));
        }));
      }
    } catch (e) {}
    if (jobs.length) Promise.all(jobs).then(reload, reload); else reload();
  }
  function show() {
    if (shown || !document.body) return;
    shown = true;
    var box = document.createElement('div');
    box.setAttribute('dir', 'rtl');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#f7f2e7;color:#194f43;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Tahoma,Arial,sans-serif;text-align:center';
    box.innerHTML = '<div style="max-width:520px;background:#fffdf9;border:1px solid #d9c39d;border-radius:18px;padding:28px">' +
      '<h1 style="font-size:24px;margin:0 0 12px">تعذّر فتح الصفحة</h1>' +
      '<p style="line-height:1.9;margin:0 0 20px">يبدو أن نسخة قديمة محفوظة أو متصفح الشاشة يحتاج تحديثًا للملفات. اضغط إعادة المحاولة وسنحدّث ملفات التشغيل فقط، ولن تُحذف تحميلاتك.</p>' +
      '<button id="samee3-watchdog-retry" type="button" style="background:#194f43;color:#fff;border:0;border-radius:12px;padding:14px 24px;font-size:18px;font-family:inherit;cursor:pointer">إعادة المحاولة</button> ' +
      '<button id="samee3-watchdog-wait" type="button" style="background:#fff;color:#194f43;border:1px solid #194f43;border-radius:12px;padding:14px 24px;font-size:18px;font-family:inherit;cursor:pointer">الانتظار</button>' +
      '<p style="margin:18px 0 0"><a href="' + (location.pathname === '/mushaf' ? '/api/legacy-quran?page=1&riwaya=hafs' : '/legacy/') + '" style="color:#8a642d">فتح سميع للأجهزة القديمة</a></p></div>';
    document.body.appendChild(box);
    document.getElementById('samee3-watchdog-retry').onclick = retry;
    document.getElementById('samee3-watchdog-wait').onclick = function() {
      box.parentNode.removeChild(box); shown = false; started = Date.now();
    };
    var button = document.getElementById('samee3-watchdog-retry');
    if (button && button.focus) button.focus();
  }
  timer = setInterval(function() {
    if (window.__samee3Hydrated) { clearInterval(timer); return; }
    if (loading() && Date.now() - started > 10000) show();
  }, 1000);
})();`

const samee3JsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': 'https://samee3.pmz-app.workers.dev/#website',
      name: 'سميع — مصحف سميع',
      alternateName: ['سميع','تطبيق سميع','مصحف سميع','سميع قرآن','Samee3','Quran App'],
      keywords: 'سميع, تطبيق سميع, سميع قرآن, سميع قران, مصحف سميع, تطبيق مصحف سميع, القرآن الكريم, القران الكريم, المصحف, مصحف, قرآن, قران, قراءات, القراءات, القراءات العشر, القراءات السبع, روايات القرآن, رواية حفص, حفص, ورش, قالون, البزي, السوسي, الدوري, شعبة, خلف, خلاد, الكسائي, حمزة, عاصم, نافع, ابن كثير, أبو عمرو, تلاوة, تلاوات, استماع القرآن, استماع القران, سماع القرآن, تحميل القرآن, تحميل القران, تحميل المصحف, قراءة القرآن, ختمة, ختمة قرآن, حفظ القرآن, حفظ القران, ورد يومي, أذكار, اذكار, أذكار الصباح, أذكار المساء, أذكار الصباح والمساء, اذكار الصباح والمساء, حصن المسلم, أدعية, ادعية, دعاء, مواقيت الصلاة, مواقيت الصلاه, أوقات الصلاة, الأذان, الاذان, حديث, أحاديث, احاديث, صحيح البخاري, صحيح مسلم, الأربعين النووية, رياض الصالحين, دروس مختصرة, دروس مختصره, السيرة النبوية, السيره النبويه, قصص القرآن, قصص القران, قصص الصحابة, قصص الصحابه, سنن مهجورة, سنن مهجوره, أصول الإيمان, اصول الايمان, شهادة, مادة علمية, ماده علميه, المنشاوي, محمد صديق المنشاوي, العفاسي, مشاري راشد العفاسي, ماهر المعيقلي, عبد الباسط عبد الصمد, الحصري, quran app, samee3, samee, mushaf, quran, holy quran, quran recitation, listen quran, download quran, adhkar, azkar, prayer times, adhan, hadith, seera, quran stories, morning adhkar, evening adhkar, hisnul muslim, tajweed, التجويد, أحكام التجويد, تفسير القرآن, تفسير, سورة الكهف, سورة البقرة, سورة يس, سورة الملك, آية الكرسي, اية الكرسي, الرقية الشرعية, رقيه شرعيه, المسبحة الإلكترونية, تسبيح, استغفار, صلاة, الصلاة, القبلة, اتجاه القبلة, رمضان, أدعية رمضان, ليلة القدر, مصحف إلكتروني, مصحف الكتروني, قرآن كامل, قران كامل, قرآن بدون إنترنت, قران بدون نت, تطبيق قرآن مجاني, تطبيق قران مجاني, أفضل تطبيق قرآن, افضل تطبيق قران',
      url: 'https://samee3.pmz-app.workers.dev/',
      inLanguage: 'ar',
      description: 'سميع — تطبيق سميع ومصحف سميع: اقرأ القرآن الكريم كاملًا بالمصحف الإلكتروني بالقراءات العشر وروايات حفص وورش وقالون والبزي والسوسي، واستمع لتلاوات المنشاوي والعفاسي، واقرأ أذكار الصباح والمساء وحصن المسلم والأحاديث والدروس المختصرة في السيرة النبوية وقصص القرآن وقصص الصحابة، وتابع مواقيت الصلاة والأذان وحفظ القرآن، مجانًا وبدون إنترنت.',
      about: ['القرآن الكريم','المصحف','القراءات العشر','أذكار الصباح والمساء','مواقيت الصلاة','الأحاديث','الدروس المختصرة','السيرة النبوية','قصص القرآن'],
      publisher: { '@id': 'https://samee3.pmz-app.workers.dev/#organization' },
    },
    {
      '@type': 'Organization',
      '@id': 'https://samee3.pmz-app.workers.dev/#organization',
      name: 'سميع — مصحف سميع',
      alternateName: ['سميع','تطبيق سميع','Samee3'],
      url: 'https://samee3.pmz-app.workers.dev/',
      logo: 'https://samee3.pmz-app.workers.dev/icon-512.png',
    },
    {
      '@type': 'MobileApplication',
      name: 'سميع — مصحف سميع والقرآن الكريم',
      alternateName: ['سميع','تطبيق سميع','Samee3 Quran'],
      description: 'سميع — تطبيق سميع ومصحف سميع: اقرأ القرآن الكريم كاملًا بالمصحف الإلكتروني بالقراءات العشر وروايات حفص وورش وقالون والبزي والسوسي، واستمع لتلاوات المنشاوي والعفاسي، واقرأ أذكار الصباح والمساء وحصن المسلم والأحاديث والدروس المختصرة في السيرة النبوية وقصص القرآن وقصص الصحابة، وتابع مواقيت الصلاة والأذان وحفظ القرآن، مجانًا وبدون إنترنت.',
      keywords: 'سميع, تطبيق سميع, سميع قرآن, سميع قران, مصحف سميع, تطبيق مصحف سميع, القرآن الكريم, القران الكريم, المصحف, مصحف, قرآن, قران, قراءات, القراءات, القراءات العشر, القراءات السبع, روايات القرآن, رواية حفص, حفص, ورش, قالون, البزي, السوسي, الدوري, شعبة, خلف, خلاد, الكسائي, حمزة, عاصم, نافع, ابن كثير, أبو عمرو, تلاوة, تلاوات, استماع القرآن, استماع القران, سماع القرآن, تحميل القرآن, تحميل القران, تحميل المصحف, قراءة القرآن, ختمة, ختمة قرآن, حفظ القرآن, حفظ القران, ورد يومي, أذكار, اذكار, أذكار الصباح, أذكار المساء, أذكار الصباح والمساء, اذكار الصباح والمساء, حصن المسلم, أدعية, ادعية, دعاء, مواقيت الصلاة, مواقيت الصلاه, أوقات الصلاة, الأذان, الاذان, حديث, أحاديث, احاديث, صحيح البخاري, صحيح مسلم, الأربعين النووية, رياض الصالحين, دروس مختصرة, دروس مختصره, السيرة النبوية, السيره النبويه, قصص القرآن, قصص القران, قصص الصحابة, قصص الصحابه, سنن مهجورة, سنن مهجوره, أصول الإيمان, اصول الايمان, شهادة, مادة علمية, ماده علميه, المنشاوي, محمد صديق المنشاوي, العفاسي, مشاري راشد العفاسي, ماهر المعيقلي, عبد الباسط عبد الصمد, الحصري, quran app, samee3, samee, mushaf, quran, holy quran, quran recitation, listen quran, download quran, adhkar, azkar, prayer times, adhan, hadith, seera, quran stories, morning adhkar, evening adhkar, hisnul muslim, tajweed, التجويد, أحكام التجويد, تفسير القرآن, تفسير, سورة الكهف, سورة البقرة, سورة يس, سورة الملك, آية الكرسي, اية الكرسي, الرقية الشرعية, رقيه شرعيه, المسبحة الإلكترونية, تسبيح, استغفار, صلاة, الصلاة, القبلة, اتجاه القبلة, رمضان, أدعية رمضان, ليلة القدر, مصحف إلكتروني, مصحف الكتروني, قرآن كامل, قران كامل, قرآن بدون إنترنت, قران بدون نت, تطبيق قرآن مجاني, تطبيق قران مجاني, أفضل تطبيق قرآن, افضل تطبيق قران',
      operatingSystem: 'Android',
      applicationCategory: 'LifestyleApplication',
      url: 'https://samee3.pmz-app.workers.dev/downloads',
      installUrl: 'https://play.google.com/store/apps/details?id=app.samee3.quran',
      inLanguage: 'ar',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
    {
      '@type': 'ItemList',
      name: 'أقسام تطبيق سميع — مصحف سميع',
      itemListElement: [
        ['المصحف والقرآن الكريم بالقراءات العشر', '/mushaf'],
        ['أذكار الصباح والمساء وحصن المسلم', '/adhkar'],
        ['مواقيت الصلاة والأذان', '/prayer'],
        ['الأحاديث النبوية', '/hadith'],
        ['الدروس المختصرة: السيرة النبوية وقصص القرآن وقصص الصحابة وسنن مهجورة وأصول الإيمان', '/short-lessons'],
        ['تلاوات القرآن والاستماع', '/audio'],
        ['حفظ القرآن والورد اليومي', '/wird'],
      ].map((entry, index) => ({ '@type': 'ListItem', position: index + 1, name: entry[0], url: 'https://samee3.pmz-app.workers.dev' + entry[1] })),
    },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="ar" dir="rtl">
    <head><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(samee3JsonLd) }} /><script dangerouslySetInnerHTML={{ __html: legacyPolyfills }} /><script dangerouslySetInnerHTML={{ __html: legacyBrowserDetector }} /><script dangerouslySetInnerHTML={{ __html: loadingWatchdog }} /><script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('samee3_dark_v1')==='1')document.documentElement.classList.add('samee3-dark')}catch(e){}" }} /></head>
    <body className="min-h-screen antialiased">
      <noscript>
        <div style={{ padding: '16px', textAlign: 'center', background: '#194f43', color: '#fff' }}>
          هذا المتصفح لا يشغّل JavaScript. يمكنك استخدام <a href="/legacy/" style={{ color: '#f7d992', textDecoration: 'underline' }}>سميع للأجهزة القديمة</a> لقراءة المصحف وتحميل التطبيقات.
        </div>
      </noscript>
      <AuthProvider>
        <div className="min-h-screen">
          <Suspense fallback={<div dir="rtl" className="flex min-h-screen items-center justify-center text-[#8a642d]">جارٍ فتح سميع…</div>}>
            {children}
          </Suspense>
        </div>
        <footer aria-label="عن تطبيق سميع" style={{ padding: '20px 16px 110px', textAlign: 'center', lineHeight: 2, fontSize: 14, opacity: 0.85 }}>
          <p><strong>سميع — تطبيق سميع ومصحف سميع</strong>: القرآن الكريم كاملًا بالمصحف الإلكتروني وبالقراءات العشر وروايات حفص وورش وقالون والبزي والسوسي، مع تلاوات واستماع القرآن بصوت المنشاوي والعفاسي، وأذكار الصباح والمساء وحصن المسلم، ومواقيت الصلاة والأذان، والأحاديث النبوية، وحفظ القرآن والورد اليومي، والدروس المختصرة في السيرة النبوية وقصص القرآن وقصص الصحابة وسنن مهجورة وأصول الإيمان مع شهادة ومادة علمية — مجانًا، وبدون إعلانات، ويعمل دون إنترنت.</p>
          <nav>
            <a href="/mushaf">المصحف</a>{' · '}<a href="/adhkar">الأذكار</a>{' · '}<a href="/prayer">مواقيت الصلاة</a>{' · '}<a href="/hadith">الأحاديث</a>{' · '}<a href="/short-lessons">الدروس المختصرة</a>{' · '}<a href="/audio">التلاوات</a>{' · '}<a href="/downloads">تحميل تطبيق سميع</a>
          </nav>
        </footer>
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
