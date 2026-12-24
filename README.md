# ePartsDB - 電子パーツ在庫管理システム

電子パーツの在庫を効率的に管理するためのWebアプリケーションです。
主に個人で利用することを想定して作成しました。面倒なサーバ管理やデータベースのバックアップに煩わされることなく、無料で運用できます。屋外でも在庫状況を参照できます。

このプログラムおよびドキュメントは、GitHub CopilotのAgentモードで生成しました。使用したモデルはClaude Sonnet 4です。
コード生成の元になった要求仕様は[こちら](URS/Requirement.md)。

## システム概要

### 主な特徴

- **2つの運用モード**: リモート閲覧用とローカル編集用
- **ブラウザ内SQLite**: sql.jsによるクライアントサイドデータベース
- **レスポンシブUI**: PC・タブレット・スマートフォン対応
- **静的ホスティング**: GitHub Pages等での簡単デプロイ

### 基本機能

- **パーツ検索**: カテゴリ別検索・キーワード検索
- **在庫管理**: 在庫数の表示・編集（ローカルモード）
- **パーツ管理**: 詳細表示・編集・追加・削除
- **カテゴリ管理**: カテゴリ名編集・表示順序変更・追加・削除
- **データ同期**: 編集内容のダウンロード・バックアップ

### 技術スタック

- **フロントエンド**: React 18 + TypeScript + Vite 6
- **データベース**: SQLite + sql.js 1.17（npmパッケージからWASMをバンドル）
- **スタイリング**: Tailwind CSS 3
- **アイコン**: Lucide React 1.x
- **テスト**: Vitest（DB互換性テスト）
- **Lint**: ESLint 9（flat config）
- **ホスティング**: GitHub Pages（静的）

### プロジェクト統計

- **総コード行数**: 約3,000行（TypeScript/React）
- **コンポーネント数**: 7個（React TSX）
- **自動テスト**: 20件（DB読み込み・スキーマ・ラウンドトリップ・DB保護等）
- **対応ブラウザ**: Chrome, Safari, Firefox, Edge

## 使い方

> **重要**: このシステムを利用するには、まず「個人運用」セクションの初期セットアップが必要です。

### 利用開始までの流れ

1. **初期セットアップ**（必須）: 「個人運用」セクションの手順を実行
2. **リモートモード**: GitHub Pagesで閲覧・検索
3. **ローカルモード**: データの編集・追加・削除

### リモートモード（データ閲覧用）

初期セットアップ完了後、GitHub Pagesで公開されるアプリで**データの閲覧のみ可能**です。

**アクセス方法:**

- セットアップで作成したGitHub PagesのURL（`https://あなたのユーザー名.github.io/ePartsDB/`）にアクセス

**特徴:**

- 読み取り専用
- パーツ検索・詳細表示のみ
- 最新のデータベース内容を反映
- スマートフォンからの外出先での在庫確認に最適

### ローカルモード（データ管理用）

初期セットアップ完了後、ローカルサーバーで動作するモードで**データの編集が可能**です。

**起動方法:**

```bash
cd ePartsDB
npm run dev
```

**アクセス:**

- ブラウザで [http://localhost:5173/ePartsDB/](http://localhost:5173/ePartsDB/) を開く

**特徴:**

- 編集・追加・削除が可能
- リアルタイムでデータ変更
- データベースファイルのダウンロード機能
- 在庫管理・パーツ追加などの日常的なメンテナンス作業に使用

### 基本操作

#### パーツ検索（リモート・ローカル共通）

1. **カテゴリ検索**: カテゴリボタンをクリック
2. **キーワード検索**: 検索ボックスにキーワードを入力
3. **詳細表示**: パーツ行の情報アイコンをクリック（ESCキーでも閉じられる）

#### データ管理（ローカルモードのみ）

- **在庫編集**: 在庫数の数値を直接編集
- **パーツ編集**: パーツ行の編集ボタンをクリック→情報を編集→保存
- **パーツ追加**: 「パーツの追加」ボタン→必要な情報を入力→保存
- **パーツ削除**: パーツ行の削除ボタン→確認ダイアログで実行
- **カテゴリ管理**: 「カテゴリ編集」ボタン→名前編集・順序変更・追加・削除→保存（削除すると所属パーツと在庫情報も消えるため、件数を示して確認する）

## 個人運用

### 初期セットアップ

1. **リポジトリをフォーク**

   ```bash
   # GitHubでフォーク後
   git clone <your-forked-repository-url>
   cd ePartsDB
   npm install
   ```

2. **個人運用ブランチを作成**

   ```bash
   # gh-pagesブランチを作成（個人運用用）
   git checkout -b gh-pages

   # 任意: 個人のデータベースに差し替え
   cp /path/to/your/eparts.db public/database/eparts.db

   git add .
   git commit -m "個人運用環境の初期セットアップ"
   git push -u origin gh-pages
   ```

3. **GitHub Pagesの設定**
   - リポジトリの「Settings」→「Pages」
   - **Source**: 「GitHub Actions」を選択

### 日常的なデータ更新

```bash
git checkout gh-pages
npm run dev        # ローカルでデータを編集し、「同期」でDBをダウンロード
npm run import:db  # ダウンロードしたDBを検査して取り込む
git add public/database/eparts.db
git commit -m "在庫データ更新"
git push origin gh-pages  # 自動デプロイ
```

> **重要**: 在庫の編集は必ず`gh-pages`ブランチで行ってください。他のブランチのDBは古いため、それを元に編集したDBを取り込むと在庫データが失われます。

`npm run import:db`は、`~/Downloads`にある最新の`eparts*.db`について件数の増減を表示し、確認後に取り込みます。壊れたDBや、古いDBを元に編集したと判定できるDBは拒否します。取り込み前のDBは`.db-backup/`に残ります。ファイルを指定する場合は`npm run import:db -- <ファイル>`とします。

### 最新機能の取り込み

```bash
git checkout gh-pages
npm run merge:release  # mainの最新機能を取り込み（DBはgh-pages側を維持）
git push origin gh-pages  # 自動デプロイ
```

> **重要**: `git merge main`を直接実行しないでください。`main`側だけがDBを変更していると、警告なしで在庫データが上書きされます（`.gitattributes`の`merge=ours`では防げません）。誤って上書きした場合は、CIがデプロイ前に検出して停止します。

### データ更新フロー

1. ローカルモードでデータを編集
2. 「同期（ダウンロード）」ボタンで更新されたeparts.dbをダウンロード
3. `npm run import:db`で`public/database/eparts.db`に取り込み
4. Gitでコミット・プッシュ
5. 次回のGitHub Pagesデプロイ時にリモートモードへ反映

## 開発・リリース方法

### ブランチ構成（トリプルブランチ運用）

- **`develop`ブランチ**: 機能開発・バグ修正用
- **`main`ブランチ**: リリース版・安定版管理
- **`gh-pages`ブランチ**: 個人運用・実デプロイ用

詳細は [BRANCH_STRATEGY.md](BRANCH_STRATEGY.md) を参照。

### 開発環境セットアップ

```bash
# リポジトリのクローン
git clone <repository-url>
cd ePartsDB
npm install

# developブランチに切り替えて開発開始
git checkout develop
git pull origin develop

# gh-pagesの最新DBを取り込む（developで作業する場合）
npm run sync:db

npm run dev  # 開発サーバー起動
```

### 開発フロー

```bash
# 1. 機能開発
git checkout develop
git pull origin develop
npm run sync:db  # 必要に応じてgh-pagesのDBを同期
# ... 開発作業 ...
npm run lint
npm test
npm run build
git add .
git commit -m "機能追加: XXX"
git push origin develop

# 2. リリース（メンテナー向け）
git checkout main
git pull origin main
git merge develop
git push origin main
```

### 開発者向けコマンド

| コマンド | 説明 |
|---------|------|
| `npm run dev` | 開発サーバー起動 |
| `npm run build` | 本番ビルド |
| `npm run preview` | ビルド結果のプレビュー |
| `npm test` | VitestでDB互換性・DB保護のテストを実行 |
| `npm run test:watch` | テストをウォッチモードで実行 |
| `npm run lint` | ESLintを実行 |
| `npm run sync:db` | `gh-pages`ブランチから`eparts.db`を同期（`gh-pages`以外で使用） |
| `npm run import:db` | ダウンロードしたDBを検査して取り込む（`gh-pages`専用） |
| `npm run merge:release` | DBを維持したまま`main`を取り込む（`gh-pages`専用） |

### mainブランチでのリリース手順

メンテナー向けの詳細なリリース手順：

```bash
# 1. developブランチの準備確認
git checkout develop
git pull origin develop
npm run lint
npm test
npm run build
npm run preview  # 動作確認

# 2. mainブランチへマージ
git checkout main
git pull origin main
git merge develop

# 3. バージョン更新
npm version patch  # パッチ版上げ（バグ修正）
# または
npm version minor  # マイナー版上げ（新機能）
# または
npm version major  # メジャー版上げ（破壊的変更）

# 4. CHANGELOG.mdの更新
# 新しいバージョンの変更内容を記録

# 5. リリースコミット・タグ作成・プッシュ
git add .
git commit -m "リリース準備: v$(node -p "require('./package.json').version")"
git push origin main
git push --tags  # タグもプッシュ

# 6. GitHubでリリース作成
# GitHub上でReleases → "Create a new release"
# - タグ: 最新のvタグを選択
# - リリースタイトル: "v1.3.0"
# - 説明: CHANGELOG.mdの該当バージョンの内容をコピー
```

### リリース後の確認事項

- [ ] GitHub Actionsが正常に完了している
- [ ] リリースページが正しく作成されている
- [ ] タグが正しく作成されている
- [ ] CHANGELOGが最新版を反映している

### CI（GitHub Actions）

`main` / `develop` / `gh-pages` のプッシュ時に以下を実行する（デプロイは`gh-pages`のみ）:

1. `npm ci`
2. `npm run lint`
3. DBがマージで書き換わっていないかの検査（`gh-pages`のみ）
4. `git fetch origin gh-pages`（DB互換性テスト用）
5. `npm test`
6. `npm run build`

実行環境は Node.js 24。ローカルでも同じ版を使う。

## データベース

- **ファイル**: `public/database/eparts.db`（1箇所で管理）
- **スキーマ**: categories, parts, inventory
- **詳細**: `URS/schema.sql` を参照
- **sql.js**: npmパッケージ（`~1.17.0`、SQLite 3.54.1）からWASMをバンドル。CDNは使用しない
- **テスト**: `tests/database/` で読み込み・スキーマ・ラウンドトリップ・取り消し・本番DBとの互換性を、`tests/scripts/` でDB保護スクリプトを検証

### developブランチでのDB運用

`gh-pages`ブランチの`eparts.db`が本番最新データとなる。developで最新データが必要な場合は以下で同期する:

```bash
npm run sync:db
```

同期したDBは手元での確認用とし、コミットしない（`git restore public/database/eparts.db`で戻せる）。

## 開発状況

### 実装済み機能

- パーツ検索（カテゴリ・キーワード）
- パーツ詳細表示
- 在庫数編集
- パーツ情報編集
- パーツ新規追加
- パーツ削除
- カテゴリ編集（名前・表示順序変更）
- カテゴリ新規追加
- カテゴリ削除
- データベース同期（ダウンロード）
- 環境自動判別
- レスポンシブUI
- ブラウザ別ダウンロード対応
- DB互換性の自動テスト（Vitest）

### 品質指標

- TypeScript型安全性
- ESLintによる静的解析
- DB互換性・DB保護テスト（20件）
- エラーハンドリング
- ユーザビリティ
- パフォーマンス最適化

## トラブルシューティング

- **データベース読み込めない**: `public/database/eparts.db`の存在確認。読み込みに失敗すると警告を表示し、サンプルデータを読み取り専用で表示する。詳細はブラウザコンソールに出る。開発時は`devLog`で詳細ログを確認
- **developのDBが古い**: `npm run sync:db`でgh-pagesから同期後、`npm test`で確認
- **GitHub Actionsがテスト中に停止・時間切れになる**: Node.jsが終了処理中にまれに停止する既知の不具合（[nodejs/node#54918](https://github.com/nodejs/node/issues/54918)）の可能性がある。Actionsの「Re-run jobs」で再実行する
- **GitHub Actions失敗**: Actionsタブでエラーログ確認。ローカルで`npm run lint && npm test && npm run build`を実行

## ライセンス

このプロジェクトは MIT License の下でライセンスされています。

詳細については [LICENSE](LICENSE) ファイルを参照してください。
