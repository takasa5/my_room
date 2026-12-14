// CLAUDE.md に書いてある「A を変えたら B も揃える」約束のうち、機械で確かめられるもの
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { FILES, sourceOf } from "../scripts/build-site.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const updateData = read(".github/workflows/update-data.yml");
const autoFix = read(".github/workflows/auto-fix-update-data.yml");

// update-data.yml の matrix（name・file・run の 3 行ずつ）
const matrix = [...updateData.matchAll(/- name: (.+)\n\s+file: (.+)\n\s+run: (.+)/g)]
  .map(([, name, file, run]) => ({ name, file, run: run.trim() }));
// 取得スクリプト。scripts/fetch/ は自動修正が直してよいもの、scripts/checkins/fetch.ts は人だけが直すもの
const fetchScripts = [
  ...readdirSync(new URL("../scripts/fetch/", import.meta.url)).map((f) => `scripts/fetch/${f}`),
  "scripts/checkins/fetch.ts",
];

test("update-data.yml の matrix が読める", () => {
  assert.ok(matrix.length > 0, "matrix の書き方が変わった？（このテストの読み方も直す）");
});

test("取得スクリプトは、どれも update-data.yml で毎日動かす", () => {
  for (const f of fetchScripts) {
    assert.ok(matrix.some((m) => m.run.startsWith(`node ${f} `) || m.run === `node ${f}`), `${f} が update-data.yml の matrix にない`);
  }
});

test("取得したファイルは、生成物の印が付き、公開物（build-site.ts の FILES）に入っている", () => {
  for (const { file, run } of matrix) {
    const script = run.split(" ")[1];
    assert.equal(read(file).split("\n")[0], `// ${script} が生成。手で編集しない。`, `${file} の 1 行目`);
    assert.ok(FILES.includes(file), `${file} が scripts/build-site.ts の FILES にない`);
  }
});

test("auto-fix が試す取得コマンドは、update-data.yml の matrix と引数まで同じ", () => {
  const runs = new Set(matrix.map((m) => m.run));
  const used = [...autoFix.matchAll(/node scripts\/(?:fetch\/\w+|checkins\/fetch)\.ts[^)`|\n]*/g)].map(([cmd]) => cmd.trim().replace(/、$/, ""));
  assert.ok(used.length > 0, "auto-fix-update-data.yml から取得コマンドが読めない");
  for (const cmd of used) assert.ok(runs.has(cmd), `auto-fix-update-data.yml の「${cmd}」が update-data.yml の matrix にない（verify・diagnose の取得コマンドは matrix と引数まで揃える）`);
});

test("自動修正が差分を取るのも当てるのも scripts/fetch/ だけで、scripts/checkins/ は含めない", () => {
  assert.match(autoFix, /git diff -- scripts\/fetch\/ > /, "auto-fix-update-data.yml の Save patch が scripts/fetch/ の差分を取っていない");
  assert.ok(read("scripts/auto-fix/apply-patch.sh").includes("grep -vxE 'scripts/fetch/[a-z]+\\.ts'"), "apply-patch.sh が scripts/fetch/ のファイルだけを許していない");
  assert.doesNotMatch(autoFix, /node scripts\/checkins\//, "自動修正の Claude に scripts/checkins/ を動かさせない（Secret が要り、公開してよい範囲を決める所）");
});

test("auto-fix の peek.ts が繋ぐ先と、サンドボックスが通す先が同じ", () => {
  const list = (s: string) => [...s.matchAll(/"([^"]+)"/g)].map(([, h]) => h).sort();
  const hosts = read("scripts/auto-fix/peek.ts").match(/const HOSTS = new Set\(\[(.*?)\]\)/)?.[1];
  const domains = autoFix.match(/"allowedDomains": \[(.*?)\]/)?.[1];
  assert.ok(hosts && domains, "HOSTS か allowedDomains が読めない");
  assert.deepEqual(list(hosts), list(domains), "scripts/auto-fix/peek.ts の HOSTS と auto-fix-update-data.yml の allowedDomains を揃える（取得先を増やしたら両方に足す）");
});

test("手元用の集計（scripts/recap/checkins-review.ts）は、どの workflow でも動かさない", () => {
  // 生の場所の一覧を書き出すので、Actions で動かすと成果物やログから漏れうる
  for (const f of readdirSync(new URL("../.github/workflows/", import.meta.url))) {
    assert.doesNotMatch(read(`.github/workflows/${f}`), /checkins-review/, `${f} が scripts/recap/checkins-review.ts を動かしている（手元だけで動かす）`);
  }
});

test("フォントは自前で配信し、Google Fonts を読まない", () => {
  for (const file of FILES.filter((f) => /\.(html|js|css)$/.test(f))) {
    assert.doesNotMatch(read(sourceOf(file)), /fonts\.(googleapis|gstatic)\.com/, `${file} が Google Fonts を読んでいる（フォントは fonts/ から自前で配信する）`);
  }
});
