import tseslint from "typescript-eslint";
import noLogFetched from "./eslint-rules/no-log-fetched.mjs";

const local = { rules: { "no-log-fetched": noLogFetched } };

export default [
  {
    // 取った中身をログに出さない（CLAUDE.md の sleep.js・checkins.js の約束）
    files: ["scripts/fetch/sleep.ts", "scripts/checkins/*.ts", "scripts/recap/*.ts"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", parser: tseslint.parser },
    plugins: { local },
    // days・weeks・start・year は引数と今日の日付から決まる期間で、file は書き出す先の名前。どれも取った中身ではない
    rules: { "local/no-log-fetched": ["error", { identifiers: ["days", "weeks", "start", "year", "file"] }] },
  },
];
