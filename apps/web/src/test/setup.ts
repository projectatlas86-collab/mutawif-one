import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { setLanguage } from '../i18n'
import { db } from '../data/db'
import { clearStorageError } from '../data/storageStatus'

afterEach(async () => {
  cleanup()
  setLanguage('ms')
  clearStorageError()
  await Promise.all(db.tables.map((t) => t.clear()))
})
