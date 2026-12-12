// SAMEE3_EXTRA_RECITATIONS_V1
// Public Quran recordings that are not in the MP3Quran catalog.
// Each entry is offered only under the riwaya it names, so every existing
// reader and riwaya stays exactly as it is.

export type ExtraRiwaya = { id: number; name: string }
export type ExtraMoshaf = {
  id: number
  name: string
  server: string
  surah_total: number
  rewaya_id: number
  moshaf_type: number
  surah_list: string
}
export type ExtraReciter = { id: number; name: string; moshaf: ExtraMoshaf[] }

const COMPLETE_SURAH_LIST = Array.from({ length: 114 }, (_, index) => index + 1).join(',')

type ExtraRecording = {
  id: number
  reciter: string
  moshafName: string
  riwaya: string
  server: string
}

// Verified 2026-12-12: 114 files named 001.mp3 … 114.mp3, audio/mpeg with CORS
// and byte ranges. Recording identity checked against the same uploader's
// «قالون عن نافع» copy: the decoded audio of a sample surah is identical.
const EXTRA_RECORDINGS: ExtraRecording[] = [
  {
    id: 9100101,
    reciter: 'علي اليونسي',
    moshafName: 'قالون عن نافع - مرتل',
    riwaya: 'قالون عن نافع',
    server: 'https://archive.org/download/ali-al-yunsi/',
  },
]

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[–—_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extraRecitersForRiwaya(riwaya: ExtraRiwaya): ExtraReciter[] {
  const wanted = normalize(riwaya.name)

  return EXTRA_RECORDINGS
    .filter(item => normalize(item.riwaya) === wanted)
    .map(item => ({
      id: item.id,
      name: `${item.reciter} — ${item.moshafName}`,
      moshaf: [{
        id: item.id,
        name: item.moshafName,
        server: item.server,
        surah_total: 114,
        rewaya_id: riwaya.id,
        moshaf_type: 0,
        surah_list: COMPLETE_SURAH_LIST,
      }],
    }))
}

/** True for readers added by this file (they have no MP3Quran ayah timings). */
export function isExtraRecitationReciter(apiId: number): boolean {
  return EXTRA_RECORDINGS.some(item => item.id === apiId)
}
