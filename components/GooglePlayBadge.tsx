import Image from 'next/image'

export const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=app.samee3.quran'

/** Official Google Play badge (Arabic) linking to the samee3 app listing. */
export default function GooglePlayBadge({ className = '' }: { className?: string }) {
  return (
    <a
      href={GOOGLE_PLAY_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="احصل على تطبيق مصحف سميع من Google Play"
      className={`inline-block shrink-0 transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 ${className}`}
    >
      <Image
        src="/google-play-badge-ar.png"
        alt="احصل عليه من Google Play"
        width={646}
        height={250}
        className="h-14 w-auto"
      />
    </a>
  )
}
