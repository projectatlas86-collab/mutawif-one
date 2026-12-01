import type { ContentPack, GuideTopic } from './types'

/**
 * Content shipped inside the app (works offline from first install).
 * IMPORTANT: no religious text is included yet. Topics are placeholders with status "pending"
 * until the Owner's qualified reviewer (decision D15) supplies or approves the content.
 */
const topic = (id: string, ms: string, en: string): GuideTopic => ({
  id,
  title: { ms, en },
  body: { ms: [], en: [] },
  sources: [],
  status: 'pending',
})

export const BUNDLED_PACK: ContentPack = {
  packId: 'umrah-guide',
  schemaVersion: 1,
  version: 1,
  publishedAt: '2026-12-01',
  guide: [
    topic('intro', 'Pengenalan Umrah', 'Introduction to Umrah'),
    topic('conditions', 'Syarat dan rukun Umrah', 'Conditions and pillars of Umrah'),
    topic('miqat', 'Miqat', 'Miqat'),
    topic('ihram', 'Ihram', 'Ihram'),
    topic('tawaf', 'Tawaf', 'Tawaf'),
    topic('sai', "Sa'i", "Sa'i"),
    topic('tahallul', 'Tahallul', 'Tahallul'),
    topic('prohibitions', 'Larangan semasa ihram', 'Prohibitions during ihram'),
    topic('mistakes', 'Kesilapan biasa', 'Common mistakes'),
  ],
  doa: [],
}
