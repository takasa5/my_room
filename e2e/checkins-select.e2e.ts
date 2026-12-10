// scripts/checkins/select.ts（checkins.js に入れるチェックインを選ぶ）を Node で確かめる。ブラウザは使わない。
// 本物の除外先はリポジトリに書かないので、ここでは架空の地名だけを使う
import test from "node:test";
import assert from "node:assert/strict";

const load = () => import("../scripts/checkins/select.ts");
const now = 1_800_000_000, day = 86400;
const here = { location: { cc: "JP", state: "仮想都", formattedAddress: ["ダミー市, 仮想都"] } };
const home = { location: { cc: "JP", state: "架空県", formattedAddress: ["サンプル区, 架空県"] } };
const ci = (id: string, daysAgo: number, photo: boolean, venue = here) =>
  ({ id, createdAt: now - daysAgo * day, venue, photos: { items: photo ? [{}] : [] } });

test("checkins-select: 件数は直近の日数だけ数え、写真付きは期間に関係なく新しいものから max 件", async () => {
  const { selectCheckins } = await load();
  const items = [ci("a", 1, false), ci("b", 2, true), ci("c", 10, true), ci("d", 30, true), ci("e", 20, true), ci("f", 40, false)];
  const { recent, shown } = selectCheckins(items, { now, days: 7, max: 3, excludes: [] });
  assert.equal(recent.length, 2);
  assert.deepEqual(shown.map((c) => c.id), ["b", "c", "e"]);
});

test("checkins-select: 直近に動きがなくても、写真付きの最新のものを出す", async () => {
  const { selectCheckins } = await load();
  const { recent, shown } = selectCheckins([ci("a", 50, true), ci("b", 9, true)], { now, days: 7, max: 6, excludes: [] });
  assert.equal(recent.length, 0);
  assert.deepEqual(shown.map((c) => c.id), ["b", "a"]);
});

test("checkins-select: 除外した市区町村のものは、件数にも写真にも入れない", async () => {
  const { selectCheckins } = await load();
  const items = [ci("a", 1, true, home), ci("b", 2, true), ci("c", 20, true, home)];
  const { recent, shown } = selectCheckins(items, { now, days: 7, max: 6, excludes: [["サンプル区"]] });
  assert.equal(recent.length, 1);
  assert.deepEqual(shown.map((c) => c.id), ["b"]);
});
