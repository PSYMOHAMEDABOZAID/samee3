import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import AdhkarLayoutClient from '@/components/adhkar/AdhkarLayoutClient'

export const metadata: Metadata = {
  title: 'أذكار الصباح والمساء',
  description: 'أذكار الصباح والمساء والنوم والاستيقاظ من حصن المسلم كاملة، قراءةً واستماعًا بأصوات متعددة.',
  alternates: { canonical: '/adhkar' },
  openGraph: { title: 'أذكار الصباح والمساء | مصحف سميع', url: '/adhkar' },
}

export default function AdhkarLayout({ children }: { children: ReactNode }) {
  return <AdhkarLayoutClient>{children}</AdhkarLayoutClient>
}
