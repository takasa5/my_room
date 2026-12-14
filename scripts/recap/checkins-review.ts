// 年間まとめ（recap）のチェックインの数字が、特定の場所（自宅や最寄り駅など）に偏っていないかを、手元で見るための集計。
// 1 年分のチェックインを Foursquare から取り、場所・市区町村・カテゴリごとの件数と、偏りを減らす数え方ごとの結果を
// .local/checkins-review-<年>.md に書く。生の場所の一覧が入るので、手元だけで動かす（.local/ はコミットしない。workflow でも動かさない）。
// 画面には書いたファイルの場所と件数しか出さない。
//   使い方: FOURSQUARE_TOKEN=… [CHECKINS_EXCLUDE_PLACES=…] node scripts/recap/checkins-review.ts [年（既定は今年）]
//   FOURSQUARE_JSON=<users/self/checkins の応答の JSON> を渡すと、取りに行かずにそれを使う（形を確かめる用）
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PAGE, dateOf, fetchPage, placeOf } from "../checkins/api.ts";
import { isExcluded, parseExcludes } from "../checkins/exclude.ts";

const year = Number(process.argv[2]) || new Date().getFullYear();
const JST = 9 * 3600;
const from = Date.UTC(year, 0, 1) / 1000 - JST;        // その年の 1/1 0:00（日本時間）
const to = Date.UTC(year + 1, 0, 1) / 1000 - JST;      // 翌年の 1/1 0:00（日本時間）

async function fetchYear(): Promise<Json[]> {
  if (process.env.FOURSQUARE_JSON) {
    const items = JSON.parse(readFileSync(process.env.FOURSQUARE_JSON, "utf8")).response?.checkins?.items;
    if (!Array.isArray(items)) throw new Error("Foursquare: チェックインの一覧が返ってこなかった");
    return items.filter((c: Json) => c.createdAt >= from && c.createdAt < to);
  }
  const all: Json[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const items = await fetchPage(offset, { afterTimestamp: from, beforeTimestamp: to });
    all.push(...items);
    if (items.length < PAGE) return all;
  }
}

type Row = { id: string, name: string, category: string, place: string, pref: string, date: string, excluded: boolean, home: boolean };

const excludes = parseExcludes(process.env.CHECKINS_EXCLUDE_PLACES);
const rows: Row[] = (await fetchYear()).filter((c) => c.venue).map((c) => {
  const v = c.venue;
  const cats: Json[] = v.categories || [];
  const category = (cats.find((x) => x.primary) || cats[0])?.name || "（なし）";
  const place = placeOf(v.location) || "（不明）";
  return {
    id: v.id, name: v.name, category, place,
    pref: v.location?.cc && v.location.cc !== "JP" ? v.location.country || place : v.location?.state || "（不明）",
    date: dateOf(c),
    excluded: isExcluded(v.location, excludes),
    // Foursquare の「自宅（プライベート）」などのカテゴリ
    home: cats.some((x) => /home|residen|自宅|住宅|マンション|アパート/i.test(`${x.name} ${x.shortName ?? ""}`)),
  };
});

// 数え方ごとの、数える行
const once = (key: (r: Row) => string) => (rs: Row[]) => [...new Map(rs.map((r) => [key(r), r])).values()];
const RULES: { name: string, note: string, pick: (rs: Row[]) => Row[] }[] = [
  { name: "A. そのまま", note: "全部のチェックイン", pick: (rs) => rs },
  { name: "B. 除外市区町村を外す", note: "CHECKINS_EXCLUDE_PLACES の市区町村を外す（ページの窓と同じ）", pick: (rs) => rs.filter((r) => !r.excluded) },
  { name: "C. B ＋ 同じ場所は 1 日 1 回", note: "同じ日に同じ場所へ何度チェックインしても 1 回", pick: (rs) => once((r) => `${r.id} ${r.date}`)(rs.filter((r) => !r.excluded)) },
  { name: "D. B ＋ 同じ場所は 1 年 1 回", note: "行った場所の数（はじめての場所の数）", pick: (rs) => once((r) => r.id)(rs.filter((r) => !r.excluded)) },
  { name: "E. C ＋ 自宅系カテゴリを外す", note: "C から、カテゴリが自宅・住宅のものを外す", pick: (rs) => once((r) => `${r.id} ${r.date}`)(rs.filter((r) => !r.excluded && !r.home)) },
];

const count = (rs: Row[], key: (r: Row) => string) => [...rs.reduce((m, r) => m.set(key(r), (m.get(key(r)) || 0) + 1), new Map<string, number>())]
  .sort((a, b) => b[1] - a[1]);
const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 1000) / 10}%` : "-");
const top = (rs: Row[], key: (r: Row) => string, n = 5) => count(rs, key).slice(0, n).map(([k, v]) => `${k} ${v}（${pct(v, rs.length)}）`).join("、") || "-";
const cell = (s: string) => s.replaceAll("|", "\\|");

const out: string[] = [
  `# ${year} 年のチェックインの偏り（手元用。コミットしない）`, "",
  `- チェックイン ${rows.length} 件（${new Set(rows.map((r) => r.date)).size} 日、${new Set(rows.map((r) => r.id)).size} か所）`,
  `- 除外市区町村に当たるもの ${rows.filter((r) => r.excluded).length} 件${excludes.length ? "" : "（CHECKINS_EXCLUDE_PLACES が空なので 0）"}`,
  `- 自宅系カテゴリのもの ${rows.filter((r) => r.home).length} 件`, "",
  "## 数え方ごとの結果", "",
  "| 数え方 | 件数 | いちばん多い場所の割合 | カテゴリ上位 | 都道府県・国 上位 | 市区町村 上位 |",
  "| --- | --: | --- | --- | --- | --- |",
];
for (const rule of RULES) {
  const rs = rule.pick(rows);
  const [first] = count(rs, (r) => r.name);
  out.push(`| ${rule.name}<br>${rule.note} | ${rs.length} | ${first ? `${cell(first[0])} ${pct(first[1], rs.length)}` : "-"} | ${cell(top(rs, (r) => r.category))} | ${cell(top(rs, (r) => r.pref))} | ${cell(top(rs, (r) => r.place))} |`);
}

out.push("", "## 場所（多い順、上位 50）", "", "| # | 場所 | カテゴリ | 市区町村 | 回数 | 日数 | 割合 | 除外市区町村 | 自宅系 |", "| --: | --- | --- | --- | --: | --: | --: | :-: | :-: |");
const byVenue = new Map<string, Row[]>();
for (const r of rows) byVenue.set(r.id, [...(byVenue.get(r.id) || []), r]);
[...byVenue.values()].sort((a, b) => b.length - a.length).slice(0, 50).forEach((rs, i) => {
  const r = rs[0];
  out.push(`| ${i + 1} | ${cell(r.name)} | ${cell(r.category)} | ${cell(r.place)} | ${rs.length} | ${new Set(rs.map((x) => x.date)).size} | ${pct(rs.length, rows.length)} | ${r.excluded ? "○" : ""} | ${r.home ? "○" : ""} |`);
});

out.push("", "## 市区町村（多い順）", "", "| 市区町村 | 回数 | 場所の数 | 割合 | 除外 |", "| --- | --: | --: | --: | :-: |");
for (const [place, n] of count(rows, (r) => r.place)) {
  const rs = rows.filter((r) => r.place === place);
  out.push(`| ${cell(place)} | ${n} | ${new Set(rs.map((r) => r.id)).size} | ${pct(n, rows.length)} | ${rs.every((r) => r.excluded) ? "○" : rs.some((r) => r.excluded) ? "一部" : ""} |`);
}

out.push("", "## カテゴリ（多い順）", "", "| カテゴリ | 回数 | 場所の数 | 割合 |", "| --- | --: | --: | --: |");
for (const [cat, n] of count(rows, (r) => r.category)) {
  out.push(`| ${cell(cat)} | ${n} | ${new Set(rows.filter((r) => r.category === cat).map((r) => r.id)).size} | ${pct(n, rows.length)} |`);
}

const file = `.local/checkins-review-${year}.md`;
mkdirSync(new URL("../../.local/", import.meta.url), { recursive: true });
writeFileSync(new URL(`../../${file}`, import.meta.url), out.join("\n") + "\n");
console.log(`${year} 年のチェックイン ${rows.length} 件を集計して ${file} に書いた`);
