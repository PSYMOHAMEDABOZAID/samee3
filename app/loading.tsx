export default function Loading() {
  return (
    <div dir="rtl" className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-[#194f43]">
      <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#194f43]/20 border-t-[#194f43]" aria-hidden="true" />
      <p className="text-sm font-bold">جارٍ فتح الصفحة…</p>
    </div>
  )
}
