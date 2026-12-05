// シール帳（likes.js）の note・credit に書く、Markdown に似た書き方を読む。
// ページ（index.html）と形の確かめ（scripts/check-data.js）の両方が使うので、DOM には触らず木を返すだけにする。
//
// 読む書き方（これ以外はそのままの文字として出す）
//   段落      空行で区切る。段落の中の改行はそのまま改行になる
//   リスト    行頭の "- "。2 字下げるごとに 1 段入れ子になる
//   引用      行頭の "> "
//   画像      1 行に "![説明](likes/〜.webp)" だけ。説明は画像の下に出す
//   リンク    [文字](https://〜)
//   太字      **文字**
//   "\" の次の 1 字は記号として読まずにそのまま出す（\* \[ など）
//
// 返す木
//   ブロック  { type: "p", c: [インライン] } / { type: "ul", items: [{ c: [インライン], ul?: ブロック }] }
//             { type: "quote", c: [ブロック] } / { type: "img", src, alt }
//   インライン 文字列 / { type: "br" } / { type: "b", c: [インライン] } / { type: "a", href, c: [インライン] }
(function (root) {
  const LIST = /^( *)- (.*)$/, QUOTE = /^> ?(.*)$/, IMG = /^!\[([^\]]*)\]\(([^()\s]+)\)$/;

  function parse(src) {
    const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    let para = null, stack = null;   // 書きかけの段落、書きかけのリスト（[{ depth, ul }]）
    const end = () => { para = null; stack = null; };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) { end(); continue; }
      let m;
      if ((m = QUOTE.exec(line))) {
        end();
        const inner = [m[1]];
        while (i + 1 < lines.length && (m = QUOTE.exec(lines[i + 1]))) { inner.push(m[1]); i++; }
        blocks.push({ type: "quote", c: parse(inner.join("\n")) });
      } else if ((m = IMG.exec(line.trim()))) {
        end();
        blocks.push({ type: "img", src: m[2], alt: m[1] });
      } else if ((m = LIST.exec(line))) {
        para = null;
        const depth = Math.floor(m[1].length / 2), item = { c: inline(m[2]) };
        if (!stack) { const ul = { type: "ul", items: [] }; blocks.push(ul); stack = [{ depth, ul }]; }
        while (stack.length > 1 && stack[stack.length - 1].depth > depth) stack.pop();
        const top = stack[stack.length - 1];
        if (depth > top.depth && top.ul.items.length) {
          // 1 段深い（2 段以上下げても 1 段として読む）
          const parent = top.ul.items[top.ul.items.length - 1];
          if (!parent.ul) parent.ul = { type: "ul", items: [] };
          stack.push({ depth, ul: parent.ul });
        }
        stack[stack.length - 1].ul.items.push(item);
      } else if (stack && /^ {2,}\S/.test(line)) {
        // 字下げした続きの行は、直前の項目の中の改行
        const items = stack[stack.length - 1].ul.items;
        items[items.length - 1].c.push({ type: "br" }, ...inline(line.trim()));
      } else {
        stack = null;
        if (para) para.c.push({ type: "br" }, ...inline(line));
        else { para = { type: "p", c: inline(line) }; blocks.push(para); }
      }
    }
    return blocks;
  }

  // 1 行ぶんの文字を、太字・リンクと文字列に分ける
  function inline(s) {
    const out = [];
    let text = "";
    const flush = () => { if (text) { out.push(text); text = ""; } };
    for (let i = 0; i < s.length;) {
      const ch = s[i];
      if (ch === "\\" && i + 1 < s.length) { text += s[i + 1]; i += 2; continue; }
      if (ch === "*" && s[i + 1] === "*") {
        const close = findClose(s, i + 2, "**");
        if (close > i + 2) { flush(); out.push({ type: "b", c: inline(s.slice(i + 2, close)) }); i = close + 2; continue; }
      }
      if (ch === "[") {
        const close = findClose(s, i + 1, "]");
        const m = close > i + 1 && /^\(([^()\s]+)\)/.exec(s.slice(close + 1));
        if (m) { flush(); out.push({ type: "a", href: m[1], c: inline(s.slice(i + 1, close)) }); i = close + 1 + m[0].length; continue; }
      }
      text += ch; i++;
    }
    flush();
    return out;
  }
  // from から先で、"\" で消されていない最初の mark の位置（なければ -1）
  function findClose(s, from, mark) {
    for (let i = from; i < s.length; i++) {
      if (s[i] === "\\") { i++; continue; }
      if (s.startsWith(mark, i)) return i;
    }
    return -1;
  }

  // 木の中のリンク先と画像を集める（形の確かめ用）
  function refs(blocks) {
    const links = [], images = [];
    const inl = (c) => c.forEach((n) => { if (n.type === "a") links.push(n.href); if (n.c) inl(n.c); });
    const walk = (bs) => bs.forEach((b) => {
      if (b.type === "img") images.push(b.src);
      else if (b.type === "p") inl(b.c);
      else if (b.type === "quote") walk(b.c);
      else if (b.type === "ul") b.items.forEach((it) => { inl(it.c); if (it.ul) walk([it.ul]); });
    });
    walk(blocks);
    return { links, images };
  }

  const MD = { parse, refs };
  if (typeof module === "object" && module.exports) module.exports = MD;
  else root.MD = MD;
})(this);
