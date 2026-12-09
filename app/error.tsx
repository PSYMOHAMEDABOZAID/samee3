'use client'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div dir="rtl" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-lg font-black text-[#194f43]">حصلت مشكلة في فتح الصفحة</p>
      <p className="max-w-sm text-sm leading-7 text-gray-500">
        غالبًا بسبب ضعف الاتصال بالإنترنت. حاول مرة أخرى، ولو استمرت المشكلة ارجع للرئيسية.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => reset()}
          className="min-h-11 rounded-xl bg-[#194f43] px-6 text-sm font-bold text-white"
        >
          إعادة المحاولة
        </button>
        <a href="/" className="flex min-h-11 items-center rounded-xl bg-[#f7efdf] px-6 text-sm font-bold text-[#194f43]">
          الرئيسية
        </a>
      </div>
    </div>
  )
}
