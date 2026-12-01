import { describe, expect, it } from 'vitest'
import { db, LOCAL_JOURNEY_ID, type EmergencyContact, type Flight } from './db'
import { saveRecord, updateJourney } from './repository'
import { BackupError, collectBackup, decryptBackup, encryptBackup, restoreBackup, PBKDF2_ITERATIONS } from './backup'

const FAST = 1000 // fewer rounds only to keep tests quick; the app uses PBKDF2_ITERATIONS

async function seed() {
  await updateJourney({ departureDate: '2027-03-15', agencyName: 'Agensi Contoh' })
  await saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'outbound', flightNo: 'MH150' })
  await saveRecord<EmergencyContact>('contacts', { name: 'Aminah', phone: '0123456789', confirmed: true })
}

describe('encrypted backup', () => {
  it('the app uses at least 600,000 PBKDF2 rounds', () => {
    expect(PBKDF2_ITERATIONS).toBeGreaterThanOrEqual(600_000)
  })

  it('round-trips: export, then decrypt with the right password', async () => {
    await seed()
    const file = JSON.stringify(await encryptBackup(await collectBackup(), 'kata-laluan-1', FAST))
    expect(file).not.toContain('MH150') // contents are not readable in the file
    expect(file).not.toContain('Aminah')
    const back = await decryptBackup(file, 'kata-laluan-1')
    expect(back.data.flights[0]).toMatchObject({ flightNo: 'MH150' })
    expect(back.data.contacts[0]).toMatchObject({ name: 'Aminah' })
  })

  it('rejects a wrong password', async () => {
    await seed()
    const file = JSON.stringify(await encryptBackup(await collectBackup(), 'kata-laluan-1', FAST))
    await expect(decryptBackup(file, 'salah-salah')).rejects.toMatchObject({ code: 'wrong-password' })
  })

  it('rejects a tampered file', async () => {
    await seed()
    const enc = await encryptBackup(await collectBackup(), 'kata-laluan-1', FAST)
    const bytes = atob(enc.data).split('')
    bytes[5] = String.fromCharCode(bytes[5].charCodeAt(0) ^ 1)
    const tampered = JSON.stringify({ ...enc, data: btoa(bytes.join('')) })
    await expect(decryptBackup(tampered, 'kata-laluan-1')).rejects.toBeInstanceOf(BackupError)
  })

  it('rejects short passwords and non-backup files', async () => {
    await expect(encryptBackup(await collectBackup(), 'short')).rejects.toMatchObject({ code: 'weak-password' })
    await expect(decryptBackup('{"hello":1}', 'whatever1')).rejects.toMatchObject({ code: 'not-a-backup' })
    await expect(decryptBackup('not json', 'whatever1')).rejects.toMatchObject({ code: 'not-a-backup' })
  })

  it('restore onto an empty phone brings everything back', async () => {
    await seed()
    const file = JSON.stringify(await encryptBackup(await collectBackup(), 'kata-laluan-1', FAST))
    await Promise.all(db.tables.map((t) => t.clear()))
    const s = await restoreBackup(await decryptBackup(file, 'kata-laluan-1'))
    expect(s.added).toBeGreaterThan(3)
    expect((await db.flights.toArray())[0]).toMatchObject({ flightNo: 'MH150' })
    expect((await db.contacts.toArray())[0]).toMatchObject({ name: 'Aminah' })
  })

  it('restore never deletes and keeps newer data on the phone', async () => {
    await seed()
    const file = JSON.stringify(await encryptBackup(await collectBackup(), 'kata-laluan-1', FAST))
    const flight = (await db.flights.toArray())[0]
    await saveRecord<Flight>('flights', { ...flight, flightNo: 'MH999' }) // newer local edit
    await saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'return', flightNo: 'MH151' }) // not in backup
    const s = await restoreBackup(await decryptBackup(file, 'kata-laluan-1'))
    expect(s.keptNewer).toBeGreaterThan(0)
    const nos = (await db.flights.toArray()).map((f) => f.flightNo).sort()
    expect(nos).toEqual(['MH151', 'MH999'])
  })
})
