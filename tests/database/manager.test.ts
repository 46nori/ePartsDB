import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { EPARTS_DB_PATH } from '../helpers/sqlite'

vi.mock('../../src/utils/sqljs', async () => ({
  getSqlJs: (await import('../helpers/sqlite')).getSqlJs,
}))

import { DatabaseManager } from '../../src/utils/database'

describe('DatabaseManager undo', () => {
  let manager: DatabaseManager
  let partId: number
  let original: number
  const quantity = () => manager.getPartById(partId)!.quantity
  const stubPicker = (showSaveFilePicker: () => Promise<unknown>) =>
    vi.stubGlobal('window', { showSaveFilePicker })

  beforeEach(async () => {
    const file = readFileSync(EPARTS_DB_PATH)
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      arrayBuffer: async () => new Uint8Array(file).buffer,
    }))
    manager = new DatabaseManager()
    await manager.initialize()
    const part = manager.getPartsWithInventory()[0]
    partId = part.id
    original = part.quantity
  })
  afterEach(() => vi.unstubAllGlobals())

  it('returns to the loaded state when nothing was synced', async () => {
    manager.updateInventoryQuantity(partId, original + 1)
    await manager.resetDatabase()
    expect(quantity()).toBe(original)
    expect(manager.getHasChanges()).toBe(false)
  })

  it('keeps synced edits and discards only later ones', async () => {
    stubPicker(async () => ({
      createWritable: async () => ({ write: async () => {}, close: async () => {} }),
    }))
    manager.updateInventoryQuantity(partId, original + 1)
    expect(await manager.downloadDatabase()).toBe(true)
    manager.updateInventoryQuantity(partId, original + 2)
    await manager.resetDatabase()
    expect(quantity()).toBe(original + 1)
  })

  it('does not treat a cancelled save as synced', async () => {
    stubPicker(async () => {
      throw Object.assign(new Error('cancelled'), { name: 'AbortError' })
    })
    manager.updateInventoryQuantity(partId, original + 1)
    await manager.downloadDatabase()
    expect(manager.getHasChanges()).toBe(true)
    await manager.resetDatabase()
    expect(quantity()).toBe(original)
  })
})
