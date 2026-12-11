// Product photos live in Vercel Blob. Loading them straight from there counts
// against Blob Data Transfer (10 GB/month on Hobby; going over blocks the store).
// Instead, go through Vercel's image service: it fetches each photo from Blob
// once, shrinks it to the size asked for, and serves its cached copy after that.
// Photo names are unique per upload (replacements get a new name), so the
// cached copy never goes stale.
// Widths must be one of Next's allowed sizes (deviceSizes / imageSizes).
export type PhotoWidth = 96 | 128 | 256 | 640 | 1080;

const BLOB = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;

export function photoSrc(url: string | undefined | null, w: PhotoWidth): string {
  if (!url) return '';
  if (!BLOB.test(url)) return url; // local previews (data:/blob:) and anything else: as is
  return `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`;
}
