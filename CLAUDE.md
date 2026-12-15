# my_room

自己紹介ページ（Notion）への入口になる静的サイト。GitHub Pages で公開している。

## 書くときの決まり

* `filmarks.js`・`github.js`・`posts.js`・`diary.js`・`sleep.js`・`lives.js`・`checkins.js` は `scripts/fetch/` と `scripts/checkins/fetch.ts` が作り、`update-data.yml` が毎日作り直す。手で書き換えず、直すなら取得スクリプトを直す
* `recap/<年>/*.js`（年間まとめ `recap.html` の中身）は `scripts/recap/` が作り、`recap.yml` を年に 1 回手で動かして作り直す。手で書き換えない
* 公開リポジトリなので、睡眠とチェックインは出す項目を絞っている（`scripts/check-data.ts` が止める）。出す項目を増やすときは先に聞く。Secret の `CHECKINS_EXCLUDE_PLACES`（除外する市区町村）の中身は、コード・テスト・コミット・PR・ログのどこにも書かない
* `likes.js`（シール帳の中身）は手で書く。書き方はファイルの頭にある。`likes-layout.js`（シールの置き場所）は、ページを `?item=mug&edit` で開いてドラッグで並べ、「配置をコピー」で書き出したもので置き換える
* `likes/` の写真は `scripts/make-sticker.py` で背景を抜く（位置情報などのメタデータも消える）。元の写真はコミットしない。人が写り込んでいないかは、できた画像を目で確かめる。キャラクター・実在の人物・商品の写真は、権利者のガイドラインを確かめてから使い、要る権利表記は `credit` に書く
* Notion のページへのリンクを足したら、ログインしていない状態で開けるかを確かめる（`node scripts/check-links.ts`）。Notion は公開していないページでも HTTP 200 を返すので、ステータスでは分からない
* workflow を変えたら `gh actions-lock` をやり直してコミットする（lockfile とずれた workflow は起動しない）
* `auto-fix-update-data.yml` は、Claude がログや外部サイトを読むのでプロンプトインジェクションを前提に組んである。Claude が動く job に書き込み権限や Secret を渡さない、繋がる先を広げない

## 確認

`npm run check`・`npm run lint`・`npm run typecheck`・`npm run knip`・`npm test`・`npm run e2e`（初回は `npm ci` と `npx playwright-core install chromium`）。どれも CI で動き、main では通らなければ公開しない。

気をつけることが増えたり、同じことを直されたりしたら、文章で足す前に、まず `check`・`lint`・`test` で止められないか考える。この CLAUDE.md やスキルに書くのは、機械では判断できないことだけにする。チェックのエラー文には、何をどう直せばよいかを書く。

E2E を書く、直す、足すか判断するときは、`e2e` スキル（[.claude/skills/e2e/SKILL.md](.claude/skills/e2e/SKILL.md)）に従う。

Claude Desktop で画面を確認したい・触りたいと言われたら、まず `node scripts/build-site.ts` で作った公開物を 1 枚の HTML にして（スクリプトと `likes/` の画像を埋め込む）ファイルで渡す。スクショや artifact の公開より先にこれを選ぶ。
