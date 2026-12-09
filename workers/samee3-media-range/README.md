# samee3-media-range

Cloudflare Worker behind `https://samee3-media-range.abo3bdalr7man5080.workers.dev`.

It is the only host for Samee3's heavy media, so Vercel stays at near-zero bandwidth
(the user's hard rule: the site must never go down and must stay free).

## Routes

| Path | What it does |
| --- | --- |
| `/visual-backgrounds/*` | Serves the vertical video backgrounds from the `samee3-media` Pages origin. |
| `/audio/adhkar/*` | Serves adhkar audio from the `samee3-media` Pages origin. |
| `/audio-proxy?u=<url>` | Streams an allowlisted external audio URL (mp3quran, way2quran, islamweb, archive.org, ...). Used by the app's `/api/audio-proxy` redirect. |

Upstream origin: `https://samee3-media.pages.dev` (Cloudflare Pages project `samee3-media`,
built from this repo: `media-archive/`, `media-overrides/`, `public/audio/`, `public/visual-backgrounds/`).

## Version history

| Version | When | Where from | What |
| --- | --- | --- | --- |
| `29920fca` | 2026-12-08 17:33 +04 | dashboard template | first media worker |
| `a0269e9c` | 2026-12-08 17:36 +04 | dashboard Quick Edit | range handling for the static paths |
| `fb48e3eb` | 2026-12-08 19:21 +04 | dashboard Quick Edit | added `/audio-proxy` so library audio and riwayat streams leave Vercel |

`fb48e3eb` is the version this file records. It is a faithful copy of what is deployed,
including the known CPU problem below.

## Known problem: Range requests cost ~20ms CPU

Cloudflare Pages ignores `Range` and answers `200` with the whole file, and Workers static
assets behave the same way. So the Worker has to cut ranges itself (`slice()` walks the
stream from byte 0 and throws away everything before `start`). On a 5.7 MB background video
that walk is what blows the free plan's 10 ms CPU limit (2026-12-09: 7.86k calls / 24h,
3.83k errors, avg 20.86 ms CPU).

Options, in the order they were considered:

1. Pure pass-through: forward `Range`/`If-Range` upstream and return the origin response
   untouched. Cheap (no CPU) but every range request then returns the full file, which
   breaks seeking on iOS and wastes mobile data.
2. Move the media to R2 and serve ranges natively from the binding. Correct, but R2 needs a
   card on the Cloudflare account even on the free tier, so it needs the user's approval.

Do not "fix" this by reading or slicing the body in the Worker.

## Deploying

Source of truth is this repository, never the dashboard Quick Edit (the user's rule:
«خليك علي جيت هاب بس»).

```bash
cd workers/samee3-media-range
CLOUDFLARE_API_TOKEN=... npx wrangler deploy
```
