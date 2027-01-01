import type { MetadataRoute } from 'next'

export const revalidate = 86400

const BASE = 'https://samee3.pmz-app.workers.dev'

const PATHS: Array<{ path: string; priority: number; changeFrequency: 'daily' | 'weekly' | 'monthly' }> = [
  { path: '', priority: 1, changeFrequency: 'daily' },
  { path: '/mushaf', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/surahs', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/adhkar', priority: 0.9, changeFrequency: 'daily' },
  { path: '/adhkar/read', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/adhkar/recordings', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/prayer', priority: 0.8, changeFrequency: 'daily' },
  { path: '/islamic-library', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/hadith', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/tasbih', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/wird', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/ramadan', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/quiz', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/tajweed', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/tracker', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/visual-ayahs', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/tarbiyah-iman', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/cards', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/audio', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/badges', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/tv', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/widgets', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/downloads', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/developers/adhkar', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/short-lessons', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/short-lessons/seera', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/sunan-mahjoura', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/sahaba', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/qasas-quran', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/usul-iman', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/bidaya-motafaqqeh', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/aghsan-nadiya', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/cartoon-aqida-adults', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/short-lessons/podcast-energy', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/privacy', priority: 0.3, changeFrequency: 'monthly' },
  { path: '/delete-account', priority: 0.3, changeFrequency: 'monthly' },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return PATHS.map((entry) => ({
    url: `${BASE}${entry.path}`,
    lastModified,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }))
}
