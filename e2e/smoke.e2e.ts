// index.html を Chromium で開き、部屋が描けて小物を押すとパネルが開くかを確かめる。
// 外部への通信（ブクログ、Spotify、Filmarks の画像など）はすべて差し替え、
// CI の結果が外部サイトの状態に左右されないようにする。
//   npm run e2e
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { chromium, type Browser, type Page, type Route, type ConsoleMessage } from "playwright-core";
import { buildSite } from "../scripts/build-site.ts";
import * as MD from "../md.ts";

const outDir = path.join(import.meta.dirname, ".output");
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain"
};

// 1x1 の透明な PNG（画像の差し替えに使う）
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const FAKE_BOOKS = [
  { url: "https://booklog.jp/item/1/1", image: "https://example.test/book1.jpg", title: "本 1" },
  { url: "https://booklog.jp/item/1/2", image: "https://example.test/book2.jpg", title: "本 2" }
];

// 窓のパネルに出すチェックイン。checkins.js は週によって空のこともあるので、テストでは偽物を入れて開く
const FAKE_CHECKINS = {
  days: 7, count: 5,
  checkins: [
    { date: "2026-12-07", venue: "店 1", category: "Café", place: "東京都 港区",
      photos: [1, 2, 3].map((n) => ({ url: `https://fastly.4sqi.net/img/general/width640/a${n}.jpg`, ratio: 0.75 })) },
    { date: "2026-12-05", venue: "店 2", category: "Park", place: "Helsinki, Finland",
      photos: [{ url: "https://fastly.4sqi.net/img/general/width640/b.jpg", ratio: 1.333 }] }
  ]
};
const setCheckins = (page: Page) => page.evaluate((ci: Json) => { window.CHECKINS = ci; }, FAKE_CHECKINS);

let server: http.Server, base: string, browser: Browser;

before(async () => {
  // デプロイと同じ公開物（scripts/build-site.ts）を作って配信する。公開対象に足し忘れたファイルは 404 になって失敗する
  const root = await buildSite(fs.mkdtempSync(path.join(os.tmpdir(), "my_room-site-")));
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url!, "http://x").pathname);
    const file = path.join(root, p === "/" ? "index.html" : p);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end(); return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file) as keyof typeof TYPES] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${(server.address() as import("node:net").AddressInfo).port}/`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

// 外部への通信を差し替える。offline: true なら全部失敗させる（外部が落ちていても壊れないか）
async function routeExternal(page: Page, { offline = false } = {}) {
  await page.route((url: URL) => url.hostname !== "127.0.0.1", (route: Route) => {
    const req = route.request(), url = new URL(req.url());
    if (offline) return route.abort();
    if (url.hostname === "api.booklog.jp") {
      const cb = url.searchParams.get("callback");
      return route.fulfill({ contentType: "text/javascript", body: `${cb}(${JSON.stringify({ books: FAKE_BOOKS })});` });
    }
    // GoatCounter（計測）は数えた中身を window.__counted に残すだけの偽物にする
    if (url.hostname === "gc.zgo.at") {
      return route.fulfill({ contentType: "text/javascript", body: "window.goatcounter = { count: (v) => (window.__counted = window.__counted || []).push(v) };" });
    }
    if (req.resourceType() === "image") return route.fulfill({ contentType: "image/png", body: PNG });
    return route.abort();
  });
}

// ページを開いて部屋を描き終わるまで待つ。失敗したらスクリーンショットを残す
type PageOpts = { offline?: boolean, viewport?: { width: number, height: number }, path?: string, ready?: string, init?: (page: Page) => Promise<void> };
async function withPage(name: string, opts: PageOpts, fn: (page: Page) => Promise<void>) {
  const page = await browser.newPage(opts.viewport ? { viewport: opts.viewport } : {});
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    // offline のときは画像やスクリプトの読み込み失敗が出るのが正しい
    if (m.type() === "error" && !(opts.offline && /Failed to load resource|ERR_FAILED/.test(m.text()))) errors.push(m.text());
  });
  await routeExternal(page, opts);
  await opts.init?.(page);
  try {
    await page.goto(base + (opts.path ?? ""));
    await page.waitForSelector(opts.ready ?? "#room[data-ready='1']", { timeout: 90000 });
    await fn(page);
    assert.deepEqual(errors, [], "ページでエラーが出た");
  } catch (e) {
    fs.mkdirSync(outDir, { recursive: true });
    await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: true }).catch(() => {});
    throw e;
  } finally {
    await page.close();
  }
}

const roomData = (page: Page) => page.evaluate(() => window.ROOM_DATA);

async function openPanel(page: Page, id: string) {
  // 小物の文字は隣の文字と少し重なることがある（狭い幅や環境のフォントによる）ので、真ん中がほかの文字に隠れていないものを押す
  const i = await page.evaluate((id: string) => [...document.querySelectorAll(`#room span[data-id="${id}"]`)].findIndex((el) => {
    const r = el.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el;
  }), id);
  await page.locator(`#room span[data-id="${id}"]`).nth(Math.max(i, 0)).click();
  await page.waitForSelector("#panel[open]");
  return page.locator("#panel");
}

test("部屋が描け、すべての小物とカードがある", () => withPage("room", {}, async (page) => {
  const data = await roomData(page);
  const ids = Object.keys(data.items);
  const drawn = await page.$$eval("#room span[data-id]", (els) => [...new Set(els.map((e) => e.dataset.id))]);
  // 見えている小物を押せるように、data.js の全項目が絵の中にあること
  assert.deepEqual(drawn.sort(), [...ids].sort(), "絵の中に出ていない小物がある");

  // パネルにリンクのほかの中身が出る小物（と links のない小物）はパネルを開くボタン、ほかは最初のリンク
  const PANEL_KEYS = ["image", "booklog", "filmarks", "github", "posts", "sleep", "diary", "lives", "likes"];
  const cards = await page.$$eval("#things .card", (els) => els.map((el) => (el.tagName === "A" ? (el as HTMLAnchorElement).href : null)));
  assert.deepEqual(cards, ids.map((id) => {
    const it = data.items[id];
    return PANEL_KEYS.some((k) => it[k]) ? null : it.links?.[0].url ?? null;
  }), "カードのリンクが data.js と違う");

  // 読み上げでは、点描は 1 枚の絵で、中の 1 万字を超える文字は読ませない。ページの見出しと main がある
  const tree = await page.locator("body").ariaSnapshot();
  assert.ok(tree.length < 5000, `点描の文字が読み上げに出ている（${tree.length} 字）`);
  assert.equal(await page.getByRole("img", { name: /点描/ }).count(), 1, "点描が絵として読み上げられない");
  assert.equal(await page.locator("main").getByRole("heading", { level: 1 }).count(), 1, "main の中に h1 がない");

  // OGP の画像はページが読まないので、公開物（FILES）に入っているかをここで見る
  const og = await page.$eval('meta[property="og:image"]', (m) => (m as HTMLMetaElement).content);
  const url = await page.$eval('meta[property="og:url"]', (m) => (m as HTMLMetaElement).content);
  assert.ok(og.startsWith(url), "og:image が og:url の下にない");
  const res = await page.request.get(base + og.slice(url.length));
  assert.equal(res.status(), 200, `OGP の画像 ${og} が公開物にない`);
}));

test("本を押すとパネルが開き、ブクログの表紙が出て、閉じられる", () => withPage("books", {}, async (page) => {
  const data = await roomData(page);
  const panel = await openPanel(page, "books");
  assert.equal(await panel.locator("#panel-title").textContent(), data.items.books.title);
  assert.deepEqual(
    await panel.locator("#panel-links a").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href)),
    data.items.books.links.map((l: Json) => l.url)
  );
  await page.waitForFunction((n) => document.querySelectorAll("#panel-extra .covers a.image-link").length === n, FAKE_BOOKS.length);

  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
}));

test("ポスターを押すと Filmarks のポスターが出る", () => withPage("poster", {}, async (page) => {
  const works = await page.evaluate(() => window.FILMARKS.works.length);
  const panel = await openPanel(page, "poster");
  assert.equal(await panel.locator(".covers a.image-link").count(), works);
}));

test("紙の束を押すと Notion の新しい投稿が出る", () => withPage("papers", {}, async (page) => {
  const posts = await page.evaluate(() => window.POSTS.posts);
  const panel = await openPanel(page, "papers");
  assert.deepEqual(
    await panel.locator("ul.posts a").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href)),
    posts.map((p: Json) => p.url)
  );
}));

test("日記帳を押すと一番新しい見開きが出て、前後にめくれる", () => withPage("diary", {}, async (page) => {
  const pages = await page.evaluate(() => window.DIARY.pages);
  const last = Math.ceil(pages.length / 2) - 1;
  await page.evaluate(() => { window.DIARY.pages[0].ratio = 0.9; window.DIARY.pages[1].ratio = 1.1; });
  const panel = await openPanel(page, "diary");
  // n 番目の見開きは古い順の 2n・2n+1 枚目（奇数枚なら最後の見開きの右は空き）
  const shows = async (n: number) => assert.deepEqual(
    await panel.locator(".spread a.leaf").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href)),
    pages.slice(n * 2, n * 2 + 2).map((p: Json) => p.url)
  );
  await shows(last);
  assert.ok(await panel.locator('button[aria-label="次の見開き"]').isDisabled());

  await panel.locator('button[aria-label="前の見開き"]').click();
  await shows(last - 1);
  await page.keyboard.press("ArrowRight");
  await shows(last);
  for (let n = last; n > 0; n--) await page.keyboard.press("ArrowLeft");
  await shows(0);
  assert.ok(await panel.locator('button[aria-label="前の見開き"]').isDisabled());
  // 写真の縦横比が違っても、めくって見開きの高さが変わらない（最初の 2 枚を縦横比の違うものにしてある）
  const box = () => panel.locator(".spread").evaluate((el) => el.getBoundingClientRect().height);
  const first = await box();
  const heights = await panel.locator(".spread img").evaluateAll((ims) => ims.map((im) => im.getBoundingClientRect().height));
  assert.ok(Math.abs(heights[0] - heights[1]) < 1, `左右の高さが違う: ${heights}`);
  for (let n = 0; n < last; n++) await page.keyboard.press("ArrowRight");
  assert.ok(Math.abs(await box() - first) < 1, "めくると見開きの高さが変わる");
  for (let n = last; n > 0; n--) await page.keyboard.press("ArrowLeft");
  // 写真が読めたあとも（失敗して空の紙にならずに）残っていること
  await page.waitForFunction(() => [...document.querySelectorAll("#panel .spread img")].every((im) => (im as HTMLImageElement).complete));
  assert.equal(await panel.locator(".spread img").count(), 2);
}));

test("マグカップを押すとシール帳が出て、シールを押すと詳細のメモが出て、Dislikes は右上のボタンでだけ見られる", () => withPage("mug", {}, async (page) => {
  const lk = await page.evaluate(() => window.LIKES);
  const panel = await openPanel(page, "mug");
  const book = panel.locator(".book");
  // 自前で配信する画像が読めている（公開物に likes/ が入っている）
  await page.waitForFunction(() => [...document.querySelectorAll("#panel .book .st img")].every((im) => (im as HTMLImageElement).complete));
  assert.ok(await book.locator(".st img").evaluateAll((ims) => ims.length > 0 && ims.every((im) => (im as HTMLImageElement).naturalWidth > 1)), "シールの画像が読めていない");

  // めくっていくと、すべてのシールが 1 回ずつ出る。最後までめくっても Dislikes は出ない
  const seen: string[] = [];
  for (;;) {
    seen.push(...await book.locator(".st").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.name ?? "")));
    const next = book.locator('button[aria-label="次のページ"]');
    if (await next.isDisabled()) break;
    await next.click();
  }
  assert.deepEqual(seen.sort(), lk.stickers.map((s: Json) => s.name).sort(), "出ていないか、2 回出ているシールがある");
  assert.equal(await book.locator(".peeled > li").count(), 0, "ページ送りで Dislikes が出た");
  await page.keyboard.press("ArrowRight");
  assert.equal(await book.locator(".peeled > li").count(), 0, "→ で Dislikes が出た");

  // 右上のボタンで Dislikes に切り替わり、もう一度押すと Likes に戻る
  await book.locator(".to-dis").click();
  assert.equal(await book.locator(".peeled > li").count(), lk.dislikes.length);
  assert.equal(await book.locator(".st").count(), 0);
  await book.locator(".to-dis").click();
  assert.equal(await book.locator(".peeled > li").count(), 0);

  // シールを押すと詳細のメモが出る。← → で隣のシールへ、Esc はメモだけ閉じる（パネルは開いたまま）
  const st = book.locator(".st").first();
  const name = await st.getAttribute("data-name");
  await st.click();
  await page.waitForSelector("#panel .book .note:not([hidden])");
  assert.equal(await book.locator(".note h3").textContent(), name);
  await page.keyboard.press("ArrowRight");
  assert.notEqual(await book.locator(".note h3").textContent(), name);
  // メモの prev / next を押しても送れる（押したあともメモは開いたまま）
  await book.locator('.note button[data-d="-1"]').click();
  assert.ok(await book.locator(".note").isVisible(), "prev を押したらメモが閉じた");
  assert.equal(await book.locator(".note h3").textContent(), name);
  await book.locator('.note button[data-d="1"]').click();
  assert.ok(await book.locator(".note").isVisible(), "next を押したらメモが閉じた");
  assert.notEqual(await book.locator(".note h3").textContent(), name);
  await page.keyboard.press("Escape");
  assert.ok(await book.locator(".note").isHidden());
  assert.ok(await page.locator("#panel").evaluate((d) => (d as HTMLDialogElement).open), "Esc でパネルまで閉じた");

  // 本文（note）の書き方: リストとリンクを書いたシールまで → で送り、リストとリンクが出ている
  const goTo = async (target: string) => {
    for (let n = 0; n < lk.stickers.length && await book.locator(".note h3").textContent() !== target; n++) await page.keyboard.press("ArrowRight");
    assert.equal(await book.locator(".note h3").textContent(), target, "→ で送っても出てこない");
  };
  const rich = lk.stickers.find((s: Json) => s.note && /^ *- /m.test(s.note) && /\]\(https?:\/\//.test(s.note));
  assert.ok(rich, "リストとリンクを本文に書いたシールがない（テストの前提）");
  await st.click();
  await goTo(rich.name);
  const links = MD.refs(MD.parse(rich.note)).links;   // ページと同じ md.ts を Node で読む
  assert.deepEqual(await book.locator(".note .body a").evaluateAll((as) => as.map((a) => a.getAttribute("href"))), links);
  assert.ok(await book.locator(".note .body a").evaluateAll((as) => as.every((a) => (a as HTMLAnchorElement).target === "_blank" && (a as HTMLAnchorElement).rel === "noopener")), "本文のリンクが新しいタブで開かない");
  assert.ok(await book.locator(".note .body li").count() > 0, "本文のリストが出ていない");
  // 一番長い本文でも、メモはシール帳からはみ出さない（本文の中で縦に送る）
  const fits = () => page.evaluate(() => {
    const b = document.querySelector("#panel .book")!.getBoundingClientRect(), n = document.querySelector("#panel .book .note")!.getBoundingClientRect();
    return n.top >= b.top - 1 && n.bottom <= b.bottom + 1;
  });
  const longest = lk.stickers.filter((s: Json) => s.note).sort((a: Json, b: Json) => b.note.length - a.note.length)[0];
  await goTo(longest.name);
  assert.ok(await fits(), "詳細のメモがシール帳の上下にはみ出している");
  // 本文の画像は公開物から読め、読めて高さが変わったあともはみ出さない
  const pictured = lk.stickers.find((s: Json) => s.note && /^!\[/m.test(s.note));
  assert.ok(pictured, "本文に画像を置いたシールがない（テストの前提）");
  await goTo(pictured.name);
  await page.waitForFunction(() => [...document.querySelectorAll("#panel .book .note .body img")].every((im) => (im as HTMLImageElement).complete));
  assert.ok(await book.locator(".note .body img").evaluateAll((ims) => ims.length > 0 && ims.every((im) => (im as HTMLImageElement).naturalWidth > 1)), "本文の画像が読めていない");
  assert.ok(await fits(), "本文の画像が読めたあと、詳細のメモがシール帳の上下にはみ出している");
  await page.keyboard.press("Escape");

  // Dislikes の補足（note）は名前の下に出る
  await book.locator(".to-dis").click();
  assert.equal(await book.locator(".peeled > li .why").count(), lk.dislikes.filter((d: Json) => d.note).length);
  await book.locator(".to-dis").click();
}));

test("パソコンを押すと GitHub の草とリポジトリのカードが出る", () => withPage("computer", {}, async (page) => {
  const gh = await page.evaluate(() => window.GITHUB);
  const panel = await openPanel(page, "computer");
  assert.equal(await panel.locator(".grass i").count(), gh.levels.length);
  assert.equal(await panel.locator("a.grass-note").getAttribute("href"), gh.url);
  // 画像が読めたあとも（失敗して消えずに）全部残っていること
  await page.waitForFunction(() => [...document.querySelectorAll("#panel .repos img")].every((im) => (im as HTMLImageElement).complete));
  assert.deepEqual(
    await panel.locator(".repos a.image-link").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href)),
    gh.repos.map((r: Json) => r.url)
  );
}));

test("目覚まし時計を押すと睡眠のリボンが出て、触った晩の時刻が読める", () => withPage("clock", {}, async (page) => {
  // 記録のない晩をはさみ、リボンが切れて点線でつながることも見る
  const sl = await page.evaluate(() => {
    const n = window.SLEEP.nights, i = n.length - 10;
    n[i - 1] = n[i - 1] || [1500, 1920, 390]; n[i] = null; n[i + 1] = n[i + 1] || [1500, 1920, 390];
    return window.SLEEP;
  });
  const runs = sl.nights.reduce((r: number, v: Json, i: number) => r + (v && !sl.nights[i - 1] ? 1 : 0), 0);
  const panel = await openPanel(page, "clock");
  await panel.locator(".sleep svg .ribbon").first().waitFor();
  assert.equal(await panel.locator(".sleep svg .ribbon").count(), runs, "記録のない晩でリボンが切れていない");
  assert.equal(await panel.locator(".sleep svg .gap").count(), (runs - 1) * 2, "切れ目が点線でつながっていない");
  assert.match(await panel.locator(".stats").textContent() ?? "", /Bedtime\s*\d+:\d\d.*Wake-up\s*\d+:\d\d.*Time asleep\s*\d+h \d\dm/s);

  // 最初はいちばん新しい記録の晩。記録のない晩に触ると「no record」
  const last = sl.nights.length - 1 - [...sl.nights].reverse().findIndex(Boolean);
  const day = (i: number) => { const d = new Date(Date.parse(sl.start) + i * 864e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} `; };
  assert.ok((await panel.locator(".readout .now").textContent() ?? "").startsWith(day(last)));
  const box = await panel.locator(".sleep svg").boundingBox();
  assert.ok(box, "睡眠のグラフが見えていない");
  const vb = await panel.locator(".sleep svg").evaluate((el) => (el as unknown as SVGSVGElement).viewBox.baseVal.width);
  const L = 34, R = 6, gap = sl.nights.length - 10;
  await page.mouse.move(box.x + (L + (gap + 0.5) * (vb - L - R) / sl.nights.length) * box.width / vb, box.y + box.height / 2);
  assert.match(await panel.locator(".readout .now").textContent() ?? "", new RegExp(`^${day(gap)}.*no record`));

  // 一覧のカードを押してもパネルが開く
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  await page.locator("#things button.card", { hasText: (await roomData(page)).items.clock.title }).click();
  await page.waitForSelector("#panel[open] .sleep");
  assert.equal(await panel.locator("#panel-links a").count(), 0);
}));

test("ヘッドホンを押すと Spotify の画像と、行ったライブの半券が出て、開いたパネルが URL に載り、計測される", () => withPage("audio", {}, async (page) => {
  const data = await roomData(page);
  await page.waitForFunction(() => window.goatcounter);
  const counted = () => page.evaluate((): Json[] => window.__counted || []);
  const panel = await openPanel(page, "audio");
  assert.deepEqual(await counted(), [{ path: "/?item=audio", title: data.items.audio.title }], "開いたパネルが数えられていない");
  const link = panel.locator("a.image-link");
  assert.equal(await link.getAttribute("href"), data.items.audio.imageLink);
  await link.locator("img").waitFor();

  const lives = await page.evaluate(() => window.LIVES);
  assert.deepEqual(await panel.locator(".lives a.stub").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href)), lives.lives.map((l: Json) => l.url));
  assert.equal(await panel.locator(".lives a.stub .shot img").count(), lives.lives.filter((l: Json) => l.image).length);
  assert.equal(await panel.locator(".lives .years i").count(), lives.years.length);
  assert.equal(await panel.locator(".lives a.lives-more").getAttribute("href"), lives.url);

  // 開くと ?item= が付き、ブラウザの戻るで閉じ、進むでまた開く
  const item = () => new URL(page.url()).searchParams.get("item");
  assert.equal(item(), "audio");
  await page.goBack();
  await page.waitForSelector("#panel[open]", { state: "detached" });
  assert.equal(item(), null);
  await page.goForward();
  await page.waitForSelector("#panel[open] a.image-link");
  assert.equal((await counted()).length, 1, "戻る・進むで開き直したのも数えている");

  // 外へのリンクを押すと、行き先がイベントとして数えられる（別タブは開かせない）
  await page.evaluate(() => window.addEventListener("click", (e) => e.preventDefault(), { capture: true }));
  await link.click();
  const ev = (await counted())[1];
  assert.ok(ev && ev.event && ev.path === new URL(data.items.audio.imageLink).href && ev.title, `外へのリンクが数えられていない: ${JSON.stringify(ev)}`);
  // [x] で閉じても URL から消える
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  await page.waitForFunction(() => !location.search.includes("item="));

  // ?item= 付きの URL で来たら、そのパネルが開いた状態で始まり、閉じると URL から消える
  await page.goto(base + "?item=audio");
  await page.waitForSelector("#panel[open] a.image-link");
  assert.equal(await page.locator("#panel-title").textContent(), data.items.audio.title);
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  assert.equal(item(), null);
}));

test("窓を押すと写真付きのチェックインのカードが出て、写真を押すと次の写真になり、Swarm へのリンクがある", () => withPage("window", {}, async (page) => {
  const data = await roomData(page);
  await setCheckins(page);
  const panel = await openPanel(page, "window");
  const ci = FAKE_CHECKINS.checkins;
  assert.equal(await panel.locator(".checkins-head b").textContent(), String(FAKE_CHECKINS.count));
  assert.deepEqual(await panel.locator(".visit .venue").allTextContents(), ci.map((c) => c.venue));
  assert.equal(await panel.locator(".visit").first().locator(".what").textContent(), `${ci[0].category} · ${ci[0].place}`);
  // 写真が何枚もあるものだけ、押すと次の写真へ（最後の次は最初）
  const first = panel.locator(".visit .shot").first(), img = first.locator("img");
  await page.waitForFunction(() => (document.querySelector("#panel .visit img") as HTMLImageElement).complete);
  assert.equal(await img.getAttribute("src"), ci[0].photos[0].url);
  assert.equal(await first.locator(".count").textContent(), "1 / 3");
  for (const n of [1, 2, 0]) {
    await first.click();
    assert.equal(await img.getAttribute("src"), ci[0].photos[n].url);
  }
  assert.equal(await panel.locator(".visit").nth(1).locator(".count").count(), 0);
  assert.equal(await panel.locator("a.checkins-more").getAttribute("href"), data.items.window.swarm);
}));

test("外部が全部落ちていても、部屋が描けてパネルが開く", () => withPage("offline", { offline: true }, async (page) => {
  const panel = await openPanel(page, "books");
  // 表紙が取れなければ枠ごと消える
  await page.waitForFunction(() => !document.querySelector("#panel-extra .covers"));
  assert.ok(await panel.locator("#panel-links a").count() > 0);

  // リポジトリのカード画像が取れなくても、草（github.js から描く）は出る
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  const gh = await openPanel(page, "computer");
  await page.waitForFunction(() => !document.querySelector("#panel .repos a"));
  assert.ok(await gh.locator(".grass i").count() > 0);

  // 日記の写真が取れなくても、見開きの枠とリンクは残り、めくれる
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  const diary = await openPanel(page, "diary");
  await page.waitForFunction(() => !document.querySelector("#panel .spread img"));
  assert.ok(await diary.locator(".spread a.leaf .ph").count() > 0);
  await diary.locator('button[aria-label="前の見開き"]').click();
  assert.equal(await diary.locator(".spread a.leaf").count(), 2);

  // ライブの写真が取れなくても、半券（リンクと文字）は残る
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  const music = await openPanel(page, "audio");
  await page.waitForFunction(() => !document.querySelector("#panel .stub img"));
  const stubs = await page.evaluate(() => window.LIVES.lives.length);
  assert.equal(await music.locator(".lives a.stub .shot .note").count(), stubs);

  // チェックインの写真が取れなくても、カード（場所と日付）は残る
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  await setCheckins(page);
  const win = await openPanel(page, "window");
  await page.waitForFunction(() => document.querySelectorAll("#panel .visit .shot .none").length === 2);
  assert.equal(await win.locator(".visit .venue").count(), FAKE_CHECKINS.checkins.length);
}));

test("スマホの幅でも横にはみ出さない", () => withPage("mobile", { viewport: { width: 375, height: 812 } }, async (page) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 0, `横に ${overflow}px はみ出している`);
  // 広いパネル（音楽: Spotify とライブを並べる）も、狭い幅では縦に積んで収まる
  await openPanel(page, "audio");
  await page.waitForSelector("#panel .lives a.stub");
  const panelOverflow = await page.evaluate(() => { const p = document.getElementById("panel")!; return p.scrollWidth - p.clientWidth; });
  assert.ok(panelOverflow <= 0, `パネルが横に ${panelOverflow}px はみ出している`);
  // シール帳（広いパネル）も、狭い幅では 1 ページずつにして収まる
  await page.click("#panel-close");
  await page.waitForSelector("#panel[open]", { state: "detached" });
  await openPanel(page, "mug");
  assert.equal(await page.locator("#panel .book .pg").count(), 1);
  const bookOverflow = await page.evaluate(() => { const p = document.getElementById("panel")!; return p.scrollWidth - p.clientWidth; });
  assert.ok(bookOverflow <= 0, `シール帳が横に ${bookOverflow}px はみ出している`);
}));

// 年間まとめ（recap.html）。recap/<年>/*.js は年に 1 回 recap.yml が作るので、テストでは偽物を配る
const FAKE_RECAP: Record<string, Json> = {
  lives: { year: 2026, count: 2, total: 12, rank: 1, years: [[2025, 1], [2026, 2]], artists: 2, newArtists: 1, topArtist: { name: "バンド A", count: 2 },
    venues: 1, topVenue: { name: "会場 1", count: 2 },
    lives: [1, 2].map((n) => ({ title: `ライブ ${n}`, url: `https://example.test/${n}`, date: `2026-0${n}-01`, artists: ["バンド A"], venue: "会場 1" })) },
  sleep: { year: 2026, nights: 300, sleep: 395, bed: 1500, wake: 1910, latest: { date: "2026-03-01", bed: 1700 }, longest: { date: "2026-04-01", sleep: 600 },
    weekdays: [400, 390, 385, null, 390, 395, 420], months: Array(12).fill(395) },
  checkins: { year: 2026, count: 30, days: 20, places: 25, prefectures: [{ name: "東京都", count: 28 }, { name: "神奈川県", count: 2 }], countries: [],
    months: Array.from({ length: 12 }, (_, i) => i), categories: [{ name: "鉄道駅", count: 5 }], topVenue: { name: "駅 1", count: 5 }, topDays: [{ date: "2026-02-01", count: 9 }] },
  notes: { year: 2026, posts: [{ title: "投稿 1", url: "https://example.test/p", date: "2026-02-01" }], diaryPages: 3 },
  films: { year: 2026, count: 2, average: 4, top: [{ title: "映画 1", url: "https://example.test/f", image: "https://example.test/f.jpg", rating: 4.2, date: "2026-05-01" }],
    dated: [{ title: "映画 1", date: "2026-05-01" }], months: Array(12).fill(0) },
};
const withRecap = (name: string, opts: PageOpts, fn: (page: Page) => Promise<void>) => withPage(name, {
  ...opts, path: "recap.html?year=2026", ready: "#deck[data-ready='1']",
  init: async (page) => {
    await page.addInitScript((names: string[]) => { window.RECAP_FILES = { 2026: names }; }, Object.keys(FAKE_RECAP));
    await page.route(/\/recap\/2026\/\w+\.js$/, (route: Route) => {
      const key = new URL(route.request().url()).pathname.split("/").pop()!.replace(/\.js$/, "");
      return route.fulfill({ contentType: "text/javascript", body: `(window.RECAP ??= {}).${key} = ${JSON.stringify(FAKE_RECAP[key])};` });
    });
  },
}, fn);

test("年間まとめが開き、← → で 1 枚ずつ送れて、スマホの幅でもはみ出さない", () => withRecap("recap", { viewport: { width: 375, height: 812 } }, async (page) => {
  const labels = await page.locator(".slide").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  for (const want of ["ライブ", "映画", "睡眠", "チェックイン", "いちばん濃かった日", "書いたもの"]) assert.ok(labels.includes(want), `「${want}」のスライドがない（${labels.join("・")}）`);
  const current = () => page.locator(".slide.on").getAttribute("aria-label");
  assert.equal(await current(), labels[0]);
  await page.keyboard.press("ArrowRight");
  assert.equal(await current(), labels[1]);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await current(), labels[0]);
  // どのスライドも、縦にも横にも枠からはみ出さない
  for (const label of labels) {
    const over = await page.locator(`.slide[aria-label="${label}"]`).evaluate((el) => {
      el.classList.add("on");
      const r = { w: el.scrollWidth - el.clientWidth, h: el.scrollHeight - el.clientHeight };
      el.classList.remove("on");
      return r;
    });
    assert.ok(over.w <= 0 && over.h <= 0, `「${label}」が枠から ${JSON.stringify(over)}px はみ出している`);
  }
}));

test("年間まとめは、その年のデータがなければ「まだありません」と出す", () => withPage("recap-empty", { path: "recap.html?year=1999", ready: "#deck[data-ready='1']" }, async (page) => {
  assert.ok(await page.locator("#empty").isVisible());
}));
