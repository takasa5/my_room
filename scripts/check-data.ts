// data.js の形が index.html と scene.ts の期待どおりかを確かめる。
// ブラウザも外部への通信も使わない。リンク先が開けるかは見ない（Notion のリンクは scripts/check-links.ts が見る）。
//   node scripts/check-data.ts
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import * as MD from "../md.ts";
import { PREFS, PRIVATE_CATEGORY } from "./recap/summarize.ts";

const root = path.join(import.meta.dirname, "..");
const errors: string[] = [];
const fail = (where: string, msg: string) => errors.push(`${where}: ${msg}`);

const isObj = (v: Json) => v !== null && typeof v === "object" && !Array.isArray(v);
const isText = (v: Json) => typeof v === "string" && v.trim() !== "" && v === v.trim();
const isHttps = (v: Json) => {
  if (typeof v !== "string" || v !== v.trim() || !v.startsWith("https://")) return false;
  try { return new URL(v).protocol === "https:"; } catch { return false; }
};
const isPosInt = (v: Json) => Number.isInteger(v) && v > 0;

function checkKeys(where: string, obj: Json, allowed: string[]) {
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) fail(where, `知らないキー "${k}"`);
}

// data.js を偽の window の上で動かして ROOM_DATA を取り出す
const sandbox = { window: {} as Record<string, any> };
vm.runInNewContext(fs.readFileSync(path.join(root, "data.js"), "utf8"), sandbox, { filename: "data.js" });
const data: { title?: unknown, items: Record<string, any> } = sandbox.window.ROOM_DATA;

// scene.ts で家具に付けている id（B / S / C / R の最後の引数の文字列）
const sceneSrc = fs.readFileSync(path.join(root, "scene.ts"), "utf8");
const sceneIds = new Set([...sceneSrc.matchAll(/\b[BSCR]\([^;]*?,\s*"([\w-]+)"\s*\)/g)].map((m) => m[1]));

if (!isObj(data)) {
  fail("data.js", "window.ROOM_DATA がオブジェクトになっていない");
} else {
  checkKeys("ROOM_DATA", data, ["title", "items"]);
  if (!isText(data.title)) fail("title", "空でない文字列にする");

  if (!isObj(data.items) || Object.keys(data.items).length === 0) {
    fail("items", "1 つ以上の項目を持つオブジェクトにする");
  } else {
    for (const [id, it] of Object.entries(data.items)) {
      const w = `items.${id}`;
      if (!isObj(it)) { fail(w, "オブジェクトにする"); continue; }
      checkKeys(w, it, ["title", "links", "image", "imageSize", "imageAlt", "imageLabel", "imageNote", "imageLink", "booklog", "filmarks", "github", "posts", "diary", "sleep", "lives", "likes", "checkins", "swarm"]);

      // 押しても反応しない家具にならないよう、scene.ts に同じ id の家具があること
      if (!sceneIds.has(id)) fail(w, `scene.ts に id "${id}" の家具がない`);

      if (!isText(it.title)) fail(`${w}.title`, "空でない文字列にする");

      // links は省ける（一覧のカードは links[0] を開き、ないときはパネルを開く）。ただしパネルに何も出ない小物にはしない
      if (!("links" in it)) {
        if (!(it.sleep === true || it.checkins === true)) fail(`${w}.links`, "links を省けるのは、パネルに中身を出す小物（sleep・checkins など）だけ");
      } else if (!Array.isArray(it.links) || it.links.length === 0) {
        fail(`${w}.links`, "1 件以上の配列にする（使わないならキーごと省く）");
      } else {
        it.links.forEach((l: Json, i: number) => {
          const lw = `${w}.links[${i}]`;
          if (!isObj(l)) { fail(lw, "オブジェクトにする"); return; }
          checkKeys(lw, l, ["label", "url"]);
          if (!isText(l.label)) fail(`${lw}.label`, "空でない文字列にする");
          if (!isHttps(l.url)) fail(`${lw}.url`, "https:// の URL にする");
        });
      }

      if ("image" in it && !isHttps(it.image)) fail(`${w}.image`, "https:// の URL にする");
      if ("imageSize" in it) {
        if (!("image" in it)) fail(`${w}.imageSize`, "image がないのに書いてある");
        const s = it.imageSize;
        if (!Array.isArray(s) || s.length !== 2 || !s.every(isPosInt)) fail(`${w}.imageSize`, "[幅, 高さ] の正の整数 2 つにする");
      }
      if ("image" in it && !isText(it.imageAlt)) fail(`${w}.imageAlt`, "画像の代わりに読み上げる文を書く");
      if ("imageAlt" in it && !("image" in it)) fail(`${w}.imageAlt`, "image がないのに書いてある");
      if ("imageLabel" in it && (!("image" in it) || !isText(it.imageLabel))) fail(`${w}.imageLabel`, "image があるときだけ、空でない文字列で書く");
      if ("imageNote" in it && (!("imageLabel" in it) || !isText(it.imageNote))) fail(`${w}.imageNote`, "imageLabel があるときだけ、空でない文字列で書く");
      if ("imageLink" in it) {
        if (!("image" in it)) fail(`${w}.imageLink`, "image がないのに書いてある");
        if (!isHttps(it.imageLink)) fail(`${w}.imageLink`, "https:// の URL にする");
      }

      if ("booklog" in it) {
        const b = it.booklog, bw = `${w}.booklog`;
        if (!isObj(b)) { fail(bw, "オブジェクトにする"); }
        else {
          checkKeys(bw, b, ["user", "count", "status"]);
          if (!isText(b.user)) fail(`${bw}.user`, "空でない文字列にする");
          if (!isPosInt(b.count)) fail(`${bw}.count`, "正の整数にする");
          if ("status" in b && ![1, 2, 3, 4].includes(b.status)) fail(`${bw}.status`, "1〜4 のどれかにする（省くと全部）");
        }
      }

      if ("filmarks" in it && it.filmarks !== true) fail(`${w}.filmarks`, "true にする（使わないなら書かない）");
      if ("github" in it && it.github !== true) fail(`${w}.github`, "true にする（使わないなら書かない）");
      if ("posts" in it && it.posts !== true) fail(`${w}.posts`, "true にする（使わないなら書かない）");
      if ("diary" in it && it.diary !== true) fail(`${w}.diary`, "true にする（使わないなら書かない）");
      if ("sleep" in it && it.sleep !== true) fail(`${w}.sleep`, "true にする（使わないなら書かない）");
      if ("lives" in it && it.lives !== true) fail(`${w}.lives`, "true にする（使わないなら書かない）");
      if ("likes" in it && it.likes !== true) fail(`${w}.likes`, "true にする（使わないなら書かない）");
      if ("checkins" in it && it.checkins !== true) fail(`${w}.checkins`, "true にする（使わないなら書かない）");
      if ("swarm" in it) {
        if (it.checkins !== true) fail(`${w}.swarm`, "checkins のパネルにだけ書ける");
        if (!isHttps(it.swarm)) fail(`${w}.swarm`, "https:// の URL にする");
      }
    }

    // filmarks.js は Actions がスクレイピングして作るので、中身の形もここで見る。
    // index.html は url / image をそのまま使うので https であること。
    if (Object.values(data.items).some((it) => isObj(it) && it.filmarks === true)) checkFilmarks();
    if (Object.values(data.items).some((it) => isObj(it) && it.github === true)) checkGithub();
    if (Object.values(data.items).some((it) => isObj(it) && it.posts === true)) checkPosts();
    if (Object.values(data.items).some((it) => isObj(it) && it.diary === true)) checkDiary();
    if (Object.values(data.items).some((it) => isObj(it) && it.sleep === true)) checkSleep();
    if (Object.values(data.items).some((it) => isObj(it) && it.lives === true)) checkLives();
    if (Object.values(data.items).some((it) => isObj(it) && it.likes === true)) checkLikes();
    if (Object.values(data.items).some((it) => isObj(it) && it.checkins === true)) checkCheckins();
  }
}

function checkFilmarks() {
  const file = path.join(root, "filmarks.js");
  if (!fs.existsSync(file)) { fail("filmarks.js", "filmarks: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "filmarks.js" });
  const fm = sb.window.FILMARKS;
  if (!isObj(fm) || !Array.isArray(fm.works)) { fail("filmarks.js", "window.FILMARKS.works が配列になっていない"); return; }
  fm.works.forEach((x: Json, i: number) => {
    const fw = `FILMARKS.works[${i}]`;
    if (!isObj(x)) { fail(fw, "オブジェクトにする"); return; }
    if (!isHttps(x.url)) fail(`${fw}.url`, "https:// の URL にする");
    if (!isHttps(x.image)) fail(`${fw}.image`, "https:// の URL にする");
    if (typeof x.title !== "string") fail(`${fw}.title`, "文字列にする");
    if (x.rating !== null && !(typeof x.rating === "number" && x.rating >= 0 && x.rating <= 5)) fail(`${fw}.rating`, "0〜5 の数か null にする");
  });
}

// github.js は Actions が GitHub API から作る。index.html は levels で草を描き、url / image をそのまま使う
function checkGithub() {
  const file = path.join(root, "github.js");
  if (!fs.existsSync(file)) { fail("github.js", "github: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "github.js" });
  const gh = sb.window.GITHUB;
  if (!isObj(gh)) { fail("github.js", "window.GITHUB がオブジェクトになっていない"); return; }
  if (!isHttps(gh.url)) fail("GITHUB.url", "https:// の URL にする");
  if (!(Number.isInteger(gh.total) && gh.total >= 0)) fail("GITHUB.total", "0 以上の整数にする");
  if (!(Number.isInteger(gh.weeks) && gh.weeks > 0)) fail("GITHUB.weeks", "正の整数にする");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gh.start) || new Date(gh.start + "T00:00:00Z").getUTCDay() !== 0) {
    fail("GITHUB.start", "日曜日の日付（YYYY-MM-DD）にする（草の 1 列目の一番上が日曜日）");
  }
  if (!Array.isArray(gh.levels) || !gh.levels.every((v: Json) => [0, 1, 2, 3, 4].includes(v))) fail("GITHUB.levels", "0〜4 の数の配列にする");
  if (!Array.isArray(gh.repos)) { fail("GITHUB.repos", "配列にする"); return; }
  gh.repos.forEach((r: Json, i: number) => {
    const rw = `GITHUB.repos[${i}]`;
    if (!isObj(r)) { fail(rw, "オブジェクトにする"); return; }
    if (!isText(r.name)) fail(`${rw}.name`, "空でない文字列にする");
    if (!isHttps(r.url)) fail(`${rw}.url`, "https:// の URL にする");
    if (!isHttps(r.image)) fail(`${rw}.image`, "https:// の URL にする");
  });
}

// lives.js は Actions が公開 Notion サイトから作る。index.html は total と years で本数の棒を描き、lives を半券にし、url / image をそのまま使う
function checkLives() {
  const file = path.join(root, "lives.js");
  if (!fs.existsSync(file)) { fail("lives.js", "lives: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "lives.js" });
  const li = sb.window.LIVES;
  if (!isObj(li)) { fail("lives.js", "window.LIVES がオブジェクトになっていない"); return; }
  checkKeys("LIVES", li, ["url", "total", "years", "top", "lives"]);
  if (!isHttps(li.url)) fail("LIVES.url", "https:// の URL にする");
  if (!isPosInt(li.total)) fail("LIVES.total", "正の整数にする");
  const isCount = (n: Json) => Number.isInteger(n) && n >= 0;
  if (!Array.isArray(li.years) || !li.years.length) fail("LIVES.years", "1 件以上の配列にする");
  else {
    li.years.forEach((y: Json, i: number) => {
      if (!Array.isArray(y) || y.length !== 2 || !Number.isInteger(y[0]) || !isCount(y[1])) fail(`LIVES.years[${i}]`, "[年, 本数] の整数 2 つにする");
      else if (i && y[0] !== li.years[i - 1][0] + 1) fail(`LIVES.years[${i}]`, "古い年から 1 年ずつ並べる");
    });
    if (li.years.reduce((s: number, y: Json) => s + (Array.isArray(y) ? y[1] : 0), 0) !== li.total) fail("LIVES.years", "本数の合計が total と合わない");
  }
  if (!Array.isArray(li.top)) fail("LIVES.top", "配列にする");
  else li.top.forEach((t: Json, i: number) => {
    if (!isObj(t) || !isText(t.name) || !isPosInt(t.count)) fail(`LIVES.top[${i}]`, "{ name: 空でない文字列, count: 正の整数 } にする");
  });
  if (!Array.isArray(li.lives)) { fail("LIVES.lives", "配列にする"); return; }
  li.lives.forEach((l: Json, i: number) => {
    const lw = `LIVES.lives[${i}]`;
    if (!isObj(l)) { fail(lw, "オブジェクトにする"); return; }
    checkKeys(lw, l, ["title", "url", "date", "artists", "venue", "image", "position"]);
    if (!isText(l.title)) fail(`${lw}.title`, "空でない文字列にする");
    if (!isHttps(l.url)) fail(`${lw}.url`, "https:// の URL にする");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.date) || Number.isNaN(Date.parse(l.date + "T00:00:00Z"))) fail(`${lw}.date`, "YYYY-MM-DD にする");
    if (!Array.isArray(l.artists) || !l.artists.every(isText)) fail(`${lw}.artists`, "空でない文字列の配列にする");
    if (typeof l.venue !== "string") fail(`${lw}.venue`, "文字列にする（無ければ空）");
    if ("image" in l) {
      if (!isHttps(l.image)) fail(`${lw}.image`, "https:// の URL にする");
      if (!(typeof l.position === "number" && l.position >= 0 && l.position <= 1)) fail(`${lw}.position`, "0〜1 の数にする");
    } else if ("position" in l) fail(`${lw}.position`, "image がないのに書いてある");
  });
}

// posts.js は Actions が公開 Notion サイトから作る。index.html は url をそのまま開き、date と tags を題名の上に出す
function checkPosts() {
  const file = path.join(root, "posts.js");
  if (!fs.existsSync(file)) { fail("posts.js", "posts: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "posts.js" });
  const po = sb.window.POSTS;
  if (!isObj(po) || !Array.isArray(po.posts)) { fail("posts.js", "window.POSTS.posts が配列になっていない"); return; }
  if (!isHttps(po.url)) fail("POSTS.url", "https:// の URL にする");
  po.posts.forEach((p: Json, i: number) => {
    const pw = `POSTS.posts[${i}]`;
    if (!isObj(p)) { fail(pw, "オブジェクトにする"); return; }
    if (!isText(p.title)) fail(`${pw}.title`, "空でない文字列にする");
    if (!isHttps(p.url)) fail(`${pw}.url`, "https:// の URL にする");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) fail(`${pw}.date`, "YYYY-MM-DD にする");
    if (!Array.isArray(p.tags) || !p.tags.every(isText)) fail(`${pw}.tags`, "空でない文字列の配列にする");
  });
}

// diary.js は Actions が公開 Notion サイトから作る。index.html は古い順に 2 枚ずつ見開きで並べ、image を表示して url を開く
function checkDiary() {
  const file = path.join(root, "diary.js");
  if (!fs.existsSync(file)) { fail("diary.js", "diary: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "diary.js" });
  const di = sb.window.DIARY;
  if (!isObj(di) || !Array.isArray(di.pages)) { fail("diary.js", "window.DIARY.pages が配列になっていない"); return; }
  if (!isHttps(di.url)) fail("DIARY.url", "https:// の URL にする");
  di.pages.forEach((p: Json, i: number) => {
    const pw = `DIARY.pages[${i}]`;
    if (!isObj(p)) { fail(pw, "オブジェクトにする"); return; }
    checkKeys(pw, p, ["title", "url", "date", "image", "ratio"]);
    if (!isText(p.title)) fail(`${pw}.title`, "空でない文字列にする");
    if (!isHttps(p.url)) fail(`${pw}.url`, "https:// の URL にする");
    if (!isHttps(p.image)) fail(`${pw}.image`, "https:// の URL にする");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) fail(`${pw}.date`, "YYYY-MM-DD にする");
    else if (i > 0 && isObj(di.pages[i - 1]) && di.pages[i - 1].date > p.date) fail(`${pw}.date`, "古い順に並べる（見開きの組がずれる）");
    if (!(typeof p.ratio === "number" && p.ratio > 0 && p.ratio < 10)) fail(`${pw}.ratio`, "画像の高さ÷幅（正の数）にする");
  });
}

// checkins.js は Actions が Foursquare から作る。index.html は写真の url をそのまま使う。
// 公開リポジトリに載るので、決めた項目（日付・場所の名前・カテゴリ・市区町村・写真）より多く出していないかもここで見る
function checkCheckins() {
  const file = path.join(root, "checkins.js");
  if (!fs.existsSync(file)) { fail("checkins.js", "checkins: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "checkins.js" });
  const ci = sb.window.CHECKINS;
  if (!isObj(ci)) { fail("checkins.js", "window.CHECKINS がオブジェクトになっていない"); return; }
  checkKeys("CHECKINS", ci, ["days", "count", "checkins"]);
  if (!isPosInt(ci.days)) fail("CHECKINS.days", "正の整数にする");
  if (!(Number.isInteger(ci.count) && ci.count >= 0)) fail("CHECKINS.count", "0 以上の整数にする");
  if (!Array.isArray(ci.checkins)) { fail("CHECKINS.checkins", "配列にする"); return; }
  if (ci.checkins.length > 6) fail("CHECKINS.checkins", "6 件までにする（scripts/checkins/fetch.ts の MAX_SHOWN。写真付きの新しいものだけ出す）");
  ci.checkins.forEach((c: Json, i: number) => {
    const cw = `CHECKINS.checkins[${i}]`;
    if (!isObj(c)) { fail(cw, "オブジェクトにする"); return; }
    checkKeys(cw, c, ["date", "venue", "category", "place", "photos"]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date)) fail(`${cw}.date`, "YYYY-MM-DD にする（時刻は出さない）");
    else if (i > 0 && isObj(ci.checkins[i - 1]) && ci.checkins[i - 1].date < c.date) fail(`${cw}.date`, "新しい順に並べる");
    if (!isText(c.venue)) fail(`${cw}.venue`, "空でない文字列にする");
    for (const k of ["category", "place"]) if (typeof c[k] !== "string") fail(`${cw}.${k}`, "文字列にする");
    if (!Array.isArray(c.photos) || c.photos.length === 0) { fail(`${cw}.photos`, "1 枚以上の配列にする（写真付きのチェックインだけ出す）"); return; }
    c.photos.forEach((p: Json, j: number) => {
      const pw = `${cw}.photos[${j}]`;
      if (!isObj(p)) { fail(pw, "オブジェクトにする"); return; }
      checkKeys(pw, p, ["url", "ratio"]);
      if (!isHttps(p.url)) fail(`${pw}.url`, "https:// の URL にする");
      if (!(typeof p.ratio === "number" && p.ratio > 0 && p.ratio < 10)) fail(`${pw}.ratio`, "写真の高さ÷幅（正の数）にする");
    });
  });
}

// sleep.js は Actions が Google Health API から作る。index.html は start からの夜を並べ、入眠〜起床をリボンにする。
// 公開してよい粒度（5 分単位、3 つの数だけ）を超えていないかもここで見る
function checkSleep() {
  const file = path.join(root, "sleep.js");
  if (!fs.existsSync(file)) { fail("sleep.js", "sleep: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "sleep.js" });
  const sl = sb.window.SLEEP;
  if (!isObj(sl)) { fail("sleep.js", "window.SLEEP がオブジェクトになっていない"); return; }
  checkKeys("SLEEP", sl, ["weeks", "start", "nights"]);
  if (!isPosInt(sl.weeks)) fail("SLEEP.weeks", "正の整数にする");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sl.start) || Number.isNaN(Date.parse(sl.start))) fail("SLEEP.start", "YYYY-MM-DD にする");
  if (!Array.isArray(sl.nights)) { fail("SLEEP.nights", "配列にする"); return; }
  if (isPosInt(sl.weeks) && sl.nights.length !== sl.weeks * 7) fail("SLEEP.nights", `weeks × 7（${sl.weeks * 7}）晩分にする`);
  const q5 = (v: Json) => Number.isInteger(v) && v % 5 === 0;
  sl.nights.forEach((n: Json, i: number) => {
    if (n === null) return;
    const nw = `SLEEP.nights[${i}]`;
    if (!Array.isArray(n) || n.length !== 3 || !n.every(q5)) { fail(nw, "null か、5 分単位の整数 3 つ [入眠, 起床, 睡眠時間] にする"); return; }
    const [bed, wake, asleep] = n;
    if (bed < 12 * 60 || bed >= 36 * 60) fail(nw, "入眠はその夜の日付の 12:00〜翌 12:00（720〜2159 分）にする");
    if (!(wake > bed && wake - bed <= 24 * 60)) fail(nw, "起床は入眠より後、24 時間以内にする");
    if (!(asleep > 0 && asleep <= wake - bed)) fail(nw, "睡眠時間は 0 より大きく、入眠〜起床の長さ以下にする");
  });
  if (!sl.nights.some((n: Json) => n !== null)) fail("SLEEP.nights", "記録が 1 晩もない");
}

// likes.js の note・credit は md.ts の書き方で書く。index.html はリンクを http(s) のものだけ、画像を likes/ のものだけ出すので、
// それ以外はここで止める。画像は写真のシールの下に並べるので、本文（stickers の note）でだけ使える
function checkMd(where: string, src: string, used: Set<string>, imagesOk: boolean) {
  const { links, images } = MD.refs(MD.parse(src));
  for (const href of links) {
    let ok = false;
    try { ok = /^https?:$/.test(new URL(href).protocol) && /^https?:\/\//.test(href); } catch {}
    if (!ok) fail(where, `リンク先 "${href}" を http:// か https:// の URL にする`);
  }
  for (const img of images) {
    if (!imagesOk) fail(where, `画像 "${img}" はシールの note にだけ置ける`);
    else if (!/^likes\/[\w.-]+\.(webp|png|jpg)$/.test(img)) fail(where, `画像 "${img}" は likes/ の画像（webp・png・jpg）にする`);
    else if (!fs.existsSync(path.join(root, img))) fail(where, `${img} がない`);
    else used.add(img);
  }
}

// likes.js は手で書く。index.html は image を likes/ から読み、shape でシールの形を決める。
// likes-layout.js は並べ替え（?item=mug&edit）が書き出す置き場所。どちらも公開物（scripts/build-site.ts）に入る
function checkLikes() {
  const file = path.join(root, "likes.js");
  if (!fs.existsSync(file)) { fail("likes.js", "likes: true の項目があるのにファイルがない"); return; }
  const sb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), sb, { filename: "likes.js" });
  const lk = sb.window.LIKES;
  if (!isObj(lk)) { fail("likes.js", "window.LIKES がオブジェクトになっていない"); return; }
  checkKeys("LIKES", lk, ["stickers", "dislikes"]);
  const SHAPES = ["cut", "photo", "round", "label"];
  const used = new Set<string>(), names = new Set<string>();
  if (!Array.isArray(lk.stickers) || !lk.stickers.length) fail("LIKES.stickers", "1 件以上の配列にする");
  else lk.stickers.forEach((st: Json, i: number) => {
    const w = `LIKES.stickers[${i}]`;
    if (!isObj(st)) { fail(w, "オブジェクトにする"); return; }
    checkKeys(w, st, ["name", "shape", "image", "tag", "note", "credit", "kira"]);
    if (!isText(st.name)) fail(`${w}.name`, "空でない文字列にする");
    else if (names.has(st.name)) fail(`${w}.name`, `"${st.name}" が 2 つある（置き場所は名前で引く）`);
    else names.add(st.name);
    if (!SHAPES.includes(st.shape)) fail(`${w}.shape`, `${SHAPES.join(" / ")} のどれかにする`);
    if (st.shape === "label") { if ("image" in st) fail(`${w}.image`, "label は画像を使わない"); }
    else if (typeof st.image !== "string" || !/^likes\/[\w.-]+\.(webp|png|jpg)$/.test(st.image)) fail(`${w}.image`, "likes/ の画像（webp・png・jpg）にする");
    else if (!fs.existsSync(path.join(root, st.image))) fail(`${w}.image`, `${st.image} がない`);
    else used.add(st.image);
    for (const k of ["tag", "note", "credit"]) if (k in st && !isText(st[k])) fail(`${w}.${k}`, "空でない文字列にする（使わないなら書かない）");
    if ("kira" in st && st.kira !== true) fail(`${w}.kira`, "true にする（キラにしないなら書かない）");
    for (const k of ["note", "credit"]) if (isText(st[k])) checkMd(`${w}.${k}`, st[k], used, k === "note");
  });
  if (!Array.isArray(lk.dislikes)) fail("LIKES.dislikes", "配列にする（無ければ空）");
  else lk.dislikes.forEach((d: Json, i: number) => {
    const w = `LIKES.dislikes[${i}]`;
    if (!isObj(d)) { fail(w, "オブジェクトにする"); return; }
    checkKeys(w, d, ["text", "note"]);
    if (!isText(d.text)) fail(`${w}.text`, "空でない文字列にする");
    if ("note" in d && !isText(d.note)) fail(`${w}.note`, "空でない文字列にする（使わないなら書かない）");
    else if (isText(d.note)) checkMd(`${w}.note`, d.note, used, false);
  });
  // 公開物には likes/ を丸ごと入れるので、使っていない画像を残さない
  for (const f of fs.readdirSync(path.join(root, "likes"))) {
    if (!/\.(webp|png|jpg)$/.test(f)) continue;
    if (!used.has(`likes/${f}`)) fail(`likes/${f}`, "likes.js のどのシールも使っていない（消すか、シールに使う）");
  }

  const lfile = path.join(root, "likes-layout.js");
  if (!fs.existsSync(lfile)) { fail("likes-layout.js", "ファイルがない（置き場所がなくても {} で置く）"); return; }
  const lsb = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(lfile, "utf8"), lsb, { filename: "likes-layout.js" });
  const lay: Record<string, any> = lsb.window.LIKES_LAYOUT;
  if (!isObj(lay)) { fail("likes-layout.js", "window.LIKES_LAYOUT がオブジェクトになっていない"); return; }
  const num = (v: Json, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
  for (const [name, v] of Object.entries(lay)) {
    const w = `LIKES_LAYOUT["${name}"]`;
    if (!names.has(name)) fail(w, "likes.js にこの名前のシールがない（名前を変えたら置き場所も直す）");
    if (!Array.isArray(v) || v.length !== 6) { fail(w, "[ページ, x, y, 幅, 傾き, 重なり順] の 6 つにする"); continue; }
    const [p, x, y, wd, r, z] = v;
    if (!(Number.isInteger(p) && p >= 0 && p < 50)) fail(w, "ページは 0 以上の整数にする");
    if (!num(x, 0, 100) || !num(y, 0, 100)) fail(w, "x・y は 0〜100 にする");
    if (!num(wd, 1, 100)) fail(w, "幅は 1〜100 にする");
    if (!num(r, -180, 180)) fail(w, "傾きは -180〜180 にする");
    if (!(Number.isInteger(z) && z >= 0 && z < 899)) fail(w, "重なり順は 0〜898 の整数にする（899 以上は乗せたとき・詳細を出したときに使う）");
  }
}

// recap/<年>/*.js は scripts/recap/*.ts が作る年間まとめ。公開リポジトリに載るので、睡眠とチェックインは決めた項目より多く出していないかを見る。
// （チェックイン: 市区町村ごとの数は出さない。都道府県の名前だけ。名前を出す場所は 1 件で、医療・住まいのカテゴリは出さない。睡眠: 5 分単位の集計だけ）
const RECAP_KEYS: Record<string, string[]> = {
  lives: ["year", "count", "total", "rank", "years", "artists", "newArtists", "topArtist", "venues", "topVenue", "lives"],
  notes: ["year", "posts", "diaryPages"],
  films: ["year", "count", "average", "top", "dated", "months"],
  checkins: ["year", "count", "days", "places", "prefectures", "countries", "months", "categories", "topVenue", "topDays"],
  sleep: ["year", "nights", "sleep", "bed", "wake", "latest", "longest", "weekdays", "months"],
};
function checkRecap() {
  const dir = path.join(root, "recap");
  if (!fs.existsSync(dir)) return;
  for (const year of fs.readdirSync(dir)) {
    if (!/^20\d{2}$/.test(year)) { fail(`recap/${year}`, "recap/ の下は年（4 桁）のディレクトリにする"); continue; }
    for (const f of fs.readdirSync(path.join(dir, year))) {
      const name = f.replace(/\.js$/, ""), w = `recap/${year}/${f}`;
      if (!RECAP_KEYS[name]) { fail(w, `知らないファイル（${Object.keys(RECAP_KEYS).join("・")} のどれか。足すなら check-data.ts の RECAP_KEYS にも足す）`); continue; }
      const src = fs.readFileSync(path.join(dir, year, f), "utf8");
      if (src.split("\n")[0] !== `// scripts/recap/${name}.ts が生成。手で編集しない。`) fail(w, `1 行目を「// scripts/recap/${name}.ts が生成。手で編集しない。」にする（scripts/recap/${name}.ts で作り直す）`);
      const sb = { window: {} as Record<string, any> };
      vm.runInNewContext(src, sb, { filename: w });
      const d = sb.window.RECAP?.[name];
      if (!isObj(d)) { fail(w, `window.RECAP.${name} がオブジェクトになっていない`); continue; }
      checkKeys(w, d, RECAP_KEYS[name]);
      if (String(d.year) !== year) fail(`${w}.year`, `ディレクトリの年（${year}）と同じにする`);
      if (name === "checkins") checkRecapCheckins(w, d);
      if (name === "sleep") checkRecapSleep(w, d);
    }
  }
}
function checkRecapCheckins(w: string, d: Json) {
  const counts = (k: string, ok: (name: string) => boolean, why: string) => {
    if (!Array.isArray(d[k])) { fail(`${w}.${k}`, "配列にする"); return; }
    d[k].forEach((x: Json, i: number) => {
      if (!isObj(x)) { fail(`${w}.${k}[${i}]`, "{ name, count } にする"); return; }
      checkKeys(`${w}.${k}[${i}]`, x, ["name", "count"]);
      if (!isText(x.name) || !ok(x.name)) fail(`${w}.${k}[${i}].name`, why);
      if (!isPosInt(x.count)) fail(`${w}.${k}[${i}].count`, "正の整数にする");
    });
  };
  counts("prefectures", (n) => PREFS.includes(n), "都道府県の名前だけにする（市区町村は住んでいる辺りの手がかりになるので出さない）");
  counts("countries", () => true, "空でない文字列にする");
  counts("categories", (n) => !PRIVATE_CATEGORY.test(n), "医療・住まいのカテゴリは出さない（summarize.ts の PRIVATE_CATEGORY）");
  if (Array.isArray(d.categories) && d.categories.length > 5) fail(`${w}.categories`, "上位 5 件までにする");
  if (d.topVenue !== null) {
    if (!isObj(d.topVenue)) fail(`${w}.topVenue`, "{ name, count } か null にする");
    else checkKeys(`${w}.topVenue`, d.topVenue, ["name", "count"]);
  }
  if (!Array.isArray(d.topDays) || d.topDays.length > 5) fail(`${w}.topDays`, "5 件までの配列にする");
  else d.topDays.forEach((x: Json, i: number) => {
    if (!isObj(x)) { fail(`${w}.topDays[${i}]`, "{ date, count } にする"); return; }
    checkKeys(`${w}.topDays[${i}]`, x, ["date", "count"]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date)) fail(`${w}.topDays[${i}].date`, "YYYY-MM-DD にする（時刻は出さない）");
  });
  if (!Array.isArray(d.months) || d.months.length !== 12) fail(`${w}.months`, "12 か月分の件数にする");
}
function checkRecapSleep(w: string, d: Json) {
  const q5 = (v: Json) => Number.isInteger(v) && v % 5 === 0;
  for (const k of ["sleep", "bed", "wake"]) if (!q5(d[k])) fail(`${w}.${k}`, "5 分単位の整数にする");
  if (!isObj(d.latest)) fail(`${w}.latest`, "{ date, bed } にする");
  else { checkKeys(`${w}.latest`, d.latest, ["date", "bed"]); if (!q5(d.latest.bed)) fail(`${w}.latest.bed`, "5 分単位の整数にする"); }
  if (!isObj(d.longest)) fail(`${w}.longest`, "{ date, sleep } にする");
  else { checkKeys(`${w}.longest`, d.longest, ["date", "sleep"]); if (!q5(d.longest.sleep)) fail(`${w}.longest.sleep`, "5 分単位の整数にする"); }
  for (const [k, n] of [["weekdays", 7], ["months", 12]] as const) {
    if (!Array.isArray(d[k]) || d[k].length !== n || !d[k].every((v: Json) => v === null || q5(v))) fail(`${w}.${k}`, `${n} 個の、5 分単位の整数か null にする`);
  }
}
checkRecap();

if (errors.length) {
  console.error(`data.js に ${errors.length} 件の問題があります:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`data.js OK（${Object.keys(data.items).length} 項目）`);
