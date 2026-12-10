import noLogFetched from "./eslint-rules/no-log-fetched.mjs";

const local = { rules: { "no-log-fetched": noLogFetched } };

export default [
  {
    // 取った中身をログに出さない（CLAUDE.md の sleep.js・checkins.js の約束）
    files: ["scripts/fetch-sleep.mjs", "scripts/fetch-checkins.mjs", "scripts/checkins-exclude.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    plugins: { local },
    // days・weeks・start は引数と今日の日付から決まる期間で、取った中身ではない
    rules: { "local/no-log-fetched": ["error", { identifiers: ["days", "weeks", "start"] }] },
  },
];
