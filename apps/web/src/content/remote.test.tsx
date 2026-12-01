import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import '../i18n'
import { syncPublishedContent } from './remote'
import { getActivePack } from './store'
import { BUNDLED_PACK } from './bundled'
import { setSupabaseForTests } from '../data/cloud/client'
import { db } from '../data/db'
import { EmergencyDirectory } from '../features/emergency/EmergencyDirectory'

function fakeWithVersions(rows: { version: number; data: unknown }[]) {
  const b: Record<string, unknown> = {}
  for (const m of ['select', 'order', 'limit', 'eq']) b[m] = () => b
  b.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok)
  return { from: () => b } as unknown as SupabaseClient
}

afterEach(() => setSupabaseForTests(undefined))
const pack = (v: number) => ({ ...BUNDLED_PACK, version: v })

describe('published content from the admin dashboard', () => {
  it('downloads a newer published version', async () => {
    setSupabaseForTests(fakeWithVersions([{ version: 101, data: pack(101) }]))
    expect(await syncPublishedContent()).toBe('updated')
    expect((await getActivePack()).version).toBe(101)
  })

  it('keeps the current content if the download is broken', async () => {
    setSupabaseForTests(fakeWithVersions([{ version: 101, data: pack(101) }]))
    await syncPublishedContent()
    setSupabaseForTests(fakeWithVersions([{ version: 102, data: { broken: true } }]))
    expect(await syncPublishedContent()).toBe('failed')
    expect((await getActivePack()).version).toBe(101)
  })

  it('follows a retraction back to the previous version, or to built-in content', async () => {
    setSupabaseForTests(fakeWithVersions([{ version: 102, data: pack(102) }]))
    await syncPublishedContent()
    setSupabaseForTests(fakeWithVersions([{ version: 101, data: pack(101) }]))
    expect(await syncPublishedContent()).toBe('rolled-back')
    expect((await getActivePack()).version).toBe(101)
    setSupabaseForTests(fakeWithVersions([]))
    expect(await syncPublishedContent()).toBe('rolled-back')
    expect((await getActivePack()).version).toBe(BUNDLED_PACK.version)
  })
})

describe('emergency directory', () => {
  it('shows verified entries with source and verification date, and a call button', async () => {
    await db.contentPacks.put({
      packId: 'emergency-directory',
      version: 1,
      installedAt: '2026-12-01T00:00:00Z',
      data: [
        { id: '1', category: 'emergency', city: 'saudi', name_ms: 'Ambulans', name_en: 'Ambulance', phone: '997', source: 'Sumber ujian', verified_on: '2026-12-01', sort_order: 1 },
      ],
    })
    render(<EmergencyDirectory />)
    expect(await screen.findByText('Ambulans')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /997/ })).toHaveAttribute('href', 'tel:997')
    expect(screen.getByText(/Sumber: Sumber ujian · disahkan 1 Disember 2026/)).toBeInTheDocument()
  })

  it('without verified entries, says they are being verified', async () => {
    render(<EmergencyDirectory />)
    expect(await screen.findByText(/selepas disahkan/)).toBeInTheDocument()
  })
})
