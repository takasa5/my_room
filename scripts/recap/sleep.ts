// 年間まとめの睡眠を recap/<年>/sleep.js に書く。scripts/fetch/sleep.ts で 54 週分（sleep.js と同じ形）を一時ファイルに取り、その年の夜を集計する。
// 出すのは summarize.ts の summarizeSleep が作る平均などの数字だけ（5 分単位）。取った中身はログに出さない。
//   使い方: GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… GOOGLE_HEALTH_REFRESH_TOKEN=… node scripts/recap/sleep.ts [年] [取ってあるファイル]
//   2 つ目を渡すと取りに行かずにそれを使う
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { summarizeSleep } from "./summarize.ts";
import { writeRecap, yearArg } from "./write.ts";

const year = yearArg(process.argv[2]);
let src = process.argv[3];
if (!src) {
  src = path.join(mkdtempSync(path.join(tmpdir(), "recap-")), "sleep.js");
  execFileSync(process.execPath, [new URL("../fetch/sleep.ts", import.meta.url).pathname, "54", src], { stdio: "inherit" });
}
const sandbox = { window: {} as Record<string, any> };
vm.runInNewContext(readFileSync(src, "utf8"), sandbox);

const out = summarizeSleep(sandbox.window.SLEEP, year);
writeRecap(year, "sleep", "scripts/recap/sleep.ts", out);
console.log(`${year} 年の睡眠を集計して recap/${year}/sleep.js に書いた`);
