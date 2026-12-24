#!/usr/bin/env bash
# gh-pages の本番 DB を、開発用に現在のブランチへコピーする。
# 使い方: sync-eparts-db.sh [--force]  (--force: 未コミットの DB 変更を破棄する)
set -euo pipefail

DB="public/database/eparts.db"
cd "$(git rev-parse --show-toplevel)"

if [ "$(git branch --show-current)" = "gh-pages" ]; then
  echo "エラー: gh-pages は DB の同期元です。編集中の DB を失うため、このブランチでは実行できません。" >&2
  exit 1
fi
if [ "${1:-}" != "--force" ] && [ -n "$(git status --porcelain -- "$DB")" ]; then
  echo "エラー: $DB に未コミットの変更があります。破棄してよければ次を実行してください:" >&2
  echo "  npm run sync:db -- --force" >&2
  exit 1
fi

if ! git rev-parse --verify --quiet gh-pages >/dev/null; then
  echo "Fetching gh-pages branch..."
  git fetch origin gh-pages:gh-pages
fi

# ローカルの gh-pages が origin より古ければ origin 側を使う
REF="gh-pages"
if git rev-parse --verify --quiet origin/gh-pages >/dev/null \
  && git merge-base --is-ancestor gh-pages origin/gh-pages; then
  REF="origin/gh-pages"
fi

# 取り出しに失敗しても既存の DB を壊さないよう、一時ファイル経由で置き換える
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
git show "$REF:$DB" > "$TMP"
cat "$TMP" > "$DB"
echo "Synced eparts.db from $REF ($(wc -c < "$DB" | tr -d ' ') bytes) -> $DB"
