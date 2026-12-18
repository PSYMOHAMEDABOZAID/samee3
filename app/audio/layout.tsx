import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'المكتبة الصوتية والتلاوات',
  description: 'استمع إلى تلاوات القرآن الكريم كاملة بالروايات، ومحاضرات وأحاديث صوتية.',
  alternates: { canonical: '/audio' },
  openGraph: { title: 'المكتبة الصوتية والتلاوات | مصحف سميع', url: '/audio' },
}

/**
 * Keep all audio categories inside /audio, including Alafasy readings.
 * The previous top navigation duplicated the in-page Alafasy tab.
 */
export default function AudioLayout({ children }: { children: ReactNode }) {
  return <div dir="rtl">{children}</div>
}
