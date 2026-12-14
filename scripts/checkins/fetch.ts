// Swarm（Foursquare）のチェックインを取ってきて checkins.js に書き出す。
// 右上に出す件数は直近 days 日（既定 7 日）の数。窓のパネルに出すのは、写真を付けたチェックインの新しいものから MAX_SHOWN 件で、
// 直近 days 日に写真付きがなくても、それより前のものを出し続ける。
// Foursquare の v2 API（users/self/checkins）を、Secret の FOURSQUARE_TOKEN（期限のないアクセストークン）で読む（読む部分は api.ts）。
// 公開リポジトリに載るので、出すのは 日付・場所の名前・カテゴリ・市区町村・写真 だけにする
// （緯度経度・住所・時刻・一言・一緒にいた人は出さない）。取った中身はログに出さない。
// 環境変数 CHECKINS_EXCLUDE_PLACES に並べた市区町村でのチェックインは、件数にも数えずに捨てる（書き方は exclude.ts）。
//   使い方: FOURSQUARE_TOKEN=… [CHECKINS_EXCLUDE_PLACES=…] node scripts/checkins/fetch.ts [日数]
//   FOURSQUARE_JSON=<users/self/checkins の応答の JSON> を渡すと、取りに行かずにそれを使う（手元で形を確かめる用）
import { readFileSync, writeFileSync } from "node:fs";
import { parseExcludes } from "./exclude.ts";
import { PAGE, dateOf, fetchPage, placeOf } from "./api.ts";
import { selectCheckins } from "./select.ts";

const days = Number(process.argv[2]) || 7;
const PHOTO_SIZE = "width640";               // 写真の大きさ（prefix と suffix の間に入れる）
const MAX_SHOWN = 6;                         // パネルに出す写真付きチェックインの数
const MAX_PAGES = 8;                         // 写真付きが見つからなくても、ここまで遡ったらやめる
const now = Math.floor(Date.now() / 1000);
const after = now - days * 86400;

// 新しい順に PAGE 件ずつ取り、直近 days 日を過ぎて、写真付きが MAX_SHOWN 件そろったらやめる
async function fetchCheckins(): Promise<Json[]> {
  if (process.env.FOURSQUARE_JSON) {
    const items = JSON.parse(readFileSync(process.env.FOURSQUARE_JSON, "utf8")).response?.checkins?.items;
    if (!Array.isArray(items)) throw new Error("Foursquare: チェックインの一覧が返ってこなかった");
    return items;
  }
  const all: Json[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const items = await fetchPage(i * PAGE);
    all.push(...items);
    if (items.length < PAGE) break;
    const oldest = Math.min(...items.map((c) => c.createdAt));
    if (oldest < after && selectCheckins(all, { now, days, max: MAX_SHOWN, excludes }).shown.length >= MAX_SHOWN) break;
  }
  return all;
}

const excludes = parseExcludes(process.env.CHECKINS_EXCLUDE_PLACES);
if (!excludes.length) console.warn("CHECKINS_EXCLUDE_PLACES が空なので、どの市区町村も除外しない");
const items = await fetchCheckins();

const { recent, shown } = selectCheckins(items, { now, days, max: MAX_SHOWN, excludes });
const checkins = shown
  .map((c) => {
    const v = c.venue;
    return {
      date: dateOf(c),
      venue: v.name,
      category: (v.categories?.find((x: Json) => x.primary) || v.categories?.[0])?.name || "",
      place: placeOf(v.location),
      photos: c.photos.items.map((p: Json) => ({
        url: p.prefix + PHOTO_SIZE + p.suffix,
        ratio: p.width && p.height ? Math.round((p.height / p.width) * 1000) / 1000 : 0.75,   // 高さ ÷ 幅
      })),
    };
  });

writeFileSync(new URL("../../checkins.js", import.meta.url),
  "// scripts/checkins/fetch.ts が生成。手で編集しない。\n" +
  `// days 日間のチェックインの数（count）と、写真を付けたチェックインの新しいものから ${MAX_SHOWN} 件（checkins。新しい順。days 日より前のものも入る）\n` +
  `window.CHECKINS = ${JSON.stringify({ days, count: recent.length, checkins }, null, 2)};\n`);
console.log(`直近 ${days} 日のチェックイン ${recent.length} 件と、写真付き ${checkins.length} 件を checkins.js に書いた`);
