// md.ts（シール帳の本文の書き方）を Node で確かめる。ブラウザは使わない。
// 書き方の分岐はここで網羅し、ブラウザで出るかは smoke.e2e.ts のシール帳の 1 本で代表して確かめる。
// e2e/ に置くのは、CI の e2e ジョブ（npm run e2e）で一緒に動かすため
import test from "node:test";
import assert from "node:assert/strict";
import * as MD from "../md.ts";
import type { Inline } from "../md.ts";

const p = (...c: Inline[]) => ({ type: "p", c });
const br = { type: "br" } as const;

test("md: 段落は空行で分かれ、段落の中の改行はそのまま改行になる", () => {
  assert.deepEqual(MD.parse("一行目\n二行目\n\n次の段落"), [p("一行目", br, "二行目"), p("次の段落")]);
  assert.deepEqual(MD.parse(""), []);
  assert.deepEqual(MD.parse("a\r\n\r\nb"), [p("a"), p("b")]);
});

test("md: リンクと太字。閉じていない記号や \\ を付けた記号はそのまま出す", () => {
  assert.deepEqual(MD.parse("[江ノ島小屋](http://example.com/)の**魚イス**"), [p(
    { type: "a", href: "http://example.com/", c: ["江ノ島小屋"] }, "の", { type: "b", c: ["魚イス"] }
  )]);
  assert.deepEqual(MD.parse("[**太字**のリンク](https://a.example/x)"), [p({ type: "a", href: "https://a.example/x", c: [{ type: "b", c: ["太字"] }, "のリンク"] })]);
  assert.deepEqual(MD.parse("[閉じない](https://a.example"), [p("[閉じない](https://a.example")]);
  assert.deepEqual(MD.parse("[空白のある先](a b)"), [p("[空白のある先](a b)")]);
  assert.deepEqual(MD.parse("**閉じない"), [p("**閉じない")]);
  assert.deepEqual(MD.parse("\\*\\*そのまま\\*\\* \\[x](y)"), [p("**そのまま** [x](y)")]);
});

test("md: リストは 2 字下げで入れ子になり、字下げした続きの行は項目の中の改行になる", () => {
  assert.deepEqual(MD.parse("前置き\n- a\n  続き\n- b\n  - b1\n    - b11\n- c\n後書き"), [
    p("前置き"),
    { type: "ul", items: [
      { c: ["a", br, "続き"] },
      { c: ["b"], ul: { type: "ul", items: [{ c: ["b1"], ul: { type: "ul", items: [{ c: ["b11"] }] } }] } },
      { c: ["c"] }
    ] },
    p("後書き")
  ]);
  // 1 つ目から字下げしていても、深く下げすぎても、1 段として読む
  assert.deepEqual(MD.parse("  - a\n      - a1"), [{ type: "ul", items: [{ c: ["a"], ul: { type: "ul", items: [{ c: ["a1"] }] } }] }]);
  // 空行を挟むと別のリスト
  assert.equal(MD.parse("- a\n\n- b").length, 2);
});

test("md: 引用と画像", () => {
  assert.deepEqual(MD.parse("> 引用の\n> 続き\n本文"), [{ type: "quote", c: [p("引用の", br, "続き")] }, p("本文")]);
  assert.deepEqual(MD.parse("![説明](likes/a.webp)"), [{ type: "img", src: "likes/a.webp", alt: "説明" }]);
  // 行の途中の画像は画像にしない（リンクとして読む）
  assert.deepEqual(MD.parse("文 ![説明](likes/a.webp)"), [p("文 !", { type: "a", href: "likes/a.webp", c: ["説明"] })]);
});

test("md: refs は入れ子の中のリンクと画像も集める", () => {
  const src = "[a](https://a.example)\n\n- [b](https://b.example)\n  - **[c](https://c.example)**\n\n> [d](https://d.example)\n\n![](likes/x.webp)";
  assert.deepEqual(MD.refs(MD.parse(src)), {
    links: ["https://a.example", "https://b.example", "https://c.example", "https://d.example"],
    images: ["likes/x.webp"]
  });
});
