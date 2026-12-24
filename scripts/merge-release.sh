#!/usr/bin/env bash
# DB を必ず gh-pages 側のまま保って、最新機能を gh-pages に取り込む。
# (.gitattributes の merge=ours では、取り込み元だけが DB を変更した場合に上書きを防げない)
# 使い方: merge-release.sh [取り込み元]  (省略時 main)
set -euo pipefail

DB="public/database/eparts.db"
SRC="${1:-main}"
cd "$(git rev-parse --show-toplevel)"

if [ "$(git branch --show-current)" != "gh-pages" ]; then
  echo "エラー: gh-pages ブランチで実行してください。" >&2
  exit 1
fi
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "エラー: 未コミットの変更があります。先にコミットしてください。" >&2
  exit 1
fi
git rev-parse --verify --quiet "$SRC^{commit}" >/dev/null || {
  echo "エラー: '$SRC' が見つかりません。" >&2
  exit 1
}

BEFORE="$(git rev-parse "HEAD:$DB")"

# 競合時は終了コードが 1 になるため、結果は MERGE_HEAD の有無で判断する
git merge --no-ff --no-commit "$SRC" || true
if ! git rev-parse --verify --quiet MERGE_HEAD >/dev/null; then
  if git merge-base --is-ancestor "$SRC" HEAD; then
    echo "取り込む変更はありません。"
    exit 0
  fi
  echo "エラー: マージを開始できませんでした。" >&2
  exit 1
fi

git checkout HEAD -- "$DB"

if [ -n "$(git diff --name-only --diff-filter=U)" ]; then
  echo "DB は gh-pages 側を維持しました。次のファイルの競合を解決して git commit してください:" >&2
  git diff --name-only --diff-filter=U >&2
  exit 1
fi

git commit --no-edit
if [ "$(git rev-parse "HEAD:$DB")" != "$BEFORE" ]; then
  echo "エラー: DB が変化しています。プッシュしないでください。" >&2
  exit 1
fi
echo "マージ完了。DB は変更されていません。"
