import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import '../i18n'
import { BUNDLED_PACK } from './bundled'
import { validatePack } from './validate'
import { getActivePack, installPackUpdate } from './store'
import { db } from '../data/db'
import type { ContentPack, DoaItem } from './types'
import { DoaCard } from '../features/guide/DoaScreen'

/** TEST FIXTURE ONLY — placeholder text, not religious content, never shipped in the app. */
const fixtureDoa: DoaItem = {
  id: 'test-doa',
  title: { ms: 'Contoh ujian', en: 'Test example' },
  arabic: 'نص تجريبي',
  transliteration: 'nass tajribi',
  translation: { ms: 'Teks ujian', en: 'Test text' },
  sources: [{ title: 'Test source' }],
  status: 'draft',
}

const NEXT = BUNDLED_PACK.version + 1
const newer = (over: Partial<ContentPack> = {}): ContentPack => ({ ...BUNDLED_PACK, version: NEXT, ...over })

describe('content validation', () => {
  it('bundled pack is valid', () => {
    expect(validatePack(BUNDLED_PACK)).toEqual([])
  })

  it('rejects malformed packs', () => {
    expect(validatePack(null)).not.toEqual([])
    expect(validatePack({ ...BUNDLED_PACK, version: 0 })).toContain('version')
    expect(validatePack({ ...BUNDLED_PACK, guide: [BUNDLED_PACK.guide[0], BUNDLED_PACK.guide[0]] }).join()).toMatch(/duplicate/)
  })

  it('"approved" content must have reviewer, approver, dates and a source', () => {
    const approvedNoRecord = newer({ doa: [{ ...fixtureDoa, status: 'approved' }] })
    expect(validatePack(newer({ doa: [{ ...fixtureDoa, status: 'approved', sources: [] }] })).join()).toMatch(/without a source/)
    expect(validatePack(approvedNoRecord).join()).toMatch(/approved without full review record/)
    const complete = newer({
      doa: [
        {
          ...fixtureDoa,
          status: 'approved',
          review: { reviewer: 'R', reviewDate: '2026-12-01', approvedBy: 'Owner', approvalDate: '2026-12-02' },
        },
      ],
    })
    expect(validatePack(complete)).toEqual([])
  })
})

describe('content updates keep old content until a valid replacement is saved', () => {
  it('installs a newer valid pack', async () => {
    expect(await installPackUpdate(newer())).toEqual({ ok: true, version: NEXT })
    expect((await getActivePack()).version).toBe(NEXT)
  })

  it('rejects an invalid update and keeps the current content', async () => {
    await installPackUpdate(newer())
    const res = await installPackUpdate({ ...newer(), version: NEXT + 1, guide: 'broken' })
    expect(res).toMatchObject({ ok: false, reason: 'invalid' })
    expect((await getActivePack()).version).toBe(NEXT)
  })

  it('rejects an older or same version', async () => {
    await installPackUpdate(newer())
    expect(await installPackUpdate(newer())).toMatchObject({ ok: false, reason: 'not-newer' })
  })

  it('ignores a corrupted stored pack and falls back to bundled content', async () => {
    await db.contentPacks.put({ packId: 'umrah-guide', version: 9, installedAt: 'x', data: { junk: true } })
    expect((await getActivePack()).version).toBe(BUNDLED_PACK.version)
  })
})

describe('bundled guide content', () => {
  it('every written topic and doa records its source and is a draft until reviewed', () => {
    for (const g of BUNDLED_PACK.guide) {
      if (g.body.ms.length) {
        expect(g.status).toBe('draft')
        expect(g.sources.length).toBeGreaterThan(0)
        expect(g.body.en.length).toBeGreaterThan(0)
      } else expect(g.status).toBe('pending')
    }
    for (const d of BUNDLED_PACK.doa) {
      expect(d.status).toBe('draft')
      expect(d.sources.length).toBeGreaterThan(0)
    }
    expect(BUNDLED_PACK.guide.filter((g) => g.status === 'approved')).toHaveLength(0)
  })
})

describe('doa display', () => {
  it('shows Arabic right-to-left with translation, sources and a not-official warning', () => {
    render(<DoaCard doa={fixtureDoa} />)
    const arabic = screen.getByText('نص تجريبي')
    expect(arabic).toHaveAttribute('dir', 'rtl')
    expect(arabic).toHaveAttribute('lang', 'ar')
    expect(screen.getByText('Teks ujian')).toBeInTheDocument()
    expect(screen.getByText('Test source')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(/belum diluluskan secara rasmi/)
    expect(screen.getByText('Draf')).toBeInTheDocument()
  })
})
