// 年間まとめの睡眠を recap/<年>/sleep.js に書く。scripts/fetch/sleep.ts で 1 年分以上を取ったファイル（sleep.js と同じ形）を集計する。
// 出すのは summarize.ts の summarizeSleep が作る平均などの数字だけ（5 分単位）。取った中身はログに出さない。
//   使い方: node scripts/fetch/sleep.ts 54 /tmp/sleep-year.js && node scripts/recap/sleep.ts [年] /tmp/sleep-year.js
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { summarizeSleep } from "./summarize.ts";
import { writeRecap, yearArg } from "./write.ts";

const year = yearArg(process.argv[2]);
const src = process.argv[3];
if (!src) throw new Error("scripts/fetch/sleep.ts で書いたファイルを 2 つ目の引数に渡す");
const sandbox = { window: {} as Record<string, any> };
vm.runInNewContext(readFileSync(src, "utf8"), sandbox);

const out = summarizeSleep(sandbox.window.SLEEP, year);
writeRecap(year, "sleep", "scripts/recap/sleep.ts", out);
console.log(`${year} 年の睡眠を集計して recap/${year}/sleep.js に書いた`);
