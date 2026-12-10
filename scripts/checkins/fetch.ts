// Swarm（Foursquare）のチェックインを取ってきて checkins.js に書き出す。
// 右上に出す件数は直近 days 日（既定 7 日）の数。窓のパネルに出すのは、写真を付けたチェックインの新しいものから MAX_SHOWN 件で、
// 直近 days 日に写真付きがなくても、それより前のものを出し続ける。
// Foursquare の v2 API（users/self/checkins）を、Secret の FOURSQUARE_TOKEN（期限のないアクセストークン）で読む。
// 公開リポジトリに載るので、出すのは 日付・場所の名前・カテゴリ・市区町村・写真 だけにする
// （緯度経度・住所・時刻・一言・一緒にいた人は出さない）。取った中身はログに出さない。
// 環境変数 CHECKINS_EXCLUDE_PLACES に並べた市区町村でのチェックインは、件数にも数えずに捨てる（書き方は exclude.ts）。
//   使い方: FOURSQUARE_TOKEN=… [CHECKINS_EXCLUDE_PLACES=…] node scripts/checkins/fetch.ts [日数]
//   FOURSQUARE_JSON=<users/self/checkins の応答の JSON> を渡すと、取りに行かずにそれを使う（手元で形を確かめる用）
import { readFileSync, writeFileSync } from "node:fs";
import { parseExcludes, type Location } from "./exclude.ts";
import { selectCheckins } from "./select.ts";

const days = Number(process.argv[2]) || 7;
const API = "https://api.foursquare.com/v2";
const VERSION = "20261208";                  // v2 API の版（この日付の時点の応答の形で返ってくる）
const PHOTO_SIZE = "width640";               // 写真の大きさ（prefix と suffix の間に入れる）
const MAX_SHOWN = 6;                         // パネルに出す写真付きチェックインの数
const PAGE = 250;                            // 1 回に取る数（API の上限）
const MAX_PAGES = 8;                         // 写真付きが見つからなくても、ここまで遡ったらやめる
const now = Math.floor(Date.now() / 1000);
const after = now - days * 86400;

async function fetchPage(offset: number) {
  const token = process.env.FOURSQUARE_TOKEN;
  if (!token) throw new Error("FOURSQUARE_TOKEN がない");
  const url = new URL(`${API}/users/self/checkins`);
  url.search = new URLSearchParams({ oauth_token: token, v: VERSION, limit: String(PAGE), offset: String(offset), sort: "newestfirst" }).toString();
  const res = await fetch(url, { headers: { "User-Agent": "my_room" } });
  // エラーの中身（meta.errorType）だけを出す。URL にはトークンが入るので出さない
  if (!res.ok) throw new Error(`Foursquare: HTTP ${res.status} ${(await res.json().catch(() => ({}))).meta?.errorType ?? ""}`.trim());
  const items = (await res.json()).response?.checkins?.items;
  if (!Array.isArray(items)) throw new Error("Foursquare: チェックインの一覧が返ってこなかった");
  return items as Json[];
}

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

// その場所の時刻での日付（YYYY-MM-DD）。timeZoneOffset は分
const dateOf = (c: Json) => new Date((c.createdAt + (c.timeZoneOffset || 0) * 60) * 1000).toISOString().slice(0, 10);

// 市区町村。city が「東京」のように都道府県と同じ粒度で入っていることがあるので、
// そのときは formattedAddress の「港区, 東京都」の行から取る。海外は「都市, 国」
function placeOf(loc: Location = {}) {
  if (loc.cc && loc.cc !== "JP") return [loc.city || loc.state, loc.country].filter(Boolean).join(", ");
  const line = (loc.formattedAddress || []).find((l) => loc.state && l.endsWith(", " + loc.state));
  const city = line ? line.slice(0, -(", " + loc.state).length) : loc.city;
  return [loc.state, city && city !== loc.state && !loc.state?.startsWith(city) ? city : ""].filter(Boolean).join(" ");
}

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
