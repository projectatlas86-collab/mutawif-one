import { db, type RecordMeta } from './db'

/**
 * Encrypted journey backup (Master Instruction 11.1–11.3).
 * - Standard browser cryptography only (Web Crypto): AES-GCM 256-bit, key from the password with
 *   PBKDF2-SHA-256 (600,000 rounds, random salt). No custom cryptography.
 * - The password never leaves the device and is not stored. Lost password = backup cannot be opened.
 * - A wrong password or a changed file is rejected (AES-GCM authentication + SHA-256 checksum).
 * - Import never deletes anything: a record is only replaced by a newer version of itself.
 */
export const BACKUP_TABLES = ['journeys', 'flights', 'hotels', 'itinerary', 'checklist', 'contacts', 'places'] as const
type BackupTable = (typeof BACKUP_TABLES)[number]

export type BackupPayload = {
  format: 'mutawif-backup'
  schemaVersion: 1
  exportedAt: string
  data: Record<BackupTable, RecordMeta[]>
  checksum: string // SHA-256 of JSON.stringify(data)
}

export type EncryptedBackup = {
  format: 'mutawif-backup-encrypted'
  version: 1
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  cipher: { name: 'AES-GCM'; iv: string }
  data: string
}

export const PBKDF2_ITERATIONS = 600_000
export const MIN_PASSWORD_LENGTH = 8

const enc = new TextEncoder()
const dec = new TextDecoder()

function b64(bytes: ArrayBuffer | Uint8Array): string {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}

function unb64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function sha256(text: string): Promise<string> {
  return b64(await crypto.subtle.digest('SHA-256', enc.encode(text)))
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function collectBackup(): Promise<BackupPayload> {
  const data = {} as Record<BackupTable, RecordMeta[]>
  for (const t of BACKUP_TABLES) {
    data[t] = ((await db.table(t).toArray()) as RecordMeta[]).filter((r) => !r.deleted)
  }
  return { format: 'mutawif-backup', schemaVersion: 1, exportedAt: new Date().toISOString(), data, checksum: await sha256(JSON.stringify(data)) }
}

export async function encryptBackup(payload: BackupPayload, password: string, iterations = PBKDF2_ITERATIONS): Promise<EncryptedBackup> {
  if (password.length < MIN_PASSWORD_LENGTH) throw new BackupError('weak-password')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt, iterations)
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(payload)))
  return {
    format: 'mutawif-backup-encrypted',
    version: 1,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: b64(salt) },
    cipher: { name: 'AES-GCM', iv: b64(iv) },
    data: b64(cipher),
  }
}

export type BackupErrorCode = 'weak-password' | 'not-a-backup' | 'wrong-password' | 'corrupted' | 'newer-version'

export class BackupError extends Error {
  code: BackupErrorCode
  constructor(code: BackupErrorCode) {
    super(code)
    this.code = code
  }
}

export async function decryptBackup(fileText: string, password: string): Promise<BackupPayload> {
  let file: EncryptedBackup
  try {
    file = JSON.parse(fileText)
  } catch {
    throw new BackupError('not-a-backup')
  }
  if (file?.format !== 'mutawif-backup-encrypted') throw new BackupError('not-a-backup')
  if (file.version !== 1) throw new BackupError('newer-version')
  let plain: ArrayBuffer
  try {
    const key = await deriveKey(password, unb64(file.kdf.salt), file.kdf.iterations)
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.cipher.iv) }, key, unb64(file.data))
  } catch {
    // AES-GCM refuses to decrypt with the wrong key or if any byte was changed.
    throw new BackupError('wrong-password')
  }
  let payload: BackupPayload
  try {
    payload = JSON.parse(dec.decode(plain))
  } catch {
    throw new BackupError('corrupted')
  }
  if (payload.format !== 'mutawif-backup') throw new BackupError('not-a-backup')
  if (payload.schemaVersion !== 1) throw new BackupError('newer-version')
  if ((await sha256(JSON.stringify(payload.data))) !== payload.checksum) throw new BackupError('corrupted')
  for (const t of BACKUP_TABLES) {
    if (payload.data[t] === undefined) payload.data[t] = [] // backup made before this table existed
    if (!Array.isArray(payload.data[t])) throw new BackupError('corrupted')
  }
  return payload
}

export type RestoreSummary = { added: number; updated: number; keptNewer: number }

/** Merges a backup into this phone. Never deletes; newer local versions are kept. */
export async function restoreBackup(payload: BackupPayload): Promise<RestoreSummary> {
  const summary: RestoreSummary = { added: 0, updated: 0, keptNewer: 0 }
  const tables = BACKUP_TABLES.map((t) => db.table(t))
  await db.transaction('rw', tables, async () => {
    for (const t of BACKUP_TABLES) {
      for (const incoming of payload.data[t]) {
        if (typeof incoming?.id !== 'string') continue
        const local = (await db.table(t).get(incoming.id)) as RecordMeta | undefined
        if (!local) {
          await db.table(t).put({ ...incoming, syncStatus: 'pending' })
          summary.added++
        } else if (incoming.version > local.version || (incoming.version === local.version && incoming.updatedAt > local.updatedAt)) {
          await db.table(t).put({ ...incoming, syncStatus: 'pending' })
          summary.updated++
        } else {
          summary.keptNewer++
        }
      }
    }
  })
  return summary
}

export function backupFileName(date = new Date()) {
  return `Mutawif-One-backup-${date.toISOString().slice(0, 10)}.json`
}
