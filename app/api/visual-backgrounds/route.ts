import { NextResponse } from 'next/server'
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// SAMEE3_VISUAL_BACKGROUNDS_CURRENT_REPOSITORY_V2
const GITHUB_OWNER = 'PSYMOHAMEDABOZAID'
const GITHUB_REPOSITORY = 'samee3'
const BACKGROUND_FOLDER = 'public/visual-backgrounds'

type VideoFile = {
  filename: string
  size: number
}

// Static list of the background videos. The files themselves are served from the media host,
// so this list no longer depends on the public/ folder.
const STATIC_BACKGROUNDS: VideoFile[] = [
  { filename: "100174-video-720.mp4", size: 5776662 },
  { filename: "100176-video-720.mp4", size: 4988093 },
  { filename: "100917-video-720.mp4", size: 4044125 },
  { filename: "100920-video-720.mp4", size: 5930439 },
  { filename: "100923-video-720.mp4", size: 3691900 },
  { filename: "100925-video-720.mp4", size: 4370417 },
  { filename: "114545-701775847_medium.mp4", size: 2072951 },
  { filename: "114547-701775871_medium.mp4", size: 1886342 },
  { filename: "12427152_1080_1920_30fps.mp4", size: 13628590 },
  { filename: "125210-732837284_medium.mp4", size: 14248708 },
  { filename: "125307-733046609_medium.mp4", size: 18527563 },
  { filename: "12831772_1080_1920_30fps.mp4", size: 19395060 },
  { filename: "134810-760489671.mp4", size: 16400908 },
  { filename: "139101-771365993_medium.mp4", size: 8282034 },
  { filename: "15017834_1080_1920_30fps.mp4", size: 10772665 },
  { filename: "150886-799711536_medium.mp4", size: 3347589 },
  { filename: "15201936_1080_1920_30fps.mp4", size: 6909666 },
  { filename: "200660-913459917.mp4", size: 2592840 },
  { filename: "311571_medium.mp4", size: 1631786 },
  { filename: "375779_medium.mp4", size: 10377501 },
  { filename: "383151_medium.mp4", size: 23264415 },
  { filename: "4746927-hd_1080_1920_25fps.mp4", size: 6084026 },
  { filename: "mixkit-aerial-view-of-sea-waves-crash-at-a-rock-51506-hd-ready.mp4", size: 8980132 },
  { filename: "mixkit-flying-over-a-green-mangrove-swamp-with-mountain-in-the-51501-hd-ready.mp4", size: 4117139 },
  { filename: "mixkit-foaming-waves-on-the-shore-of-a-beach-51505-hd-ready.mp4", size: 7924386 },
  { filename: "mixkit-huge-forest-with-mountains-in-the-distance-in-an-aerial-51791-hd-ready.mp4", size: 3729313 },
  { filename: "mixkit-meadow-covered-with-grass-and-trees-in-the-blazing-sun-40657-hd-ready.mp4", size: 2786602 },
  { filename: "mixkit-overhead-view-of-a-rocky-coast-and-waves-crashing-51502-hd-ready.mp4", size: 6329732 },
  { filename: "mixkit-pink-flowers-wave-in-the-breeze-1168-hd-ready.mp4", size: 6469805 },
  { filename: "mixkit-sunset-perspective-in-the-city-3983-hd-ready.mp4", size: 3112129 },
  { filename: "mixkit-tree-with-yellow-flowers-1173-hd-ready.mp4", size: 8082617 },
  { filename: "mixkit-waves-in-the-water-1164-hd-ready.mp4", size: 7589749 },
  { filename: "mixkit-yellow-and-white-flowers-in-a-tree-1181-hd-ready.mp4", size: 5244725 },
  { filename: "publer-1793649218985.mp4", size: 1693572 },
  { filename: "publer-1793649265299.mp4", size: 3362326 },
  { filename: "publer-1793649384650.mp4", size: 1626198 },
  { filename: "publer-1793649422773.mp4", size: 3354310 }
]

type GitHubEntry = {
  name?: unknown
  type?: unknown
  size?: unknown
}

function validFilename(name: string): boolean {
  return (
    name.length > 0 &&
    name.length <= 180 &&
    /\.(mp4|webm)$/i.test(name) &&
    !name.includes('/') &&
    !name.includes('\\') &&
    !name.startsWith('.')
  )
}

async function localFiles(): Promise<VideoFile[]> {
  try {
    const directory = join(process.cwd(), 'public', 'visual-backgrounds')
    const names = await readdir(directory)
    const entries = await Promise.all(
      names.filter(validFilename).map(async filename => {
        try {
          const information = await stat(join(directory, filename))
          return information.isFile() && information.size >= 1024
            ? { filename, size: information.size }
            : null
        } catch {
          return null
        }
      })
    )
    return entries.filter((entry): entry is VideoFile => entry !== null)
  } catch {
    // On Vercel, the public folder might not be available to a serverless function.
    return []
  }
}

async function githubFiles(): Promise<{
  files: VideoFile[]
  ignored: number
}> {
  const url =
    `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPOSITORY}` +
    `/contents/${BACKGROUND_FOLDER}?ref=main`

  const response = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'samee3-visual-gallery',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    next: { revalidate: 120 },
    signal: AbortSignal.timeout(12000),
  })

  if (response.status === 404) return { files: [], ignored: 0 }
  if (!response.ok) {
    throw new Error(`GitHub API: ${response.status}`)
  }

  const payload: unknown = await response.json()
  if (!Array.isArray(payload)) {
    throw new Error('فهرس فيديوهات GitHub غير صالح.')
  }

  const files: VideoFile[] = []
  let ignored = 0

  for (const value of payload) {
    const entry = value as GitHubEntry
    if (
      entry &&
      entry.type === 'file' &&
      typeof entry.name === 'string' &&
      validFilename(entry.name) &&
      typeof entry.size === 'number' &&
      Number.isFinite(entry.size) &&
      entry.size >= 1024
    ) {
      files.push({ filename: entry.name, size: entry.size })
    } else {
      ignored++
    }
  }

  return { files, ignored }
}

export async function GET() {
  // Always query BOTH sources; the original code skipped GitHub when local
  // files existed, causing newly uploaded backgrounds to disappear.
  const local = await localFiles()
  let remote: VideoFile[] = []
  let ignored = 0
  let warning = ''

  try {
    const listing = await githubFiles()
    remote = listing.files
    ignored = listing.ignored
  } catch {
    warning = 'تعذر قراءة قائمة المستودع الحالي مؤقتًا. اعرض الخلفيات المحلية، ثم حدّث المكتبة لاحقًا.'
  }

  const unique = new Map<string, VideoFile>()
  for (const file of STATIC_BACKGROUNDS) unique.set(file.filename, file)
  for (const file of local) unique.set(file.filename, file)
  for (const file of remote) unique.set(file.filename, file)

  const files = [...unique.values()].sort((a, b) =>
    a.filename.localeCompare(b.filename, 'ar')
  )

  return NextResponse.json(
    {
      files,
      warning,
      // Optional diagnostics; existing page.tsx ignores additional fields.
      counts: {
        repository: remote.length,
        deployed: local.length,
        ignored,
        visible: files.length,
      },
    },
    {
      headers: {
        // A short shared edge cache avoids repeating the same GitHub listing
        // for every visitor. Never cache a transient GitHub failure.
        'Cache-Control': warning
          ? 'no-store'
          : 'public, s-maxage=300, stale-while-revalidate=600',
      },
    }
  )
}
