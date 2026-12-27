// رواية المصحف المحفوظة على الجهاز.
// حفص عن عاصم هي الافتراضية: تُحفظ تلقائيًا أول مرة يُفتح فيها المصحف
// دون اختيار صريح سابق، حتى لا يبدّل التطبيق الرواية من نفسه عند
// استعادة آخر قراءة/تلاوة. اختيار المستخدم الصريح من قائمة الروايات
// يُحفظ ويُحترم في كل فتح تالٍ، ولا تُفرض حفص فوقه.

export type MushafRiwaya =
  | 'hafs'
  | 'warsh'
  | 'qalun'
  | 'douri'
  | 'shubah'
  | 'sousi'
  | 'bazzi'

export const DEFAULT_MUSHAF_RIWAYA: MushafRiwaya = 'hafs'

export const SAMEE3_MUSHAF_RIWAYA_STORAGE_KEY = 'samee3_mushaf_riwaya_v1'

export function isMushafRiwaya(value: string | null | undefined): value is MushafRiwaya {
  return (
    value === 'hafs' ||
    value === 'warsh' ||
    value === 'qalun' ||
    value === 'douri' ||
    value === 'shubah' ||
    value === 'sousi' ||
    value === 'bazzi'
  )
}

type RiwayaStorage = Pick<Storage, 'getItem' | 'setItem'>

/** الاختيار الصريح المحفوظ، أو null إن لم يختر المستخدم رواية من قبل. */
export function readSavedMushafRiwaya(storage: RiwayaStorage): MushafRiwaya | null {
  try {
    const saved = storage.getItem(SAMEE3_MUSHAF_RIWAYA_STORAGE_KEY)
    return isMushafRiwaya(saved) ? saved : null
  } catch {
    return null
  }
}

export function saveMushafRiwaya(storage: RiwayaStorage, riwaya: MushafRiwaya): void {
  try {
    storage.setItem(SAMEE3_MUSHAF_RIWAYA_STORAGE_KEY, riwaya)
  } catch {
    // التخزين المحلي قد يكون محظورًا (تصفح خاص)؛ الافتراضي يبقى حفص.
  }
}

/**
 * يقرأ الاختيار المحفوظ، وإن لم يوجد يحفظ حفص عن عاصم تلقائيًا
 * ويعيدها، فتثبت الرواية من أول فتح دون أن يختارها المستخدم كل مرة.
 */
export function ensureSavedMushafRiwaya(storage: RiwayaStorage): MushafRiwaya {
  const saved = readSavedMushafRiwaya(storage)
  if (saved) return saved
  saveMushafRiwaya(storage, DEFAULT_MUSHAF_RIWAYA)
  return DEFAULT_MUSHAF_RIWAYA
}

/**
 * رواية العرض عند فتح المصحف: رابط صريح برواية محددة يُعرض كما هو
 * (دون أن يمحو الاختيار المحفوظ)، وإلا الاختيار المحفوظ، وإلا حفص.
 */
export function resolveMushafRiwaya(
  urlRiwaya: string | null | undefined,
  savedRiwaya: MushafRiwaya | null,
): MushafRiwaya {
  if (isMushafRiwaya(urlRiwaya)) return urlRiwaya
  return savedRiwaya ?? DEFAULT_MUSHAF_RIWAYA
}

/**
 * قرار التحميل التلقائي لصفحات حفص عن عاصم عند فتح التطبيق/الموقع:
 * حتى لو لم يحمّل المستخدم أي صفحة بنفسه، تبدأ صفحات حفص (٦٠٤) في
 * التحميل في الخلفية أول فتح متصل وتُحفظ للعمل دون إنترنت، وتستكمل
 * الناقص فقط. الإيقاف الصريح من المستخدم يُحترم فلا يُعاد التشغيل
 * فوقه، وإن كانت حفص كاملة أصلًا فلا يبدأ شيء ولا تظهر بطاقة.
 * أي مهمة محفوظة لروايات أخرى تُدمج مع حفص دون حذف أي رواية.
 */
export function planAutoHafsDownload(input: {
  savedTargets: readonly string[] | null
  paused: boolean
  storageSupported: boolean
  hafsSavedPages: number
  totalPages?: number
}): MushafRiwaya[] | null {
  if (!input.storageSupported || input.paused) return null
  const saved = (input.savedTargets ?? []).filter(isMushafRiwaya)
  const targets = [...new Set<MushafRiwaya>([...saved, DEFAULT_MUSHAF_RIWAYA])]
  const total = input.totalPages ?? 604
  if (!saved.length && input.hafsSavedPages >= total) return null
  return targets
}
