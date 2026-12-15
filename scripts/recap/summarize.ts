// 年間まとめ（recap）の集計。取ってきた生データから、公開してよい粒度の数字だけを作る。取りに行く部分は scripts/recap/*.ts。
// ここは外へつながず、Node だけで試せる（e2e/recap-summarize.e2e.ts）。
import { isExcluded, type Location } from "../checkins/exclude.ts";

const countBy = <T>(xs: T[], key: (x: T) => string) => {
  const m = new Map<string, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
};
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ---- チェックイン ----
// 出すもの: 件数（除外市区町村を外し、同じ場所は 1 日 1 回）、チェックインした日数、行った場所の数、都道府県・国ごとの件数、
// 月ごとの件数、カテゴリの上位、いちばん行った場所の名前（1 件だけ）、件数の多い日。
// 市区町村ごとの数は出さない（除外していない隣の市が上位に来て、住んでいる辺りの手がかりになる）。
// 医療・住まいなどのカテゴリは、場所の名前もカテゴリの名前も出さない。

export type Checkin = {
  createdAt: number, timeZoneOffset?: number,
  venue?: { id: string, name: string, location?: Location & { cc?: string, country?: string }, categories?: { id: string, name: string, primary?: boolean }[] },
};

// 名前を出さないカテゴリ（日本語と英語の両方で返ってくる）
export const PRIVATE_CATEGORY = /home|residen|apartment|condo|doctor|dentist|medical|hospital|clinic|pharmac|health|physical therap|veterinar|自宅|住宅|マンション|アパート|医院|病院|歯科|クリニック|診療|薬局|医療|整骨|接骨|鍼灸|動物病院/i;

export const PREFS = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県",
  "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県",
  "大分県", "宮崎県", "鹿児島県", "沖縄県"];
// 「東京」「東京都」「Tokyo」のどれで返ってきても「東京都」にする。日本語で分からなければ空文字
export function prefectureOf(state = "") {
  const s = state.trim();
  return PREFS.find((p) => p === s || (s.length >= 2 && p.replace(/[都府県]$/, "") === s)) || "";
}

const dateOf = (c: Checkin) => new Date((c.createdAt + (c.timeZoneOffset || 0) * 60) * 1000).toISOString().slice(0, 10);
const primary = (c: Checkin) => { const cats = c.venue?.categories || []; return cats.find((x) => x.primary) || cats[0]; };
const hasJapanese = (s: string) => /[぀-ヿ一-鿿]/.test(s);

export function summarizeCheckins(items: Checkin[], { year, excludes }: { year: number, excludes: string[][] }) {
  const inYear = items.filter((c) => c.venue && dateOf(c).startsWith(`${year}-`) && !isExcluded(c.venue.location, excludes));
  // 同じ日に同じ場所は 1 回
  const seen = new Set<string>();
  const kept = inYear.filter((c) => { const k = `${c.venue!.id} ${dateOf(c)}`; if (seen.has(k)) return false; seen.add(k); return true; });

  // カテゴリは id でまとめ、名前は日本語のものを優先する
  const catName = new Map<string, string>();
  for (const c of kept) {
    const p = primary(c);
    if (p && (!catName.has(p.id) || (!hasJapanese(catName.get(p.id)!) && hasJapanese(p.name)))) catName.set(p.id, p.name);
  }
  const isPrivate = (c: Checkin) => { const p = primary(c); return !!p && [...new Set([p.name, catName.get(p.id) || ""])].some((n) => PRIVATE_CATEGORY.test(n)); };
  const categories = countBy(kept.filter((c) => primary(c) && !isPrivate(c)), (c) => primary(c)!.id)
    .slice(0, 5).map(([id, count]) => ({ name: catName.get(id)!, count }));

  const [topId, topCount] = countBy(kept.filter((c) => !isPrivate(c)), (c) => c.venue!.id)[0] || [];
  const topVenue = topId ? { name: kept.find((c) => c.venue!.id === topId)!.venue!.name, count: topCount } : null;

  const domestic = kept.filter((c) => (c.venue!.location?.cc || "JP") === "JP");
  const prefectures = countBy(domestic.filter((c) => prefectureOf(c.venue!.location?.state)), (c) => prefectureOf(c.venue!.location?.state))
    .map(([name, count]) => ({ name, count }));
  const countries = countBy(kept.filter((c) => c.venue!.location?.cc && c.venue!.location.cc !== "JP"), (c) => c.venue!.location?.country || c.venue!.location!.cc!)
    .map(([name, count]) => ({ name, count }));

  const months = Array.from({ length: 12 }, (_, i) => kept.filter((c) => Number(dateOf(c).slice(5, 7)) === i + 1).length);
  const topDays = countBy(kept, dateOf).slice(0, 5).map(([date, count]) => ({ date, count }));

  return {
    year,
    count: kept.length,
    days: new Set(kept.map(dateOf)).size,
    places: new Set(kept.map((c) => c.venue!.id)).size,
    prefectures, countries, months, categories, topVenue, topDays,
  };
}

// ---- 睡眠 ----
// sleep.js と同じ形の nights（[入眠, 起床, 睡眠時間]（分、5 分単位）か null）から、その年の夜だけを集計する。
// 出すもの: 記録のある夜の数、平均（睡眠時間・入眠・起床）、いちばん遅く寝た夜、いちばん長く眠った夜、曜日ごと・月ごとの平均睡眠時間。どれも 5 分単位

type Night = [number, number, number] | null;
const q5 = (m: number) => Math.round(m / 5) * 5;

export function summarizeSleep({ start, nights }: { start: string, nights: Night[] }, year: number) {
  const days = nights.map((n, i) => ({ n, date: new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10) }))
    .filter((d): d is { n: [number, number, number], date: string } => !!d.n && d.date.startsWith(`${year}-`));
  if (!days.length) throw new Error("その年の睡眠の記録が 1 晩分もない");
  const latest = days.reduce((a, d) => (d.n[0] > a.n[0] ? d : a));
  const longest = days.reduce((a, d) => (d.n[2] > a.n[2] ? d : a));
  const by = (key: (date: string) => number, size: number) => Array.from({ length: size }, (_, k) => {
    const xs = days.filter((d) => key(d.date) === k).map((d) => d.n[2]);
    return xs.length ? q5(avg(xs)) : null;
  });
  return {
    year,
    nights: days.length,
    sleep: q5(avg(days.map((d) => d.n[2]))),
    bed: q5(avg(days.map((d) => d.n[0]))),
    wake: q5(avg(days.map((d) => d.n[1]))),
    latest: { date: latest.date, bed: latest.n[0] },
    longest: { date: longest.date, sleep: longest.n[2] },
    weekdays: by((date) => new Date(date).getUTCDay(), 7),      // 日曜から（その夜の日付の曜日）
    months: by((date) => Number(date.slice(5, 7)) - 1, 12),
  };
}

// ---- ライブ ----
export type Live = { title: string, url: string, date: string, artists: string[], venue: string, image?: string, position?: number };

export function summarizeLives(all: Live[], year: number) {
  const y = String(year);
  const lives = all.filter((l) => l.date.startsWith(`${y}-`)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const before = all.filter((l) => l.date < `${y}-01-01`);
  const perYear = countBy(all.filter((l) => l.date <= `${y}-12-31`), (l) => l.date.slice(0, 4)).map(([yy, n]) => [Number(yy), n] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const rank = 1 + perYear.filter(([, n]) => n > lives.length).length;
  const seenBefore = new Set(before.flatMap((l) => l.artists));
  const artists = countBy(lives.flatMap((l) => l.artists), (a) => a);
  const venues = countBy(lives.filter((l) => l.venue), (l) => l.venue);
  return {
    year,
    count: lives.length,
    total: before.length + lives.length,     // その年の終わりまでの通算
    rank,                                    // 本数が多い年の順位（同じ本数は同じ順位）
    years: perYear,
    artists: artists.length,
    newArtists: artists.filter(([a]) => !seenBefore.has(a)).length,
    topArtist: artists[0] ? { name: artists[0][0], count: artists[0][1] } : null,
    venues: venues.length,
    topVenue: venues[0] ? { name: venues[0][0], count: venues[0][1] } : null,
    lives,
  };
}
