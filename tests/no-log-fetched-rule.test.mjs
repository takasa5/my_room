// eslint-rules/no-log-fetched.mjs が、取った中身をログに出すコードを止め、件数やステータスだけなら通すか
import { test } from "node:test";
import { RuleTester } from "eslint";
import rule from "../eslint-rules/no-log-fetched.mjs";

const tester = new RuleTester({ languageOptions: { ecmaVersion: "latest", sourceType: "module" } });
const options = [{ identifiers: ["days"] }];
const leak = [{ messageId: "leak" }];

test("no-log-fetched", () => {
  tester.run("no-log-fetched", rule, {
    valid: [
      { code: 'console.log("書いた");', options },
      { code: "console.log(`直近 ${days} 日の ${items.length} 件`);", options },
      { code: "console.log(`${items.filter(Boolean).length} 件`);", options },
      { code: 'throw new Error(`HTTP ${res.status} ${(await res.json()).meta?.errorType ?? ""}`.trim());', options },
      { code: "send(body);", options },
    ],
    invalid: [
      { code: "console.log(body);", options, errors: leak },
      { code: "console.warn(`取れた: ${JSON.stringify(items)}`);", options, errors: leak },
      { code: "throw new Error(`返事: ${await res.text()}`);", options, errors: leak },
      { code: "throw new TypeError(place.name);", options, errors: leak },
      { code: "process.stderr.write(venue);", options, errors: leak },
      { code: "console.log(`${start}`);", options, errors: leak },
    ],
  });
});
