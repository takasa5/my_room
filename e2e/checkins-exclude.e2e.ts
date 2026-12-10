// scripts/checkins/exclude.ts（チェックインを市区町村で除外する判定）を Node で確かめる。ブラウザは使わない。
// 本物の除外先はリポジトリに書かないので、ここでは架空の地名だけを使う
import test from "node:test";
import assert from "node:assert/strict";

const load = () => import("../scripts/checkins/exclude.ts");
const loc = (state: string, city: string, lines: string[]) => ({ cc: "JP", state, city, formattedAddress: lines });
const sample = loc("架空県", "架空", ["サンプル区1-2-3", "サンプル区, 架空県", "000-0000", "日本"]);
const other = loc("仮想都", "仮想", ["ダミー市4-5", "ダミー市, 仮想都", "日本"]);

test("checkins-exclude: 改行・カンマ・読点で区切れ、空の項目は無視する", async () => {
  const { parseExcludes } = await load();
  assert.deepEqual(parseExcludes("サンプル区,ダミー市\n 架空県  サンプル区 、\n\n"), [["サンプル区"], ["ダミー市"], ["架空県", "サンプル区"]]);
  assert.deepEqual(parseExcludes(""), []);
  assert.deepEqual(parseExcludes(undefined), []);
});

test("checkins-exclude: 住所に市区町村が含まれていれば除外し、空白区切りは全部を含むものだけ除外する", async () => {
  const { parseExcludes, isExcluded } = await load();
  assert.equal(isExcluded(sample, parseExcludes("サンプル区")), true);
  assert.equal(isExcluded(other, parseExcludes("サンプル区")), false);
  assert.equal(isExcluded(other, parseExcludes("サンプル区,ダミー市")), true);
  assert.equal(isExcluded(sample, parseExcludes("仮想都 サンプル区")), false);
  assert.equal(isExcluded(sample, parseExcludes("架空県 サンプル区")), true);
  assert.equal(isExcluded(sample, []), false);
  assert.equal(isExcluded(undefined, parseExcludes("サンプル区")), false);
});

test("checkins-exclude: 全角・半角と大文字・小文字は区別しない", async () => {
  const { parseExcludes, isExcluded } = await load();
  const en = { cc: "JP", city: "Sample", formattedAddress: ["1-2-3 Sample", "Kaku"] };
  assert.equal(isExcluded(en, parseExcludes("ｓａｍｐｌｅ")), true);
  assert.equal(isExcluded({ address: "サンプル区１－２" }, parseExcludes("ｻﾝﾌﾟﾙ区")), true);
});
