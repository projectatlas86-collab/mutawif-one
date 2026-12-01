/**
 * Content pack format for Umrah Guide and Doa & Zikir (Master Instruction 5.4, 5.5, 12.3, 12.4).
 * Workflow: draft → qualified reviewer → Owner approval → publish. Only "approved" may be shown as official.
 */
export type Localized = { ms: string; en: string }
export type LocalizedParagraphs = { ms: string[]; en: string[] }

export type ReviewStatus = 'pending' | 'draft' | 'reviewed' | 'approved'

export type Source = { title: string; reference?: string; url?: string }

export type ReviewRecord = {
  reviewer?: string
  reviewDate?: string // YYYY-MM-DD
  approvedBy?: string
  approvalDate?: string
}

export type GuideTopic = {
  id: string
  title: Localized
  body: LocalizedParagraphs // empty until content is written and reviewed
  sources: Source[]
  status: ReviewStatus
  review?: ReviewRecord
}

export type DoaItem = {
  id: string
  title: Localized
  arabic: string
  transliteration?: string
  translation: Localized
  context?: Localized // when it is recited, if applicable
  sources: Source[]
  status: ReviewStatus
  review?: ReviewRecord
}

export type ContentPack = {
  packId: 'umrah-guide'
  schemaVersion: 1
  version: number // increases with every published change
  publishedAt: string
  guide: GuideTopic[]
  doa: DoaItem[]
}
