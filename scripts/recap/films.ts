// 年間まとめの映画（Filmarks のマーク）を recap/<年>/films.js に書く。
// マークの一覧（新しい順）にはマークした日がないので、1 件ずつレビューのページ（/movies/<id>/reviews/<マークの id>）の日時を読み、
// その年より前のものが出たらやめる。公開 API はないので、ページの形が変わると取れなくなる（scripts/fetch/filmarks.ts と同じ）。
//   使い方: node scripts/recap/films.ts [年] [ユーザー名]
import { writeRecap, yearArg } from "./write.ts";

const year = yearArg(process.argv[2]);
const user = process.argv[3] || "tks5";
const BASE = "https://filmarks.com";
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(path: string) {
  await sleep(500);   // 続けて読むので間を空ける
  const res = await fetch(BASE + path, { headers: { "User-Agent": "Mozilla/5.0" } });
  return res;
}

type Film = { title: string, url: string, image: string, rating: number | null, date: string };
const films: Film[] = [];
let done = false;
for (let page = 1; page <= 30 && !done; page++) {
  const res = await get(`/users/${encodeURIComponent(user)}${page > 1 ? `?page=${page}` : ""}`);
  if (res.status === 404) break;
  if (!res.ok) throw new Error(`Filmarks: HTTP ${res.status}`);
  const cards = (await res.text()).split('class="c-content-card"').slice(1);
  if (!cards.length) break;
  for (const card of cards) {
    const a = card.match(/<a class="c-content__jacket" href="\/movies\/(\d+)#mark-(\d+)"><img alt="([^"]*)" src="([^"]+)"/);
    if (!a) continue;
    const rv = await get(`/movies/${a[1]}/reviews/${a[2]}`);
    if (!rv.ok) throw new Error(`Filmarks のレビュー: HTTP ${rv.status}`);
    const date = (await rv.text()).match(/<time class="c-media__date" datetime="(\d{4}-\d{2}-\d{2})/)?.[1];
    if (!date) throw new Error("Filmarks: マークした日が読めない（ページの形が変わった？）");
    if (date < `${year}-01-01`) { done = true; break; }
    if (date > `${year}-12-31`) continue;
    const rating = card.match(/c-rating__score">([\d.]+|-)</);
    films.push({ title: decode(a[3]), url: `${BASE}/movies/${a[1]}`, image: a[4], rating: rating && rating[1] !== "-" ? Number(rating[1]) : null, date });
  }
}

const rated = films.filter((f) => f.rating != null);
writeRecap(year, "films", "scripts/recap/films.ts", {
  year,
  count: films.length,
  average: rated.length ? Math.round((rated.reduce((s, f) => s + f.rating!, 0) / rated.length) * 10) / 10 : null,
  top: [...rated].sort((a, b) => b.rating! - a.rating! || (a.date < b.date ? 1 : -1)).slice(0, 3),
  dated: films.map(({ title, date }) => ({ title, date })),
  months: Array.from({ length: 12 }, (_, i) => films.filter((f) => Number(f.date.slice(5, 7)) === i + 1).length),
});
console.log(`${year} 年にマークした映画 ${films.length} 本を recap/${year}/films.js に書いた`);
