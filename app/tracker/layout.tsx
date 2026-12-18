import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'متابعة العبادات',
  description: 'تابع صلواتك وأذكارك ووردك اليومي وحافظ على الاستمرارية.',
  alternates: { canonical: '/tracker' },
  openGraph: { title: 'متابعة العبادات | مصحف سميع', description: 'تابع صلواتك وأذكارك ووردك اليومي وحافظ على الاستمرارية.', url: '/tracker' },
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
