# my_room

自己紹介ページ（Notion）への入口になる静的サイト。GitHub Pages で公開している。

* `index.html`：画面の骨組みと見た目。`app.js`：画面の操作（パネルの中身など）。`scene.js`：部屋を文字の点描で描く。`data.js`：小物と Notion ページの対応表
* `fonts/`：JetBrains Mono（ラテン文字の可変フォント）と、そのライセンス（`OFL.txt`）。Google Fonts は使わず自前で配信する
* `filmarks.js` は `scripts/fetch-filmarks.mjs` が作る（`.github/workflows/update-data.yml` が毎日更新する）。手で書き換えない
* `github.js` は `scripts/fetch-github.mjs` が作る（`.github/workflows/update-data.yml` が毎日更新する）。手で書き換えない
* `diary.js` は `scripts/fetch-diary.mjs` が公開 Notion サイトの Paper Diary から作る（`.github/workflows/update-data.yml` が毎日更新する）。手で書き換えない
* `sleep.js` は `scripts/fetch-sleep.mjs` が Google Health API（旧 Fitbit）から作る（`.github/workflows/update-data.yml` が毎日更新する。Secret の `GOOGLE_CLIENT_ID`・`GOOGLE_CLIENT_SECRET`・`GOOGLE_HEALTH_REFRESH_TOKEN` を使う）。手で書き換えない。公開リポジトリなので、出すのは 1 晩につき入眠・起床・睡眠時間（5 分単位）だけにし、取った中身をログに出さない（`npm run lint` が止める）
* `lives.js` は `scripts/fetch-lives.mjs` が公開 Notion サイトの Lives（ライブ履歴）から作る（`.github/workflows/update-data.yml` が毎日更新する）。手で書き換えない
* `checkins.js` は `scripts/fetch-checkins.mjs` が Foursquare の API（Swarm のチェックイン）から作る（`.github/workflows/update-data.yml` が毎日更新する。Secret の `FOURSQUARE_TOKEN`（期限のないアクセストークン）を使う）。手で書き換えない。窓のパネルに出す。公開リポジトリなので、出すのは直近 1 週間の写真付きチェックインの 日付・場所の名前・カテゴリ・市区町村・写真 だけにし（時刻・緯度経度・住所・一言・一緒にいた人は出さない）、取った中身をログに出さない（`npm run lint` が止める）。Secret の `CHECKINS_EXCLUDE_PLACES` に並べた市区町村（自宅の近くなど）でのチェックインは出さない（書き方は `scripts/checkins-exclude.mjs` の頭）。この Secret の中身は、コード・テスト・コミット・PR・ログのどこにも書かない
* `posts.js` は `scripts/fetch-posts.mjs` が公開 Notion サイトから作る（`.github/workflows/update-data.yml` が毎日更新する）。手で書き換えない
* `likes.js`：マグカップのパネル（Likes / Dislikes のシール帳）の中身。Notion から取らず、手で書く。シールの `note`（詳細のメモの本文）・`credit` と Dislikes の `note` は、`md.js` が読む Markdown に似た書き方（段落・リスト・引用・リンク・太字・`likes/` の画像。書き方は `likes.js` の頭）で書く。`likes-layout.js`：シールの置き場所。ページを `?item=mug&edit` で開いてドラッグで並べ、「配置をコピー」で書き出したもので置き換える
* `likes/`：シールの画像。写真は `scripts/make-sticker.py` で背景を抜く（向きを直し、位置情報などのメタデータを消す）。元の写真はコミットしない。人が写り込んでいないかは、できた画像を目で確かめる。絵は Fluent Emoji（MIT。`likes/fluent-emoji-LICENSE.txt`）。キャラクター・実在の人物・商品の写真は、権利者のガイドラインを確かめてから使い、要る権利表記は `credit` に書く

## 確認

| コマンド | 中身 |
| --- | --- |
| `npm run check` | `data.js`・`filmarks.js`・`github.js`・`posts.js`・`diary.js`・`sleep.js`・`lives.js`・`checkins.js`・`likes.js`・`likes-layout.js` の形と、`likes/` に使っていない画像がないかを確かめる（`scripts/check-data.js`）。ブラウザも外部への通信も使わない |
| `npm run lint` | 取ってきた中身をログやエラー文に出していないかを確かめる（ESLint。ルールは `eslint-rules/`、対象は `eslint.config.mjs`） |
| `npm run typecheck` | JavaScript のまま型を確かめる（`tsc`。`tsconfig.json`。ページが `window` に置くものは `types/globals.d.ts`） |
| `npm test` | この CLAUDE.md の「A を変えたら B も揃える」約束のうち、機械で確かめられるものを確かめる（`tests/`）。ESLint のルールのテストもここに置く |
| `npm run e2e` | `index.html` を Chromium で開き、画面の主な流れを確かめる（`e2e/smoke.e2e.js`）。`md.js` の書き方の読み方もここで Node だけで確かめる（`e2e/md.e2e.js`） |
| `node scripts/check-links.mjs` | ページに載せている公開 Notion サイトへのリンクが、ログインなしで開けるかを確かめる。Notion の API に問い合わせる |

気をつけることが増えたり、同じことを直されたりしたら、文章で足す前に、まず `check`・`lint`・`test` で止められないか考える。この CLAUDE.md やスキルに書くのは、機械では判断できないことだけにする。チェックのエラー文には、何をどう直せばよいかを書く。

Claude Desktop で画面を確認したい・触りたいと言われたら、まずページを 1 枚の HTML にして（スクリプトと `likes/` の画像を埋め込む）ファイルで渡す。スクショや artifact の公開より先にこれを選ぶ。

`check`・`lint`・`typecheck`・`test`・`e2e` は CI（`.github/workflows/test.yml`）で動く。PR で動き、main では `deploy.yml` が公開の前に呼ぶ（通らなければ公開しない）。初回は `npm ci` と `npx playwright-core install chromium` が必要。

`data.js` に新しいキーを足したら、`scripts/check-data.js` も合わせて直す（知らないキーはエラーにしている）。

## 公開

main に push すると `.github/workflows/deploy.yml` が、テストを通したうえで `scripts/build-site.js` の `FILES` にあるファイルだけを GitHub Pages に置く。ページが読むファイルを増やしたら `FILES` に足す（E2E も同じ公開物を配信するので、足し忘れると E2E が失敗する）。

部屋の絵は表示を速くするため、`build-site.js` が `scene.js` の採用中の版（`Scene.DEFAULT_STYLE`）で描いておく。画面幅ごとの絵は公開する `index.html` の `<!-- room-art -->` に `<template>` で入れ、一覧の寄りの AA は `art/<文字数>/<小物の id>.html` に書く。`?style=` で別の版を選んだときや、リポジトリの `index.html` をそのまま開いたときは、ページがその場で描く。絵も描いたものも生成物なのでコミットしない。

リンクの確認は `.github/workflows/check-links.yml` が、毎日のデータ更新のあとと、リンクを書くファイルを変えた PR で動かす。外部と通信するので公開の前のテストには入れない。main で開けないリンクが見つかるとラベル `broken-link` の Issue を作り、全部開けるようになると閉じる。Notion のページへのリンクを足したら、ログインしていない状態で開けるかも確かめる（Notion サイトは公開していないページでも HTTP 200 を返すので、ステータスでは分からない）。

## E2E

E2E を書く、直す、足すか判断するときは、`e2e` スキル（[.claude/skills/e2e/SKILL.md](.claude/skills/e2e/SKILL.md)）に従う。

## データ更新が失敗したとき

`update-data.yml` が失敗すると `.github/workflows/auto-fix-update-data.yml` が動き、Claude（`anthropics/claude-code-action`）が原因を調べる。取得スクリプトを直せて取得が通れば修正 PR、そうでなければ報告 Issue を作る（どちらもラベル `update-data-failure`）。同じ取得先の PR・Issue が開いている間は Claude を動かさず、「続いている」とコメントするだけにする（閉じると次の失敗でまた調べる）。Secret の `CLAUDE_CODE_OAUTH_TOKEN`（または `ANTHROPIC_API_KEY`）が要る。Variable の `CLAUDE_TOKEN_EXPIRES`（token の期限 YYYY-MM-DD）を入れておくと、Claude が動かなかったときの Issue に期限が載る。token を作り直したら両方を更新する。

Claude はログや外部サイトの中身を読むので、プロンプトインジェクションを前提に組んである。

* Claude が動く job（diagnose）は書き込める権限も Secret も持たない。Claude が動かすコマンドはサンドボックスに入れ、繋がる先を取得先のホスト（`scripts/auto-fix/peek.mjs` の `HOSTS` と、workflow の `sandbox.network.allowedDomains`）だけにしている。取得先を増やしたら両方に足す（ずれていると `npm test` が落ちる）
* Claude の出力は差分と報告文だけ。差分は `scripts/auto-fix/apply-patch.sh` が `scripts/fetch-*.mjs` だけを変えているか確かめてから当て、別の job（verify・publish）が取得を試して PR を作る
* verify の取得コマンドは `update-data.yml` の matrix と引数を揃える（ずれていると `npm test` が落ちる）

## GitHub Actions

action はタグで書き、`gh actions-lock` で `.github/workflows/actions.lock` に固定する。workflow を変えたら `gh actions-lock` をやり直してコミットする（lockfile とずれた workflow は起動しない）。
