// アプリからダウンロードした DB を、内容を検査したうえで gh-pages の作業ツリーに取り込む。
// 使い方: npm run import:db -- [ファイル] [--yes] [--force]
//   ファイル省略時は ~/Downloads の eparts*.db のうち最も新しいもの
//   --yes   確認を省略する
//   --force 古い DB と判定されても取り込む
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import initSqlJs from 'sql.js'

const DB = 'public/database/eparts.db'
const BACKUP_DIR = '.db-backup'
const TABLES = ['categories', 'parts', 'inventory']

class ImportError extends Error {}

const fail = (message) => {
  throw new ImportError(message)
}

const newestDownload = () => {
  const dir = path.join(homedir(), 'Downloads')
  const files = readdirSync(dir)
    .filter((name) => /^eparts.*\.db$/.test(name))
    .map((name) => path.join(dir, name))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  return files[0] ?? fail(`${dir} に eparts*.db がありません。`)
}

const scalar = (db, sql) => db.exec(sql)[0]?.values[0]?.[0]
const columns = (db, table) =>
  (db.exec(`PRAGMA table_info(${table})`)[0]?.values ?? []).map((row) => row[1]).join(',')
const rowsById = (db, table) =>
  new Map((db.exec(`SELECT * FROM ${table}`)[0]?.values ?? []).map((row) => [row[0], row]))
const lastId = (db, table) =>
  Number(scalar(db, `SELECT seq FROM sqlite_sequence WHERE name = '${table}'`) ?? 0)

const main = async () => {
  const args = process.argv.slice(2)
  const force = args.includes('--force')
  const yes = args.includes('--yes')
  const file = args.find((arg) => !arg.startsWith('--'))

  process.chdir(execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim())
  const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim()
  if (branch !== 'gh-pages') fail(`gh-pages ブランチで実行してください(現在: ${branch || '不明'})。`)

  const source = file ? path.resolve(process.env.INIT_CWD ?? '.', file) : newestDownload()
  console.log(`取り込み元: ${source} (${statSync(source).mtime.toLocaleString()})`)

  const SQL = await initSqlJs()
  const current = new SQL.Database(readFileSync(DB))
  let next
  try {
    next = new SQL.Database(readFileSync(source))
    const integrity = scalar(next, 'PRAGMA integrity_check')
    if (integrity !== 'ok') throw new Error(String(integrity))
  } catch (error) {
    fail(`DB ファイルが壊れています: ${error.message}`)
  }
  for (const table of TABLES) {
    if (columns(next, table) !== columns(current, table)) fail(`${table} テーブルの構造が異なります。`)
  }

  let removedParts = []
  let changes = 0
  for (const table of TABLES) {
    const before = rowsById(current, table)
    const after = rowsById(next, table)
    const added = [...after.keys()].filter((id) => !before.has(id)).length
    const removed = [...before.keys()].filter((id) => !after.has(id))
    const changed = [...after].filter(
      ([id, row]) => before.has(id) && JSON.stringify(row) !== JSON.stringify(before.get(id))
    ).length
    changes += added + removed.length + changed
    console.log(
      `  ${table}: ${before.size} → ${after.size} 件 (追加 ${added} / 変更 ${changed} / 削除 ${removed.length})`
    )
    if (table === 'parts') removedParts = removed.map((id) => before.get(id)[1])
  }
  if (changes === 0) {
    console.log('変更はありません。')
    return
  }
  if (removedParts.length > 0) {
    const rest = removedParts.length > 20 ? ` ほか ${removedParts.length - 20} 件` : ''
    console.warn(`⚠️  削除されるパーツ: ${removedParts.slice(0, 20).join(', ')}${rest}`)
  }

  // 採番済みの最大 ID は減らないため、小さければ古い DB を元に編集したものと分かる
  if (!force && TABLES.some((table) => lastId(next, table) < lastId(current, table))) {
    fail('現在の DB より古い DB を元にしています。取り込むと在庫データが失われます(--force で強制)。')
  }

  if (!yes) {
    if (!process.stdin.isTTY) fail('確認できないため中止しました(--yes で省略)。')
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    const answer = await rl.question('この内容で取り込みますか? [y/N] ')
    rl.close()
    if (answer.trim().toLowerCase() !== 'y') fail('中止しました。')
  }

  mkdirSync(BACKUP_DIR, { recursive: true })
  const backup = path.join(BACKUP_DIR, `eparts-${new Date().toISOString().replace(/[:.]/g, '-')}.db`)
  copyFileSync(DB, backup)
  copyFileSync(source, DB)
  console.log(`取り込みました(元の DB: ${backup})。内容を確認してコミットしてください。`)
}

// process.exit() は使わない。Node.js 24 では終了処理が停止することがある(nodejs/node#67596)
try {
  await main()
} catch (error) {
  if (!(error instanceof ImportError)) throw error
  console.error(`エラー: ${error.message}`)
  process.exitCode = 1
}
