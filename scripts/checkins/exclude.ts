// 指定した市区町村でのチェックインを checkins.js に出さないための判定。fetch.ts が使う。
// 除外する市区町村は、住んでいる場所の手がかりになるので、リポジトリには書かない。
// 環境変数 CHECKINS_EXCLUDE_PLACES（Actions では同じ名前の Secret）で渡す。
//   - 1 件ごとに改行かカンマ（, 、）で区切る。例: "サンプル区,ダミー市"
//   - 同じ名前の区がほかの都道府県にもあって絞りたいときは、空白で区切って並べる（全部を含むものだけ除外する）。例: "架空県 サンプル区"
//   - 住所の文字列（市区町村・住所・formattedAddress）に含まれていれば除外する。漏らさないほうに倒すため、部分一致にしている
//   - 全角・半角と英字の大文字・小文字は区別しない。住所が英語で返ってくることに備えるなら、英語の名前も並べる（例: "サンプル区,Sample"）
// 中身も、何件除外したかも、ログには出さない。

// 環境変数の値を、除外の条件（それぞれ「全部含むべき語」の配列）にする
export function parseExcludes(value = "") {
  return value.split(/[\n,、，]/)
    .map((entry) => norm(entry).split(/\s+/).filter(Boolean))
    .filter((words) => words.length);
}

// venue.location が条件のどれかに当たるか
// Foursquare の venue.location のうち、ここで見るもの
export type Location = { state?: string, city?: string, address?: string, formattedAddress?: string[], cc?: string, country?: string };

export function isExcluded(loc: Location = {}, excludes: string[][] = []) {
  if (!excludes.length) return false;
  const text = [loc.state, loc.city, loc.address, ...(loc.formattedAddress || [])]
    .filter((s) => typeof s === "string").map((s) => norm(s).replace(/\s+/g, "")).join("\n");
  return excludes.some((words) => words.every((w) => text.includes(w)));
}

const norm = (s: string) => s.normalize("NFKC").toLowerCase().trim();
