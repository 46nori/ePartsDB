// npm run dev の前に、編集対象の DB が本番(gh-pages)と異なる場合に警告する。
import { execFileSync } from 'node:child_process'

const DB = 'public/database/eparts.db'
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()

try {
  const branch = git('branch', '--show-current')
  if (branch !== 'gh-pages') {
    // ローカルと origin の gh-pages のうち、存在するもののどれとも一致しなければ警告する
    const production = git('for-each-ref', '--format=%(refname)', 'refs/heads/gh-pages', 'refs/remotes/origin/gh-pages')
      .split('\n')
      .filter(Boolean)
      .map((ref) => git('rev-parse', `${ref}:${DB}`))
    if (production.length > 0 && !production.includes(git('hash-object', DB))) {
      console.warn(`
⚠️  この DB は本番(gh-pages)と異なります(現在のブランチ: ${branch || '不明'})
   ここで編集・同期した DB を gh-pages に置くと、本番の在庫データが失われます。
   在庫を更新するときは gh-pages ブランチで起動してください。
`)
    }
  }
} catch {
  // git や gh-pages がない環境では何もしない(開発サーバーの起動は妨げない)
}
