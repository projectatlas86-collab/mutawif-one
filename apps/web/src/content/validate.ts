import type { ContentPack, Localized, ReviewStatus, Source } from './types'

const STATUSES: ReviewStatus[] = ['pending', 'draft', 'reviewed', 'approved']

/**
 * Checks a content pack before it is used or installed. Returns a list of problems (empty = valid).
 * Also enforces governance: "approved" items must name a reviewer, review date, approver and source.
 */
export function validatePack(p: unknown): string[] {
  const errors: string[] = []
  const pack = p as Partial<ContentPack>
  if (!pack || typeof pack !== 'object') return ['not an object']
  if (pack.packId !== 'umrah-guide') errors.push('packId')
  if (pack.schemaVersion !== 1) errors.push('schemaVersion')
  if (!Number.isInteger(pack.version) || (pack.version ?? 0) < 1) errors.push('version')
  if (typeof pack.publishedAt !== 'string') errors.push('publishedAt')
  if (!Array.isArray(pack.guide)) errors.push('guide')
  if (!Array.isArray(pack.doa)) errors.push('doa')
  if (errors.length) return errors

  const ids = new Set<string>()
  const checkCommon = (where: string, item: { id?: unknown; title?: unknown; sources?: unknown; status?: unknown; review?: { reviewer?: string; reviewDate?: string; approvedBy?: string; approvalDate?: string } }) => {
    if (typeof item.id !== 'string' || !item.id) errors.push(`${where}: id`)
    else if (ids.has(item.id)) errors.push(`${where}: duplicate id ${item.id}`)
    else ids.add(item.id)
    if (!isLocalized(item.title)) errors.push(`${where}: title`)
    if (!Array.isArray(item.sources) || !(item.sources as Source[]).every((s) => typeof s?.title === 'string'))
      errors.push(`${where}: sources`)
    if (!STATUSES.includes(item.status as ReviewStatus)) errors.push(`${where}: status`)
    if (item.status === 'approved') {
      const r = item.review
      if (!r?.reviewer || !r.reviewDate || !r.approvedBy || !r.approvalDate)
        errors.push(`${where}: approved without full review record`)
      if (!(item.sources as Source[]).length) errors.push(`${where}: approved without a source`)
    }
  }

  pack.guide!.forEach((g, i) => {
    checkCommon(`guide[${i}]`, g)
    if (!g.body || !Array.isArray(g.body.ms) || !Array.isArray(g.body.en)) errors.push(`guide[${i}]: body`)
    if (g.status === 'approved' && (!g.body.ms.length || !g.body.en.length)) errors.push(`guide[${i}]: approved but empty`)
  })
  pack.doa!.forEach((d, i) => {
    checkCommon(`doa[${i}]`, d)
    if (typeof d.arabic !== 'string' || !d.arabic.trim()) errors.push(`doa[${i}]: arabic`)
    if (!isLocalized(d.translation)) errors.push(`doa[${i}]: translation`)
  })
  return errors
}

function isLocalized(v: unknown): v is Localized {
  const l = v as Localized
  return !!l && typeof l.ms === 'string' && typeof l.en === 'string' && !!l.ms && !!l.en
}
