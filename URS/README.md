# ファイル一覧 (URS/)

## 要求仕様書

Requirement.md

## データベーススキーマ

schema.sql

## SQLiteデーターベースのサンプル

| File                 | Content            |
|----------------------|--------------------|
| empty-eparts.db      | 空   　　　 　　　　　|
| category-eparts.db   | カテゴリデータだけ存在 |
| sample-eparts.db     | 340個程度のサンプル（gh-pages更新時に同期） |

### 空DBの生成例

`empty-eparts.db`の生成方法:

```bash
sqlite3 empty-eparts.db < schema.sql
```

## 本番DB（developブランチ）

本番DBは`gh-pages`ブランチの`public/database/eparts.db`。developのDBは過去の時点のコピーなので、最新データで確認したいときだけ同期する（コミットはしない）。

```bash
npm run sync:db
npm test
```
