/**
 * Map an audio MIME type to a filesystem extension (with leading dot).
 * Used when minting storage keys so the object name matches what the
 * transcription worker and downstream tooling expect.
 *
 * Unknown / missing MIME → `.bin` (never throw — storage key generation
 * must never block upload URL minting).
 */
export function audioExtFromMime(mime: string | undefined | null): string {
  if (!mime) return '.bin'
  const m = mime.toLowerCase()
  if (m.includes('webm')) return '.webm'
  if (m.includes('mpeg') || m.includes('mp3')) return '.mp3'
  if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return '.m4a'
  if (m.includes('wav')) return '.wav'
  if (m.includes('ogg')) return '.ogg'
  if (m.includes('flac')) return '.flac'
  return '.bin'
}
