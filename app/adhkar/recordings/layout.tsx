import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'تسجيلات الأذكار',
  description: 'استمع إلى أذكار الصباح والمساء بأصوات قرّاء متعددين.',
  alternates: { canonical: '/adhkar/recordings' },
  openGraph: { title: 'تسجيلات الأذكار | مصحف سميع', description: 'استمع إلى أذكار الصباح والمساء بأصوات قرّاء متعددين.', url: '/adhkar/recordings' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
