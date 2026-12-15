// 年間まとめの集計（scripts/recap/summarize.ts）が、決めた数え方をし、出さないと決めたものを出さないか。Node だけで動く
import { test } from "node:test";
import assert from "node:assert/strict";
import { prefectureOf, summarizeCheckins, summarizeLives, summarizeSleep, type Checkin } from "../scripts/recap/summarize.ts";
import { parseExcludes } from "../scripts/checkins/exclude.ts";

// 2026 年のある日の正午（日本時間）
const at = (date: string) => Date.parse(`${date}T12:00:00+09:00`) / 1000;
const ci = (date: string, id: string, name: string, cat: { id: string, name: string }, state = "東京都", city = "ダミー市", cc = "JP"): Checkin =>
  ({ createdAt: at(date), timeZoneOffset: 540, venue: { id, name, categories: [{ ...cat, primary: true }], location: { state, city, cc, country: cc === "JP" ? "日本" : "Finland", formattedAddress: [`${city}, ${state}`] } } });
const STATION = { id: "s", name: "Rail Station" }, STATION_JA = { id: "s", name: "鉄道駅" }, CLINIC = { id: "c", name: "医院" }, CAFE = { id: "f", name: "カフェ" };

test("チェックイン: 除外市区町村を外し、同じ場所は 1 日 1 回で数え、医療のカテゴリは名前を出さない", () => {
  const items = [
    ci("2026-01-02", "home-st", "最寄り駅", STATION, "東京都", "サンプル区"),
    ci("2026-01-02", "a", "駅 A", STATION), ci("2026-01-02", "a", "駅 A", STATION),   // 同じ日に 2 回
    ci("2026-01-03", "a", "駅 A", STATION_JA),
    ci("2026-01-04", "k", "クリニック", CLINIC), ci("2026-01-05", "k", "クリニック", CLINIC), ci("2026-01-06", "k", "クリニック", CLINIC),
    ci("2026-02-01", "b", "店 B", CAFE, "東京", "テスト区"),
    ci("2026-03-01", "h", "Helsinki Cafe", CAFE, "Uusimaa", "Helsinki", "FI"),
    ci("2025-12-31", "old", "去年", CAFE),
  ];
  const s = summarizeCheckins(items, { year: 2026, excludes: parseExcludes("サンプル区") });
  assert.equal(s.count, 7);
  assert.equal(s.places, 4);
  assert.deepEqual(s.topVenue, { name: "駅 A", count: 2 }, "いちばん多いのはクリニックだが、医療のカテゴリの名前は出さない");
  assert.deepEqual(s.categories.map((c) => c.name).sort(), ["カフェ", "鉄道駅"], "カテゴリは id でまとめて日本語の名前にし、医療は出さない");
  assert.deepEqual(s.prefectures, [{ name: "東京都", count: 6 }], "「東京」も東京都に数え、市区町村は出さない");
  assert.deepEqual(s.countries, [{ name: "Finland", count: 1 }]);
  assert.equal(s.months[0], 5);
  assert.equal(JSON.stringify(s).includes("サンプル区") || JSON.stringify(s).includes("最寄り駅"), false, "除外した市区町村のものはどこにも出さない");
});

test("都道府県の名前をそろえる", () => {
  assert.equal(prefectureOf("東京"), "東京都");
  assert.equal(prefectureOf("京都"), "京都府");
  assert.equal(prefectureOf("神奈川県"), "神奈川県");
  assert.equal(prefectureOf("Tokyo"), "");
});

test("睡眠: その年の夜だけを 5 分単位で集計する", () => {
  // 2025-12-31 から 4 晩（1 晩目は前の年、3 晩目は記録なし）
  const s = summarizeSleep({ start: "2025-12-31", nights: [[1400, 1800, 400], [1500, 1900, 380], null, [1600, 1980, 361]] }, 2026);
  assert.equal(s.nights, 2);
  assert.equal(s.sleep, 370);
  assert.equal(s.bed, 1550);
  assert.deepEqual(s.latest, { date: "2026-01-03", bed: 1600 });
  assert.deepEqual(s.longest, { date: "2026-01-01", sleep: 380 });
  assert.ok([s.sleep, s.bed, s.wake, ...s.weekdays, ...s.months].every((v) => v === null || v % 5 === 0));
});

test("ライブ: その年の本数と順位、はじめて観たアーティストを数える", () => {
  const live = (date: string, artists: string[], venue = "会場") => ({ title: date, url: "https://example.test", date, artists, venue });
  const s = summarizeLives([live("2024-05-01", ["A"]), live("2024-06-01", ["A"]), live("2024-07-01", ["B"]), live("2026-01-01", ["A", "C"]), live("2026-02-01", ["C"], "別の会場")], 2026);
  assert.equal(s.count, 2);
  assert.equal(s.rank, 2);
  assert.equal(s.total, 5);
  assert.equal(s.newArtists, 1);
  assert.deepEqual(s.topArtist, { name: "C", count: 2 });
  assert.equal(s.venues, 2);
  assert.deepEqual(s.years, [[2024, 3], [2026, 2]]);
});
