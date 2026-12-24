# ブランチ運用戦略

## ブランチ構成

### `main` ブランチ
- **目的**: リリース管理・安定版
- **内容**:
  - 安定版のアプリケーションコード
  - リリース済みの機能
  - 本番環境対応済みのコード
- **GitHub Actions**: lint・テスト・ビルドのみ（デプロイなし）
- **使用者**: エンドユーザー・本番環境

### `develop` ブランチ
- **目的**: 開発統合・機能開発
- **内容**:
  - 開発中の最新機能
  - 機能統合・テスト用コード
  - 次期リリース候補
- **GitHub Actions**: lint・テスト・ビルドのみ（デプロイなし）
- **使用者**: 開発者・コントリビューター

### `gh-pages` ブランチ
- **目的**: 個人運用・実デプロイ
- **内容**:
  - `main`からマージされた安定版コード
  - 個人の実際のパーツDB
  - 運用固有の設定
- **GitHub Actions**: lint・テスト・ビルド + GitHub Pagesデプロイ
- **使用者**: エンドユーザー（個人）

## 運用フロー

### 開発フロー（開発者向け）

```bash
# 1. 機能開発
git checkout develop
git pull origin develop
npm run sync:db  # 必要に応じてgh-pagesの最新DBを同期（DBはコミットしない）
# ... 開発作業 ...

# 2. テスト確認
npm run lint
npm test
npm run dev    # ローカルで動作確認
npm run build  # ビルドエラーがないか確認

git add .
git commit -m "機能追加: XXX"
git push origin develop
```

### リリースフロー（メンテナー向け）

```bash
# 1. developの機能をmainにマージ
git checkout main
git pull origin main
git merge develop
git push origin main

# 2. リリースタグ作成（オプション）
git tag v1.x.x
git push origin v1.x.x
```

### 運用フロー（個人利用者向け）

```bash
# 1. 最新機能を取り込み（必要時）
git checkout gh-pages
npm run merge:release  # 安定版を取り込み（DBはgh-pages側を維持）
git push origin gh-pages

# 2. データベース更新（日常運用）
git checkout gh-pages
# ローカルでデータ編集後...
npm run import:db  # ダウンロードしたDBを検査して取り込む
git add public/database/eparts.db
git commit -m "在庫データ更新: [変更内容]"
git push origin gh-pages
# → 自動デプロイ実行
```

`gh-pages`のDBが唯一の正であり、次の点を守る。

- 在庫の編集は`gh-pages`ブランチで行う（他のブランチのDBは古い）
- `gh-pages`への取り込みに`git merge`を直接使わない。取り込み元だけがDBを変更していると、`.gitattributes`の`merge=ours`があっても警告なしで上書きされる
- DBが上書きされたままプッシュした場合は、CIの`scripts/check-db-merge.sh`がデプロイ前に停止し、復元手順を表示する

## GitHub Actions設定

### 実行ポリシー

- **トリガー**: `main`, `develop`, `gh-pages` 全ブランチ
- **CI**: 全ブランチで lint・テスト・ビルドを実行
- **デプロイ**: `gh-pages`ブランチのみ

### CIステップ（build-and-deploy）

1. `npm ci`
2. `npm run lint`
3. （`gh-pages`のみ）DBがマージで書き換わっていないかの検査
4. `git fetch origin gh-pages`（DB互換性テスト用）
5. `npm test`
6. `npm run build`
7. （`gh-pages`のみ）GitHub Pagesへデプロイ

実行環境: Node.js 24

### 各ブランチでのビルド目的

#### `develop` ブランチ

- **早期エラー検出**: 開発段階でのlint・ビルドエラーを即座に発見
- **DB互換性検証**: gh-pagesの`eparts.db`が開発中のコードで読めることをテスト
- **開発効率**: 壊れたコードがmainに到達するリスクを最小化

#### `main` ブランチ

- **リリース前検証**: 安定版コードの最終確認
- **品質保証**: `gh-pages` にマージする前の事前検証

#### `gh-pages` ブランチ

- **本番デプロイ**: 実際のGitHub Pagesへの配信
- **最終検証**: デプロイ直前の最終ビルドチェック

### リソース使用量

- **`develop` ブランチ**: lint・テスト・ビルドのみ（約1分）
- **`main` ブランチ**: lint・テスト・ビルドのみ（約1分）
- **`gh-pages` ブランチ**: lint・テスト・ビルド + デプロイ（約2〜4分）
- **月間コスト**: GitHub Actions無料枠内で運用可能

### 代替設定オプション

必要に応じて以下の設定変更が可能：

1. **効率重視**: `gh-pages` のみでビルド実行
2. **品質重視**: 現在の設定（全ブランチでビルド）
3. **分離型**: CI用とCD用のワークフローを分離

## メリット

1. **明確な役割分離**: 開発(develop)・安定版(main)・運用(gh-pages)が独立
2. **安全なリリース**: developでテスト後mainにマージする安全な流れ
3. **柔軟な更新**: 機能更新とDB更新を独立して実行可能
4. **品質保証**: lint・DBテスト・ビルドによる段階的検証
5. **安全性**: 本番DBはgh-pagesだけで更新し、取り込み時も維持する（develop/mainにも過去の時点の在庫データが含まれ、公開される点に注意）
6. **自動化**: gh-pagesプッシュで自動デプロイ
7. **バックアップ**: 個人DBもGitで履歴管理

## 初期セットアップ

```bash
# リポジトリクローン
git clone <repository-url>
cd ePartsDB
npm install

# 開発ブランチ作成（まだない場合）
git checkout -b develop
git push -u origin develop

# 個人運用ブランチ作成
git checkout -b gh-pages
git push -u origin gh-pages

# GitHub Pages設定: GitHub Actions使用
```

## ブランチ移行手順

既存のmainブランチからの移行：

```bash
# 1. 現在のmainからdevelopを作成
git checkout main
git checkout -b develop
git push -u origin develop

# 2. 今後の開発はdevelopで実施
# 3. mainは安定版のリリース専用に変更
```
