#!/usr/bin/env bash
# gh-pages の DB がマージで書き換わっていないかを検査する(CI のデプロイ前に実行)。
# DB の正は「通常コミット(マージ以外)で最後に更新されたもの」とみなす。
# 使い方: check-db-merge.sh [対象コミット]  (省略時 HEAD)
set -euo pipefail

DB="public/database/eparts.db"
REF="${1:-HEAD}"

LAST="$(git log --first-parent --no-merges -1 --format=%H "$REF" -- "$DB")"
if [ -z "$LAST" ]; then
  echo "エラー: $DB を更新した通常コミットが見つかりません(履歴が浅い可能性があります)。" >&2
  exit 1
fi

if [ "$(git rev-parse "$REF:$DB")" != "$(git rev-parse "$LAST:$DB")" ]; then
  cat >&2 <<MSG
エラー: マージによって $DB が書き換えられています。
在庫データが失われるおそれがあるため中止します。次の手順で復元してください:
  git checkout $LAST -- $DB
  git commit -m "DBを復元"
MSG
  exit 1
fi

echo "OK: $DB は ${LAST:0:7} の内容のままです。"
