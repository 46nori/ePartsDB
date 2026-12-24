import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { EXPECTED_SCHEMA, getSqlJs, getTableColumns, queryCount } from '../helpers/sqlite'

function readGhPagesDb(): Buffer {
  for (const ref of ['origin/gh-pages', 'gh-pages']) {
    try {
      return execFileSync('git', ['show', `${ref}:public/database/eparts.db`], {
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch {
      // try next ref
    }
  }
  throw new Error('gh-pages branch is not available. Run: git fetch origin gh-pages')
}

// 内容の一致は求めない。一致を必須にすると本番DBを他ブランチにコミットすることになり、
// gh-pages へのマージでDBが上書きされる危険が増えるため。
describe('gh-pages eparts.db compatibility', () => {
  it('production DB on gh-pages works with the code on this branch', async () => {
    const SQL = await getSqlJs()
    const db = new SQL.Database(readGhPagesDb())
    try {
      expect(db.exec('PRAGMA integrity_check')[0].values[0][0]).toBe('ok')
      for (const [table, columns] of Object.entries(EXPECTED_SCHEMA)) {
        expect(getTableColumns(db, table)).toEqual(columns)
      }
      expect(queryCount(db, 'SELECT COUNT(*) FROM parts')).toBeGreaterThan(0)
    } finally {
      db.close()
    }
  })
})
