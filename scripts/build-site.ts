// 公開するファイルだけを 1 つのディレクトリに集める。デプロイ（.github/workflows/deploy.yml）と E2E の両方がこれを使う。
// ページが読むファイル（OGP の画像も含む）を増やしたら FILES に足す。足し忘れると E2E が失敗する。
// あわせて、部屋の絵をここで描いておく（ブラウザで毎回レイトレースしないように）。
//   * 部屋の絵: 公開する index.html の <!-- room-art --> を、画面幅ごとの <template class="room-art"> に置き換える
//   * 一覧の寄りの AA: 画面幅・小物ごとに art/<文字数>/<小物の id>.html に書く（見えてきたカードの分だけ読む）
// どちらも scene.ts の採用中の版（Scene.DEFAULT_STYLE）。?style= で別の版を選んだときは、ページがその場で描く。
//   node scripts/build-site.ts [出力先（既定は _site）]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as Scene from "../scene.ts";

// ページのスクリプトは TypeScript で書き、公開するときに型を取り除いて .js にする（import の .ts も .js に書き換える）
const SCRIPTS = ["app.js", "scene.js", "md.js", "recap.js"];

const FILES = [
  "index.html", "data.js", "filmarks.js", "github.js", "posts.js", "diary.js", "sleep.js", "lives.js", "checkins.js", "likes.js", "likes-layout.js", "md.js", "scene.js", "app.js", "social-preview.png",
  "fonts/JetBrainsMono-latin.woff2", "fonts/OFL.txt",
  // シール帳の画像とライセンス（likes/ の中は全部。使っていない画像は scripts/check-data.ts がエラーにする）
  ...fs.readdirSync(path.join(import.meta.dirname, "..", "likes")).sort().map((f) => `likes/${f}`),
  // 年間まとめ（recap.html が recap/<年>/*.js を読む。中身は scripts/recap/*.ts が作る）
  "recap.html", "recap.js",
  ...(fs.existsSync(path.join(import.meta.dirname, "..", "recap"))
    ? fs.readdirSync(path.join(import.meta.dirname, "..", "recap"), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".js")).sort().map((f) => `recap/${f}`)
    : []),
];

// 描いておく画面幅。index.html は上から順に data-media に合う最初のものを使う（data-media がなければ常に合う）
const VARIANTS = [
  { cols: Scene.NARROW.cols, media: `not all and (min-width: ${Scene.NARROW.width}px)` },
  { cols: Scene.STYLES[Scene.DEFAULT_STYLE].cols, media: null }
];

// 公開するファイルの、リポジトリでの元のファイル
const sourceOf = (f: string) => (SCRIPTS.includes(f) ? f.replace(/\.js$/, ".ts") : f);

function toJs(source: string, fileName: string) {
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: fileName.replace(/\.js$/, ".ts"),
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext, rewriteRelativeImportExtensions: true, verbatimModuleSyntax: true },
  });
  if (diagnostics?.length) throw new Error(`${fileName}: ${ts.flattenDiagnosticMessageText(diagnostics[0].messageText, "\n")}`);
  return outputText;
}

async function buildSite(outDir: string) {
  const root = path.join(import.meta.dirname, "..");
  fs.rmSync(outDir, { recursive: true, force: true });
  for (const f of FILES) {
    fs.mkdirSync(path.dirname(path.join(outDir, f)), { recursive: true });
    if (SCRIPTS.includes(f)) fs.writeFileSync(path.join(outDir, f), toJs(fs.readFileSync(path.join(root, sourceOf(f)), "utf8"), f));
    else fs.copyFileSync(path.join(root, f), path.join(outDir, f));
  }

  const sandbox = { window: {} as Record<string, any> };
  vm.runInNewContext(fs.readFileSync(path.join(root, "data.js"), "utf8"), sandbox, { filename: "data.js" });
  const items = sandbox.window.ROOM_DATA.items;

  const templates: string[] = [];
  for (const v of VARIANTS) {
    const art = await Scene.prerender(items, v.cols);
    const media = v.media ? ` data-media="${v.media}"` : "";
    templates.push(`<template class="room-art" data-style="${Scene.DEFAULT_STYLE}" data-cols="${art.cols}" data-rows="${art.rows}" data-cell="${Scene.CELL_ASPECT}"${media}>${art.html}</template>`);
    const dir = path.join(outDir, "art", String(art.cols));
    fs.mkdirSync(dir, { recursive: true });
    for (const [id, crop] of Object.entries(art.crops)) fs.writeFileSync(path.join(dir, `${id}.html`), crop);
  }

  const indexPath = path.join(outDir, "index.html");
  const html = fs.readFileSync(indexPath, "utf8");
  const MARK = "<!-- room-art -->";
  if (html.split(MARK).length !== 2) throw new Error(`index.html に ${MARK} がちょうど 1 つない`);
  fs.writeFileSync(indexPath, html.replace(MARK, () => templates.join("\n")));

  // 年間まとめのページに、年ごとにあるファイルの名前を入れる（ないファイルを読みに行って 404 を出さないように）
  const recapFiles: Record<string, string[]> = {};
  for (const f of FILES.filter((f) => f.startsWith("recap/"))) {
    const [, year, file] = f.split("/");
    (recapFiles[year] ??= []).push(file.replace(/\.js$/, ""));
  }
  const recapPath = path.join(outDir, "recap.html");
  const RECAP_MARK = "<!-- recap-files -->";
  const recapHtml = fs.readFileSync(recapPath, "utf8");
  if (recapHtml.split(RECAP_MARK).length !== 2) throw new Error(`recap.html に ${RECAP_MARK} がちょうど 1 つない`);
  fs.writeFileSync(recapPath, recapHtml.replace(RECAP_MARK, () => `<script>window.RECAP_FILES ??= ${JSON.stringify(recapFiles)};</script>`));
  return outDir;
}

export { FILES, sourceOf, buildSite };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] || "_site");
  buildSite(out).then(() => console.log(`${FILES.length} 件と、描いておいた部屋の絵を ${out} に置いた: ${FILES.join(", ")}`))
    .catch((e) => { console.error(e); process.exit(1); });
}
