/** Share helpers used by Astro pages and the React gallery. */

export function absoluteMediaUrl(siteUrl: string, mediaUrl: string): string {
  if (/^https?:\/\//i.test(mediaUrl)) return mediaUrl;
  return `${siteUrl.replace(/\/$/, '')}${mediaUrl.startsWith('/') ? '' : '/'}${mediaUrl}`;
}
