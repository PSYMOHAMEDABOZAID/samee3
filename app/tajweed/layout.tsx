import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'أحكام التجويد',
  description: 'تعلّم أحكام تجويد القرآن الكريم بأمثلة صوتية.',
  alternates: { canonical: '/tajweed' },
  openGraph: { title: 'أحكام التجويد | مصحف سميع', description: 'تعلّم أحكام تجويد القرآن الكريم بأمثلة صوتية.', url: '/tajweed' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
