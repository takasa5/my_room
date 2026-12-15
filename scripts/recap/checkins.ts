// 年間まとめのチェックイン（Swarm）を recap/<年>/checkins.js に書く。
// 公開リポジトリに載るので、出すのは summarize.ts の summarizeCheckins が作る数字だけ（市区町村ごとの数・緯度経度・時刻は出さない）。
// CHECKINS_EXCLUDE_PLACES の市区町村は数えない（書き方は scripts/checkins/exclude.ts）。取った中身はログに出さない。
//   使い方: FOURSQUARE_TOKEN=… CHECKINS_EXCLUDE_PLACES=… node scripts/recap/checkins.ts [年]
import { PAGE, fetchPage } from "../checkins/api.ts";
import { parseExcludes } from "../checkins/exclude.ts";
import { summarizeCheckins } from "./summarize.ts";
import { writeRecap, yearArg } from "./write.ts";

const year = yearArg(process.argv[2]);
const JST = 9 * 3600;
const range = { afterTimestamp: Date.UTC(year, 0, 1) / 1000 - JST - 86400, beforeTimestamp: Date.UTC(year + 1, 0, 1) / 1000 - JST + 86400 };   // 前後 1 日広く取り、日付は場所の時刻で決める
const excludes = parseExcludes(process.env.CHECKINS_EXCLUDE_PLACES);
if (!excludes.length) throw new Error("CHECKINS_EXCLUDE_PLACES が空（年間まとめでは必ず除外する）");

const items: Json[] = [];
for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
  const page = await fetchPage(offset, range);
  items.push(...page);
  if (page.length < PAGE) break;
}

const out = summarizeCheckins(items, { year, excludes });
writeRecap(year, "checkins", "scripts/recap/checkins.ts", out);
console.log(`${year} 年のチェックインを集計して recap/${year}/checkins.js に書いた`);
