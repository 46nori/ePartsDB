import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { getSqlJs } from '../helpers/sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DB = 'public/database/eparts.db'

// Node.js には終了処理中にまれに停止する不具合がある(nodejs/node#54918)。
// spawnSync の待機中は Vitest の testTimeout が働かないため、ここで打ち切る。
const COMMAND_TIMEOUT_MS = 15_000

// 使い捨ての Git リポジトリで検証し、実際のリポジトリには触れない
describe('DB protection scripts', () => {
  let repo: string
  let production: Buffer

  const run = (command: string, ...args: string[]) => {
    const env = { ...process.env }
    for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key]
    const result = spawnSync(command, args, {
      cwd: repo,
      encoding: 'utf8',
      env,
      timeout: COMMAND_TIMEOUT_MS,
      killSignal: 'SIGKILL',
    })
    if (result.error) {
      const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
      throw new Error(`${[command, ...args].join(' ')}: ${result.error.message}\n${output}`)
    }
    return { status: result.status, output: result.stdout + result.stderr }
  }
  const git = (...args: string[]) => {
    const result = run('git', ...args)
    if (result.status !== 0) throw new Error(result.output)
  }
  const script = (name: string, ...args: string[]) => run('bash', `scripts/${name}`, ...args)
  const importDb = (...args: string[]) => run(process.execPath, 'scripts/import-db.mjs', ...args)
  const readDb = () => readFileSync(path.join(repo, DB))
  const writeDb = (data: Uint8Array) => writeFileSync(path.join(repo, DB), data)
  const commit = (message: string) => git('commit', '-qam', message)
  const edit = async (data: Uint8Array, sql: string) => {
    // Buffer のまま渡すと sql.js がメモリを共有し、元データまで書き換わるためコピーする
    const db = new (await getSqlJs()).Database(new Uint8Array(data))
    db.exec(sql)
    const result = db.export()
    db.close()
    return Buffer.from(result)
  }
  const addPart = (data: Uint8Array, name: string) =>
    edit(data, `INSERT INTO parts (name) VALUES ('${name}')`)

  beforeEach(async () => {
    repo = mkdtempSync(path.join(tmpdir(), 'eparts-'))
    cpSync(path.join(ROOT, 'scripts'), path.join(repo, 'scripts'), { recursive: true })
    symlinkSync(path.join(ROOT, 'node_modules'), path.join(repo, 'node_modules'))
    mkdirSync(path.join(repo, 'public/database'), { recursive: true })
    writeFileSync(path.join(repo, 'app.txt'), 'v1\n')
    writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n.db-backup/\n*.new.db\n')
    production = await addPart(readFileSync(path.join(ROOT, DB)), 'production part')
    writeDb(production)
    git('init', '-q', '-b', 'main')
    git('config', 'user.name', 'test')
    git('config', 'user.email', 'test@example.invalid')
    git('config', 'commit.gpgsign', 'false')
    git('add', '.')
    git('commit', '-qm', 'base')
    git('branch', 'gh-pages')
  })
  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  const changeDbOnMain = async () => {
    writeDb(await edit(production, 'DELETE FROM inventory; DELETE FROM parts;'))
    writeFileSync(path.join(repo, 'app.txt'), 'v2\n')
    commit('feature with DB change')
    git('checkout', '-q', 'gh-pages')
    git('commit', '-q', '--allow-empty', '-m', 'diverge')
  }

  it('CI check detects a DB overwritten by a plain merge, and accepts the restore', async () => {
    await changeDbOnMain()
    git('merge', '-q', '--no-edit', 'main')
    expect(readDb().equals(production)).toBe(false)
    expect(script('check-db-merge.sh').status).toBe(1)

    writeDb(production)
    commit('restore')
    expect(script('check-db-merge.sh').status).toBe(0)
  })

  it('merge:release takes the code but keeps the DB when only main changed it', async () => {
    await changeDbOnMain()
    const result = script('merge-release.sh')
    expect(result.status, result.output).toBe(0)
    expect(readDb().equals(production)).toBe(true)
    expect(readFileSync(path.join(repo, 'app.txt'), 'utf8')).toBe('v2\n')
    expect(script('check-db-merge.sh').status).toBe(0)
  })

  it('merge:release keeps the DB when both branches changed it', async () => {
    await changeDbOnMain()
    const updated = await addPart(production, 'newer part')
    writeDb(updated)
    commit('stock update')
    const result = script('merge-release.sh')
    expect(result.status, result.output).toBe(0)
    expect(readDb().equals(updated)).toBe(true)
  })

  it('sync:db refuses to run on gh-pages or to discard uncommitted DB edits', async () => {
    const edited = await addPart(production, 'uncommitted')
    writeDb(edited)
    expect(script('sync-eparts-db.sh').status).toBe(1)
    expect(readDb().equals(edited)).toBe(true)
    expect(script('sync-eparts-db.sh', '--force').status).toBe(0)
    expect(readDb().equals(production)).toBe(true)

    git('checkout', '-q', 'gh-pages')
    writeDb(edited)
    expect(script('sync-eparts-db.sh', '--force').status).toBe(1)
    expect(readDb().equals(edited)).toBe(true)
  })

  it('dev server start warns only when the DB differs from gh-pages', async () => {
    const warn = () => run(process.execPath, 'scripts/warn-stale-db.mjs')
    expect(warn()).toEqual({ status: 0, output: '' })
    writeDb(await addPart(production, 'local only'))
    expect(warn().output).toContain('本番(gh-pages)と異なります')

    // ローカルに gh-pages がなく origin にだけある場合
    git('update-ref', 'refs/remotes/origin/gh-pages', 'gh-pages')
    git('branch', '-qD', 'gh-pages')
    expect(warn().output).toContain('本番(gh-pages)と異なります')
  })

  it('import:db accepts a newer DB and rejects stale, broken or wrong-branch ones', async () => {
    const newer = await addPart(production, 'newer part')
    const incoming = path.join(repo, 'x.new.db')
    writeFileSync(incoming, newer)
    expect(importDb(incoming, '--yes').status).toBe(1) // main ブランチ

    git('checkout', '-q', 'gh-pages')
    expect(importDb(incoming).status).toBe(1) // 確認なしでは取り込まない
    expect(readDb().equals(production)).toBe(true)
    const accepted = importDb(incoming, '--yes')
    expect(accepted.status, accepted.output).toBe(0)
    expect(readDb().equals(newer)).toBe(true)

    writeFileSync(incoming, production) // 1つ前の DB
    expect(importDb(incoming, '--yes').output).toContain('古い DB')
    writeFileSync(incoming, 'not a database')
    expect(importDb(incoming, '--yes').output).toContain('壊れています')
    expect(readDb().equals(newer)).toBe(true)
  })
})
