import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { EPARTS_DB_PATH } from '../helpers/sqlite'

vi.mock('../../src/utils/sqljs', async () => ({
  getSqlJs: (await import('../helpers/sqlite')).getSqlJs,
}))

import { DatabaseManager } from '../../src/utils/database'

describe('DatabaseManager', () => {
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
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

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

  it('treats % and _ in keywords as ordinary characters', () => {
    const add = (name: string) => manager.addPart({ name, category_id: 1, quantity: 0 })
    add('zz%50')
    add('zz_50')
    add('zz\\50')
    add('zzx50')
    const names = (keyword: string, categoryId?: number) =>
      manager.getPartsWithInventory(categoryId, keyword).map((part) => part.name)

    expect(names('zz%5')).toEqual(['zz%50'])
    expect(names('zz_5')).toEqual(['zz_50'])
    expect(names('zz\\5')).toEqual(['zz\\50'])
    expect(names('zz_5', 1)).toEqual(['zz_50'])
    expect(names('ZZ')).toHaveLength(4)
  })

  it('does not report sample data as saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404 }))
    const fallback = new DatabaseManager()
    await fallback.initialize()
    expect(fallback.getUseSampleData()).toBe(true)
    expect(await fallback.downloadDatabase()).toBe(false)
  })
})
