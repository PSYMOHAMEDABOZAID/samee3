import { notFound } from 'next/navigation'
import { SHORT_LESSONS, getShortLesson } from '@/lib/short-lessons'
import LessonClient from './LessonClient'

export function generateStaticParams() {
  return SHORT_LESSONS.map((l) => ({ slug: l.slug }))
}

export default async function ShortLessonPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const lesson = getShortLesson(slug)
  if (!lesson) notFound()
  return <LessonClient lesson={lesson} />
}
