// 年間まとめのデータを recap/<年>/<名前>.js に書く。ページ（recap.html）は window.RECAP.<名前> として読む。
import { mkdirSync, writeFileSync } from "node:fs";

export function writeRecap(year: number, name: string, script: string, data: unknown) {
  const dir = new URL(`../../recap/${year}/`, import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(`${name}.js`, dir),
    `// ${script} が生成。手で編集しない。\n` +
    `(window.RECAP ??= {}).${name} = ${JSON.stringify(data, null, 2)};\n`);
}

// 引数の年（既定は今年。日本時間）
export const yearArg = (arg: string | undefined) => Number(arg) || new Date(Date.now() + 9 * 3600e3).getUTCFullYear();
