// 画面と操作。index.html が type="module" で読む（モジュールは defer と同じく、上に並べた data.js などを読み終えてから動く）
import * as Scene from "./scene.ts";
import * as MD from "./md.ts";

// DOMContentLoaded は defer の script とモジュールを全部動かしたあとに来る
document.addEventListener("DOMContentLoaded", async function () {
  const data = window.ROOM_DATA;
  const items: Record<string, any> = data.items;
  const pre = document.getElementById("room")!;
  const panel = (document.getElementById("panel") as HTMLDialogElement);
  // イベントが起きた要素から selector に合う一番近い要素を探す（要素でないところで起きたときは null）
  const closestOf = (e: Event, selector: string): HTMLElement | null => (e.target instanceof Element ? (e.target.closest(selector) as HTMLElement | null) : null);

  // 文字変換のスタイル（scene.ts の STYLES。?style=B のように切り替え可）
  const STYLE_KEY = new URLSearchParams(location.search).get("style") || Scene.DEFAULT_STYLE;
  const STYLE = Scene.STYLES[STYLE_KEY] || Scene.STYLES[Scene.DEFAULT_STYLE];
  // ビルドで描いておいた絵が入っていればそれを使う（入れたのは #room のすぐ後の script）。
  // 無ければ画面幅に応じて解像度（文字数）を決め、ここで描く
  const prebuilt = !!pre.dataset.cols;
  const COLS = prebuilt ? Number(pre.dataset.cols) : Scene.colsFor(STYLE, window.innerWidth);
  const ROWS = Scene.rowsFor(COLS);
  const CELL_ASPECT = Scene.CELL_ASPECT;
  if (!prebuilt) {
    pre.style.setProperty("--cols", String(COLS));
    pre.style.setProperty("--rows", String(ROWS));
    pre.style.setProperty("--cell", String(CELL_ASPECT));
  }

  let hot: string | null = null;

  // ---- 文字サイズ: 大きさは CSS が --advance（1 文字の幅 / font-size）から決める。フォントを読んだら実測で入れ直す ----
  function measure() {
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font:100px 'JetBrains Mono', ui-monospace, Menlo, monospace";
    probe.textContent = "@".repeat(100);
    document.body.append(probe);
    document.documentElement.style.setProperty("--advance", String(probe.getBoundingClientRect().width / 100 / 100));
    probe.remove();
  }
  const rowHTML = (sc: Json, y: Json) => Scene.rowHTML(sc, y, items);

  // 小物ごとの <span> 一覧（描き終わってから作る）
  let spansById: Record<string, HTMLElement[]> = {};
  function indexSpans() {
    spansById = {};
    for (const el of (pre.querySelectorAll("span[data-id]") as NodeListOf<HTMLElement>)) (spansById[el.dataset.id!] ||= []).push(el);
  }
  const spansOf = (id: string) => spansById[id] || [];

  // 押したときの揺れ。Web Animations で transform だけを動かす（レイアウトを触らない）
  const PUSH = [
    { transform: "translateX(0)" },
    { transform: "translateX(.9ch)", offset: 0.3 },
    { transform: "translateX(-.4ch)", offset: 0.6 },
    { transform: "translateX(0)" }
  ];
  // 揺れ始めてからパネルを開くまでの待ち時間（ms）。0 で揺れと同時
  const PANEL_DELAY = 0;
  function pushAnim(id: string) {
    for (const el of spansOf(id)) el.animate(PUSH, { duration: 320, easing: "ease-out" });
  }

  // ---- 操作 ---------------------------------------------------------

  function setHot(id: string | null) {
    if (hot === id) return;
    if (hot) spansOf(hot).forEach((el) => el.classList.remove("hot"));
    hot = id;
    if (id) spansOf(id).forEach((el) => el.classList.add("hot"));
    pre.classList.toggle("hovering", !!id);
  }
  // ---- 開いているパネルを URL（?item=<id>）に載せる ----------------------
  // 開くと履歴を 1 つ積むので、ブラウザの戻るで閉じ、進むでまた開く。URL を共有すればそのパネルが開いた状態で始まる
  const ITEM_PARAM = "item";
  const itemInURL = () => { const id = new URLSearchParams(location.search).get(ITEM_PARAM); return id && Object.hasOwn(items, id) ? id : null; };
  function urlWith(id: string | null) {
    const u = new URL(location.href);
    if (id) u.searchParams.set(ITEM_PARAM, id); else u.searchParams.delete(ITEM_PARAM);
    return u.pathname + u.search + u.hash;
  }
  let closingByHistory = false;              // 戻るで閉じるときは、閉じた後に履歴を触らない
  panel.addEventListener("close", () => {
    if (closingByHistory) { closingByHistory = false; return; }
    if (!itemInURL()) return;
    // このページで開いたなら戻る（開く前の履歴に戻す）。URL から開いて始まったなら、戻るとページを離れるので書き換える
    if (history.state && history.state.panel) history.back();
    else history.replaceState(null, "", urlWith(null));
  });
  window.addEventListener("popstate", () => {
    const id = itemInURL();
    if (id) { if (!panel.open) open(id, { fromHistory: true }); }
    else if (panel.open) { closingByHistory = true; panel.close(); }
  });

  // ---- 計測（GoatCounter） --------------------------------------------------
  // count.js は async で、読めないこともある（ブロッカー、通信の失敗）。そのときは数えずに何もしない
  const track = (vars: Json) => { const gc = window.goatcounter; if (gc && typeof gc.count === "function") gc.count(vars); };
  // 外へのリンク（Notion など）を押したら、行き先の URL をイベントとして数える。中クリックで開いたときも
  const trackLink = (e: MouseEvent) => {
    const a = closestOf(e, "a[href]");
    if (!a || (e.type === "auxclick" && e.button !== 1)) return;
    const url = new URL((a as HTMLAnchorElement).href, location.href);
    if (url.origin === location.origin) return;
    track({ path: url.href, title: a.textContent.trim() || a.getAttribute("aria-label") || url.hostname, event: true });
  };
  document.addEventListener("click", trackLink);
  document.addEventListener("auxclick", trackLink);

  function open(id: string, { fromHistory = false } = {}) {
    const it = items[id];
    // 押して開いたときは ?item=<id> の閲覧として数える（URL から来たときは読み込みで数えているので、戻る・進むは数えない）
    if (!fromHistory) track({ path: urlWith(id), title: it.title });
    if (!fromHistory && itemInURL() !== id) history.pushState({ panel: id }, "", urlWith(id));
    pushAnim(id);
    setTimeout(() => {
      document.getElementById("panel-title")!.textContent = it.title;
      document.getElementById("panel-links")!.replaceChildren(...(it.links || []).map((l: Json) => {
        const li = document.createElement("li"), a = document.createElement("a");
        a.href = l.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = l.label;
        li.append(a); return li;
      }));
      const extra = document.getElementById("panel-extra")!;
      extra.replaceChildren();
      const di = it.diary && window.DIARY;        // diary.js が無い・空なら何も出さない
      const li = it.lives && window.LIVES;        // lives.js が無い・空なら何も出さない
      const hasLives = !!(li && li.total);
      const lk = it.likes && window.LIKES;        // likes.js が無い・空なら何も出さない
      const hasLikes = !!(lk && lk.stickers.length);
      const ci = it.checkins && window.CHECKINS;  // checkins.js が無ければ何も出さない
      panel.classList.toggle("wide", !!(di && di.pages.length) || hasLives || hasLikes || !!ci);
      if (di && di.pages.length) extra.append(diaryPart(di));
      if (hasLikes) extra.append(likesPart(lk, window.LIKES_LAYOUT || {}));
      if (ci) extra.append(checkinsPart(ci, it.swarm));
      // ライブがあるときは、最近聴いた曲とライブを横に並べる箱に入れる
      const music = hasLives ? document.createElement("div") : extra;
      if (hasLives) { music.className = "music"; extra.append(music); }
      if (it.image && it.imageLabel) {      // 画像の上に、ライブの頭と同じ形の小さな見出しを付ける（どこの画像かを書く）
        const head = document.createElement("div");
        head.className = "image-head";
        head.innerHTML = "<small></small><span></span>";
        head.querySelector("small")!.textContent = it.imageLabel;
        head.querySelector("span")!.textContent = it.imageNote || "";
        music.append(head);
      }
      if (it.image) {
        const img = imageFor(it.image, it.imageSize);
        img.alt = it.imageAlt || "";
        if (it.imageLink) {                  // 画像を押すと別タブでそのページへ
          const a = document.createElement("a");
          a.href = it.imageLink; a.target = "_blank"; a.rel = "noopener";
          a.className = "image-link"; a.append(img);
          music.append(a);
        } else music.append(img);
      }
      if (hasLives) music.append(livesPart(li));
      if (it.booklog) {
        const box = document.createElement("div");
        box.className = "covers";
        // 届くまでは同じ大きさの枠を置いて、表紙が来ても高さが跳ねないようにする
        box.replaceChildren(...Array.from({ length: it.booklog.count }, () => {
          const ph = document.createElement("div"); ph.className = "ph"; return ph;
        }));
        extra.append(box);                   // 届く前に別のパネルへ移ったら box ごと捨てられる
        loadBooklog(it.booklog).then((books: Json) => books.length ? box.replaceChildren(...books.map((b: Json) => {
          const a = document.createElement("a"), img = document.createElement("img");
          a.href = b.url; a.target = "_blank"; a.rel = "noopener";
          a.className = "image-link"; a.title = b.title;
          img.src = b.image; img.alt = b.title;
          a.append(img); return a;
        })) : box.remove()).catch(() => box.remove());   // 取れない・0 冊なら何も出さない
      }
      const fm = it.filmarks && window.FILMARKS;   // filmarks.js が無い・空なら何も出さない
      if (fm && fm.works.length) {
        const box = document.createElement("div");
        box.className = "covers";
        box.replaceChildren(...fm.works.map((w: Json) => {
          const a = document.createElement("a"), img = document.createElement("img");
          a.href = w.url; a.target = "_blank"; a.rel = "noopener";
          a.className = "image-link"; a.title = w.title + (w.rating ? "  ★" + w.rating : "");
          img.src = w.image; img.alt = w.title;
          a.append(img); return a;
        }));
        extra.append(box);
      }
      const gh = it.github && window.GITHUB;      // github.js が無ければ何も出さない
      if (gh) extra.append(...githubParts(gh));
      const po = it.posts && window.POSTS;        // posts.js が無い・空なら何も出さない
      const sl = it.sleep && window.SLEEP;       // sleep.js が無い・記録が 1 晩もなければ何も出さない
      if (sl && sl.nights.some(Boolean)) extra.append(sleepPart(sl));
      if (po && po.posts.length) {
        const ul = document.createElement("ul");
        ul.className = "posts";
        ul.setAttribute("aria-label", "新しい投稿");
        ul.replaceChildren(...po.posts.map((p: Json) => {
          const li = document.createElement("li"), a = document.createElement("a"), meta = document.createElement("span");
          a.href = p.url; a.target = "_blank"; a.rel = "noopener";
          meta.className = "meta"; meta.textContent = [p.date.replaceAll("-", "."), ...p.tags.map((t: Json) => "#" + t)].join("  ");
          a.append(meta, p.title);
          li.append(a); return li;
        }));
        extra.append(ul);
      }
      panel.showModal();
    }, PANEL_DELAY);
  }

  // 日記帳: 古い順に 1・2 枚目、3・4 枚目…を見開きで並べ、前後へめくる。最初は一番新しい見開きを開く。
  // 写真は今の見開きと前後の見開きの分だけ読む（全部を一度には読まない）
  let diarySpread: number | null = null;                    // 今開いている見開きの番号（パネルを閉じても覚えておく）
  function diaryPart(di: Json) {
    const pages = di.pages, last = Math.ceil(pages.length / 2) - 1;
    // めくってもパネルの高さが変わらないよう、全ページの縦横比（高さ÷幅）の平均を、どの写真の枠にも使う。
    // 写真ごとの差は数 % なので、枠に合わせて少し伸び縮みさせても目立たない
    const ratio = pages.reduce((sum: number, p: Json) => sum + p.ratio, 0) / pages.length;
    if (diarySpread === null || diarySpread > last) diarySpread = last;
    const box = document.createElement("div"), spread = document.createElement("div"), nav = document.createElement("div");
    box.className = "diary"; spread.className = "spread"; nav.className = "diary-nav";
    const prev = document.createElement("button"), next = document.createElement("button"), where = document.createElement("span");
    prev.type = next.type = "button";
    prev.textContent = "< 前"; next.textContent = "次 >";
    prev.setAttribute("aria-label", "前の見開き"); next.setAttribute("aria-label", "次の見開き");
    where.setAttribute("aria-live", "polite");
    nav.append(prev, where, next);
    box.append(spread, nav);

    const leaf = (p: Json, ratio: number) => {
      if (!p) { const blank = document.createElement("span"); blank.className = "leaf"; return blank; }
      const a = document.createElement("a"), img = document.createElement("img"), cap = document.createElement("span");
      a.href = p.url; a.target = "_blank"; a.rel = "noopener"; a.className = "leaf"; a.title = p.title;
      img.src = p.image; img.alt = "日記 " + p.title;
      img.style.aspectRatio = "1 / " + ratio;     // 写真の縦横比ではなく見開きの枠に合わせる（届くまでも同じ枠を取る）
      cap.className = "cap"; cap.textContent = p.title;
      img.addEventListener("error", () => {   // 写真が取れなければ同じ大きさの空の紙にする（リンクと題は残す）
        const ph = document.createElement("span"); ph.className = "ph"; ph.style.aspectRatio = img.style.aspectRatio;
        img.replaceWith(ph);
      });
      a.append(img, cap); return a;
    };
    const preload = (n: number) => [pages[n * 2], pages[n * 2 + 1]].forEach((p) => { if (p) new Image().src = p.image; });
    function show(n: number) {
      diarySpread = n;
      spread.replaceChildren(leaf(pages[n * 2], ratio), leaf(pages[n * 2 + 1], ratio));
      prev.disabled = n <= 0; next.disabled = n >= last;
      where.textContent = `${n + 1} / ${last + 1}`;
      if (n > 0) preload(n - 1);
      if (n < last) preload(n + 1);
    }
    prev.addEventListener("click", () => { if (diarySpread! > 0) show(diarySpread! - 1); });
    next.addEventListener("click", () => { if (diarySpread! < last) show(diarySpread! + 1); });
    box.turn = (d) => (d < 0 ? prev : next).click();   // パネルの ← → から呼ぶ
    show(diarySpread);
    return box;
  }

  // ライブ（lives.js）: 通算の本数と年ごとの本数の棒、最近のライブの半券、よく行くアーティスト
  function livesPart(li: Json) {
    const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const box = document.createElement("section");
    box.className = "lives";
    box.setAttribute("aria-label", "行ったライブ");
    const max = Math.max(...li.years.map((y: Json) => y[1]), 1);
    const first = li.years[0][0], last = li.years[li.years.length - 1][0];
    box.innerHTML = `<div class="lives-head"><small>LIVES</small><b></b><span>shows since ${first}</span></div>
      <div class="years" role="img" aria-label="年ごとのライブの本数（${first}〜${last}）"></div>
      <div class="years-axis" aria-hidden="true"><span>${first}</span><span>${last}</span></div>
      <ul class="stubs" aria-label="最近のライブ"></ul>`;
    box.querySelector(".lives-head b")!.textContent = li.total;
    box.querySelector(".years")!.replaceChildren(...li.years.map(([y, n]: Json[], i: number) => {
      const bar = document.createElement("i");
      bar.style.setProperty("--n", String(n)); bar.style.setProperty("--max", String(max));
      bar.title = `${y}: ${n}`;
      if (!n) bar.className = "zero"; else if (i === li.years.length - 1) bar.className = "now";
      return bar;
    }));
    box.querySelector(".stubs")!.replaceChildren(...li.lives.map((l: Json) => {
      const item = document.createElement("li"), a = document.createElement("a");
      a.href = l.url; a.target = "_blank"; a.rel = "noopener"; a.className = "stub";
      const d = new Date(l.date + "T00:00:00Z");
      a.innerHTML = `<span class="shot"></span><span class="info">
        <span class="date">${l.date.replaceAll("-", ".")}<em>${DOW[d.getUTCDay()]}</em></span>
        <span class="artist"></span><span class="what"></span><span class="what"></span></span>`;
      const shot = a.querySelector(".shot")!;
      const note = () => { const s = document.createElement("span"); s.className = "note"; s.textContent = "♪"; s.setAttribute("aria-hidden", "true"); return s; };
      if (l.image) {
        const img = document.createElement("img");
        img.src = l.image; img.alt = "";
        img.style.objectPosition = `50% ${l.position * 100}%`;
        img.addEventListener("error", () => img.replaceWith(note()));   // 取れなければ写真のない半券にする
        shot.append(img);
      } else shot.append(note());
      const [artist, title, venue] = [a.querySelector(".artist")!, ...a.querySelectorAll(".what")];
      artist.textContent = l.artists.join(" × ") || l.title;
      title.textContent = l.title;
      if (l.venue) venue.textContent = "@ " + l.venue; else venue.remove();
      item.append(a); return item;
    }));
    if (li.top.length) {
      const most = document.createElement("p");
      most.className = "most";
      most.append("most seen  ");
      li.top.forEach((t: Json, i: number) => {
        const one = document.createElement("span"), b = document.createElement("b"), x = document.createElement("span");
        b.textContent = t.name; x.className = "x"; x.textContent = "×" + t.count;
        one.className = "one"; one.append(b, x);      // 名前の途中では折り返さない
        most.append(...(i ? [" · "] : []), one);
      });
      box.append(most);
    }
    const more = document.createElement("a");
    more.href = li.url; more.target = "_blank"; more.rel = "noopener";
    more.className = "lives-more"; more.textContent = `all ${li.total} shows ↗`;
    box.append(more);
    return box;
  }

  // Check-ins（checkins.js）: 見出しの数は直近 1 週間のチェックインの数。写真付きのチェックインは、その週に限らず新しいものから（最大 6 件）写真と場所のカードで並べる。
  // 写真が何枚もあるチェックインは、写真を押すと次の写真へ（最後の次は最初）。swarm があれば下にフォローへのリンクを出す
  function checkinsPart(ci: Json, swarm: Json) {
    const followLink = () => {
      const a = document.createElement("a");
      a.href = swarm; a.target = "_blank"; a.rel = "noopener";
      a.className = "checkins-more"; a.textContent = "follow me on Swarm ↗";
      return a;
    };
    const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const box = document.createElement("section");
    box.className = "checkins";
    box.setAttribute("aria-label", "最近のチェックイン");
    box.innerHTML = `<div class="checkins-head"><small>THIS WEEK</small><b></b><span>check-ins in the last ${ci.days} days</span></div>`;
    box.querySelector(".checkins-head b")!.textContent = ci.count;
    if (!ci.checkins.length) {
      const p = document.createElement("p");
      p.className = "empty"; p.textContent = "写真付きのチェックインはまだありません";
      box.append(p);
      if (swarm) box.append(followLink());
      return box;
    }
    const ul = document.createElement("ul");
    ul.className = "visits";
    ul.replaceChildren(...ci.checkins.map((c: Json) => {
      const li = document.createElement("li"), fig = document.createElement("figure");
      fig.className = "visit";
      const d = new Date(c.date + "T00:00:00Z");
      const many = c.photos.length > 1;
      fig.innerHTML = `<button type="button" class="shot"><img alt=""></button><figcaption>
        <span class="date">${c.date.replaceAll("-", ".")}<em>${DOW[d.getUTCDay()]}</em></span>
        <span class="venue"></span><span class="what"></span></figcaption>`;
      const shot = (fig.querySelector(".shot") as HTMLElement), img = shot.querySelector("img")!;
      fig.querySelector(".venue")!.textContent = c.venue;
      fig.querySelector(".what")!.textContent = [c.category, c.place].filter(Boolean).join(" · ");
      let n = 0;
      const count = document.createElement("span");
      count.className = "count"; count.setAttribute("aria-hidden", "true");
      const show = () => {
        img.src = c.photos[n].url;
        img.alt = `${c.venue} の写真` + (many ? `（${n + 1} / ${c.photos.length}）` : "");
        count.textContent = `${n + 1} / ${c.photos.length}`;
        if (many) new Image().src = c.photos[(n + 1) % c.photos.length].url;   // 次の写真を先に読んでおく
      };
      img.addEventListener("error", () => {   // 取れなければ写真のない枠にする
        const none = document.createElement("span"); none.className = "none"; none.textContent = "⌖"; none.setAttribute("aria-hidden", "true");
        img.hidden = true; shot.prepend(none);
      });
      if (many) {
        shot.classList.add("many"); shot.append(count);
        shot.setAttribute("aria-label", `${c.venue} の次の写真`);
        shot.addEventListener("click", () => { n = (n + 1) % c.photos.length; show(); });
      } else shot.tabIndex = -1;
      show();
      li.append(fig); return li;
    }));
    box.append(ul);
    if (swarm) box.append(followLink());
    return box;
  }

  // Likes / Dislikes（likes.js・likes-layout.js）: シール帳。縦長のページを見開きで並べ（狭い画面では 1 ページずつ）、
  // シールを likes-layout.js の置き場所に貼る。置き場所のないシールは空いているところに自動で置く。Dislikes は右上のボタンで切り替えて見る（ページ送りでは行かない）。
  // シールを押すと、ほかを暗くしてそのシールを持ち上げ、横に詳細のメモを貼る。?edit を付けると並べ替えられる
  const LIKES_PER_PAGE = 10;                 // 自動で置くとき、1 ページに貼る枚数の目安
  const narrowBook = matchMedia("(max-width: 600px)");
  // 名前から決まる 0〜1 の数（開くたびに置き場所や傾きが変わらないように）
  const hash01 = (s: string, k: number) => { let h = 2166136261 ^ k; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return ((h >>> 0) % 1000) / 1000; };
  function likesLayout(stickers: Json, saved: Json) {
    const at: Record<string, any> = {};
    for (const s of stickers) {
      const v = saved[s.name];
      if (v) at[s.name] = { p: v[0], x: v[1], y: v[2], w: v[3], r: v[4], z: v[5] };
    }
    const pages = Math.max(1, Math.ceil(stickers.length / LIKES_PER_PAGE), ...Object.values(at).map((v) => v.p + 1));
    const on = (p: Json) => Object.values(at).filter((v) => v.p === p);
    for (const { name } of stickers.filter((s: Json) => !at[s.name])) {
      let p = 0;                             // いちばん空いているページに
      for (let i = 1; i < pages; i++) if (on(i).length < on(p).length) p = i;
      const w = 22 * (0.8 + hash01(name, 1) * 0.4);
      const hx = w / 2 + 4, hy = (w / 2) * 0.75 + 7;   // ページ（3:4）の端からはみ出さない
      let best: { x: number, y: number } | null = null, bestD = -Infinity;
      for (let k = 0; k < 160; k++) {        // 候補を試し、ほかのシールからいちばん離れた所を選ぶ
        const x = hx + hash01(name, 10 + k) * (100 - 2 * hx), y = hy + hash01(name, 300 + k) * (100 - 2 * hy);
        const d = Math.min(99, ...on(p).map((o) => Math.hypot(o.x - x, (o.y - y) * 0.75 * 1.33) - (o.w + w) / 2));
        if (d > bestD) { bestD = d; best = { x, y }; }
      }
      at[name] = { p, x: +best!.x.toFixed(1), y: +best!.y.toFixed(1), w: +w.toFixed(1), r: Math.round(hash01(name, 5) * 24 - 12), z: 1 + Math.floor(hash01(name, 6) * 8) };
    }
    return { at, pages };
  }

  // likes.js の note・credit（md.ts が読んだ木）を要素にする。リンクは http(s) だけ、画像は likes/ のものだけ出す
  function mdEls(blocks: Json) {
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
    const inl = (c: Json) => c.map((n: Json) => {
      if (typeof n === "string") return document.createTextNode(n);
      if (n.type === "br") return el("br");
      if (n.type === "b") { const b = el("b"); b.append(...inl(n.c)); return b; }
      if (!/^https?:\/\/\S+$/.test(n.href)) { const sp = el("span"); sp.append(...inl(n.c)); return sp; }
      const a = el("a"); a.href = n.href; a.target = "_blank"; a.rel = "noopener"; a.append(...inl(n.c)); return a;
    });
    const block = (b: Json): HTMLElement | null => {
      if (b.type === "p") { const p = el("p"); p.append(...inl(b.c)); return p; }
      if (b.type === "quote") { const q = el("blockquote"); q.append(...b.c.map(block).filter(Boolean)); return q; }
      if (b.type === "ul") {
        const ul = el("ul");
        ul.append(...b.items.map((it: Json) => { const li = el("li"); li.append(...inl(it.c)); const sub = it.ul && block(it.ul); if (sub) li.append(sub); return li; }));
        return ul;
      }
      if (b.type === "img" && /^likes\/[\w.-]+\.(webp|png|jpg)$/.test(b.src)) {
        const f = el("figure"), img = el("img");
        img.src = b.src; img.alt = b.alt; img.loading = "lazy";
        img.addEventListener("error", () => img.remove());
        f.append(img);
        if (b.alt) { const c = el("figcaption"); c.textContent = b.alt; f.append(c); }
        return f;
      }
      return null;
    };
    return MD.parse(blocks).map(block).filter((e): e is HTMLElement => e !== null);
  }

  function likesPart(lk: Json, saved: Json) {
    const stickers = lk.stickers;
    let { at, pages } = likesLayout(stickers, saved);   // pages: Likes のページ数（並べ替えでページを足すと増える）
    let dis = false;                         // Dislikes を見ているとき。右上のボタンでだけ行き来する（ページ送りでは行かない）
    const editing = new URLSearchParams(location.search).has("edit");
    const byName = Object.fromEntries(stickers.map((s: Json) => [s.name, s]));
    const vars = (v: Json) => `--x:${v.x};--y:${v.y};--w:${v.w};--r:${v.r};--z:${v.z}`;

    const book = document.createElement("section");
    book.className = "book" + (editing ? " editing" : "");
    book.setAttribute("aria-label", "Likes / Dislikes のシール帳");
    book.innerHTML = `<svg class="die" aria-hidden="true"><filter id="die" x="-20%" y="-20%" width="140%" height="140%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="edge"/><feFlood style="flood-color: var(--die)"/><feComposite in2="edge" operator="in"/>
        <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></svg>
      <div class="book-head"><span></span><button type="button" class="to-dis"></button></div>
      <div class="sheets"></div><div class="note" hidden></div>
      <div class="diary-nav"><button type="button" aria-label="前のページ">&lt; 前</button><span aria-live="polite"></span><button type="button" aria-label="次のページ">次 &gt;</button></div>`;
    const sheets = (book.querySelector(".sheets") as HTMLElement), note = (book.querySelector(".note") as HTMLElement);
    const [prev, next] = (book.querySelectorAll(".diary-nav button") as NodeListOf<HTMLButtonElement>), where = book.querySelector(".diary-nav span")!;
    const head = book.querySelector(".book-head span")!, toDis = book.querySelector(".to-dis")!;

    function stickerEl(s: Json) {
      const b = document.createElement("button"), art = document.createElement("span"), name = document.createElement("span");
      b.type = "button"; b.className = `st ${s.shape}`; b.dataset.name = s.name; b.setAttribute("aria-label", s.name);
      if (s.shape === "label") b.classList.add("c" + Math.floor(hash01(s.name, 7) * 3));
      b.setAttribute("style", vars(at[s.name]));
      art.className = "art"; name.className = "name"; name.textContent = s.name;
      if (s.image) {
        const img = document.createElement("img");
        img.src = s.image; img.alt = ""; img.draggable = false;
        // 画像が取れなければラベルシールにする（押せば詳細は見られる）
        img.addEventListener("error", () => { b.className = "st label c0"; art.replaceChildren(s.name); });
        art.append(img);
      } else art.textContent = s.name;
      b.append(art, name);
      if (s.kira) {
        const foil = document.createElement("span");
        foil.className = "foil"; foil.innerHTML = '<i class="holo"></i><i class="gloss"></i><i class="shine"></i>';
        foil.style.setProperty("--kd", (-hash01(s.name, 9) * 4).toFixed(2) + "s");   // 光る時機をシールごとにずらす（名前から決める）
        if (s.image) foil.style.setProperty("--img", `url("${s.image}")`);   // 型抜きは画像の形で箔を切り抜く
        b.classList.add("kira"); b.append(foil);
      }
      return b;
    }
    function pageEl(i: number) {
      const pg = document.createElement("div");
      pg.className = "pg"; pg.dataset.p = String(i);
      if (i >= pages) return pg;             // 見開きの右が余ったとき
      pg.innerHTML = `<span class="folio">${String(i + 1).padStart(2, "0")}</span>`;
      pg.append(...stickers.filter((s: Json) => at[s.name].p === i).map(stickerEl));
      return pg;
    }
    // Dislikes: 剥がした跡。見開きなら左右に分けて並べる
    function disPages() {
      const n = per(), size = Math.ceil(lk.dislikes.length / n);
      return Array.from({ length: n }, (_, j) => {
        const pg = document.createElement("div");
        pg.className = "pg";
        pg.innerHTML = `<ul class="peeled" aria-label="Dislikes"></ul>`;
        pg.querySelector(".peeled")!.replaceChildren(...lk.dislikes.slice(j * size, (j + 1) * size).map((d: Json) => {
          const li = document.createElement("li");
          li.className = ["", "o", "s"][Math.floor(hash01(d.text, 5) * 3)];
          li.style.setProperty("--r", (hash01(d.text, 4) * 8 - 4).toFixed(1));
          li.append(d.text);
          if (d.note) { const w = document.createElement("div"); w.className = "why"; w.append(...mdEls(d.note)); li.append(w); }
          return li;
        }));
        return pg;
      });
    }

    // ---- ページ送り ----
    let cur = 0;
    const per = () => (narrowBook.matches ? 1 : 2), last = () => Math.ceil(pages / per()) - 1;
    function show(n: number) {
      unfocus();
      book.classList.toggle("dis", dis);
      head.innerHTML = dis ? "DISLIKES · <b></b>" : "LIKES · <b></b> stickers";
      head.querySelector("b")!.textContent = dis ? lk.dislikes.length : stickers.length;
      toDis.textContent = dis ? "← Likes 💕" : "💔 Dislikes →";
      if (dis) { sheets.replaceChildren(...disPages()); return; }
      cur = Math.max(0, Math.min(last(), n));
      sheets.replaceChildren(...Array.from({ length: per() }, (_, j) => pageEl(cur * per() + j)));
      prev.disabled = cur <= 0; next.disabled = cur >= last();
      where.textContent = `${cur + 1} / ${last() + 1}`;
    }
    prev.addEventListener("click", () => show(cur - 1));
    next.addEventListener("click", () => show(cur + 1));
    toDis.addEventListener("click", () => { dis = !dis; show(cur); });   // Likes に戻ったら、見ていた見開きに戻る
    narrowBook.addEventListener("change", () => { if (book.isConnected) show(0); });   // 見開きと 1 ページずつが切り替わったら最初から

    // ---- 詳細のメモ ----
    // ← → で送る順: ページ順、ページの中は上から（4 段に分けて）左から
    const order = stickers.map((s: Json) => s.name).sort((a: string, b: string) => at[a].p - at[b].p || Math.floor(at[a].y / 25) - Math.floor(at[b].y / 25) || at[a].x - at[b].x);
    let focused: string | null = null;
    function focusOn(name: string) {
      const v = at[name], s = byName[name];
      if (Math.floor(v.p / per()) !== cur) show(Math.floor(v.p / per()));
      book.querySelectorAll(".st.on").forEach((e) => e.classList.remove("on"));
      const el = (sheets.querySelector(`.st[data-name="${CSS.escape(name)}"]`) as HTMLElement);
      el.classList.add("on"); book.classList.add("focusing"); focused = name;
      // ページをめくると押していたシールが消え、フォーカスがパネルの外に出て ← → が効かなくなるので、送った先のシールに移す
      if (!panel.contains(document.activeElement)) el.focus({ preventScroll: true });
      note.innerHTML = `<button type="button" class="x" aria-label="詳細を閉じる">[x]</button><small></small><h3></h3>
        <div class="row"><button type="button" data-d="-1" aria-label="前のシール">‹ prev</button><span></span><button type="button" data-d="1" aria-label="次のシール">next ›</button></div>`;
      note.querySelector("small")!.textContent = s.tag ? "#" + s.tag : "";
      note.querySelector("h3")!.textContent = s.name;
      note.querySelector(".row span")!.textContent = `${order.indexOf(name) + 1} / ${order.length}`;
      const extras: HTMLElement[] = [];
      if (s.note) { const b = document.createElement("div"); b.className = "body"; b.append(...mdEls(s.note)); extras.push(b); }
      if (s.credit) { const c = document.createElement("div"); c.className = "credit"; c.append(...mdEls(s.credit)); extras.push(c); }
      note.querySelector("h3")!.after(...extras);
      note.hidden = false;
      place(el);
      // 本文の画像は読めてから高さが決まるので、置き直す
      note.querySelectorAll(".body img").forEach((im) => im.addEventListener("load", () => { if (focused === name) place(el); }));
    }
    // 広い画面はシールの横（空いている側）、狭い画面はシールと反対側の上か下に横長で
    function place(el: HTMLElement) {
      const bk = book.getBoundingClientRect(), r = el.getBoundingClientRect(), sh = sheets.getBoundingClientRect();
      const nw = note.offsetWidth, nh = note.offsetHeight;
      if (narrowBook.matches) {
        note.style.left = "";
        note.style.top = (r.top + r.height / 2 > sh.top + sh.height / 2 ? sh.top - bk.top + 10 : sh.bottom - bk.top - nh - 10) + "px";
      } else {
        const right = r.right + 14 + nw < sh.right;
        note.style.left = (right ? r.right - bk.left + 14 : Math.max(sh.left - bk.left + 6, r.left - bk.left - nw - 14)) + "px";
        note.style.top = Math.max(sh.top - bk.top + 10, Math.min(sh.bottom - bk.top - nh - 10, r.top - bk.top + r.height / 2 - nh / 2)) + "px";
        note.style.setProperty("--nr", (right ? 1.5 : -1.5) + "deg");
      }
    }
    function unfocus() {
      if (!focused) return false;
      focused = null; book.classList.remove("focusing"); note.hidden = true;
      book.querySelectorAll(".st.on").forEach((e) => e.classList.remove("on"));
      return true;
    }
    const step = (d: number) => focusOn(order[(order.indexOf(focused) + d + order.length) % order.length]);
    note.addEventListener("click", (e) => {
      // 送るとメモの中身を作り直すので、押したボタンは外れている。下の台紙の判定に回すと、メモの外を押したと見て閉じてしまう
      e.stopPropagation();
      const b = closestOf(e, "button");
      if (!b) return;
      if (b.classList.contains("x")) return unfocus();
      step(Number(b.dataset.d));
      // フォーカスは外れたボタンと一緒に消えるので、作り直した同じボタンに移す（← → と Esc が効くままにする）
      (note.querySelector(`button[data-d="${b.dataset.d}"]`) as HTMLElement).focus();
    });
    book.addEventListener("click", (e) => {
      if (editing) return;
      const st = closestOf(e, ".st");
      if (st) { st.dataset.name === focused ? unfocus() : focusOn(st.dataset.name!); }
      else if (!closestOf(e, ".note, .diary-nav, .book-head")) unfocus();   // 台紙を押したら閉じる
    });
    // パネルのキー操作から呼ぶ。← → は詳細を出していればシールを、出していなければページを送る。Esc は詳細だけ閉じる
    book.key = (e) => {
      if (e.key === "Escape") return unfocus();
      if (dis || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return false;
      const d = e.key === "ArrowLeft" ? -1 : 1;
      if (focused) step(d); else show(cur + d);
      return true;
    };

    // 並べ替えで、シールを「次 >」に落としたら次の見開きの最初のページへ、「< 前」なら前の見開きの最後のページへ移してめくる。
    // 行き先が最後のページより先なら、ページを足す
    const moveTo = (name: string, d: number) => {
      const p = d > 0 ? (cur + 1) * per() : cur * per() - 1;
      if (p < 0) return;
      if (p >= pages) pages = p + 1;
      at[name].p = p;
      show(Math.floor(p / per()));
    };
    // キラ: カーソルの位置をシールに渡す（1 フレームに 1 回）。離れたら真ん中に戻す
    let kiraRaf = 0, kiraEv: PointerEvent | null = null;
    sheets.addEventListener("pointermove", (e) => {
      kiraEv = e;
      if (editing || kiraRaf) return;
      kiraRaf = requestAnimationFrame(() => {
        kiraRaf = 0;
        const st = closestOf(kiraEv!, ".st.kira");
        if (!st) return;
        const r = st.getBoundingClientRect();
        st.style.setProperty("--mx", ((kiraEv!.clientX - r.left) / r.width * 100).toFixed(1));
        st.style.setProperty("--my", ((kiraEv!.clientY - r.top) / r.height * 100).toFixed(1));
      });
    });
    sheets.addEventListener("pointerout", (e) => {
      const st = closestOf(e, ".st.kira");
      if (st && !(e.relatedTarget instanceof Node && st.contains(e.relatedTarget))) { st.style.removeProperty("--mx"); st.style.removeProperty("--my"); }
    });
    if (editing) editLikes(book, sheets, at, stickers, vars, moveTo);
    show(0);
    return book;
  }

  // 並べ替え（?item=mug&edit）。ドラッグで移動（見開きの左右をまたいでもよい）、ホイールで大きさ、Shift+ホイールで傾き。
  // ほかの見開きへは「< 前」「次 >」に落として移す（置き場所の x・y はそのまま）。最後の見開きで「次 >」に落とすとページが増える。
  // 触ったシールが一番上に重なる。「配置をコピー」で likes-layout.js の中身を書き出す（下の欄にも出すので、そこからコピーしてもよい）
  function editLikes(book: HTMLElement, sheets: HTMLElement, at: Record<string, any>, stickers: Json, vars: (v: Json) => string, moveTo: (name: string, d: number) => void) {
    const bar = document.createElement("div");
    bar.className = "editbar";
    bar.innerHTML = `<span>EDIT · drag = 移動 · 前 / 次 に落とす = 別の見開きへ · wheel = 大きさ · shift+wheel = 傾き</span><button type="button">配置をコピー</button><textarea readonly hidden aria-label="likes-layout.js"></textarea>`;
    book.append(bar);
    const out = bar.querySelector("textarea")!;
    bar.querySelector("button")!.addEventListener("click", () => {
      const round = (n: number) => Math.round(n * 10) / 10;
      out.value = `// likes.js のシールの置き場所。ページを ?item=mug&edit で開いて並べ、「配置をコピー」で書き出したものでこのファイルを置き換える。
// 名前: [ページ, x, y, 幅, 傾き, 重なり順]。x・y はシールの中心で、ページの幅・高さに対する %。幅はページの幅に対する %。傾きは度。
// ここにないシールは、ページが空いているところに自動で置く（名前から決めるので、開くたびに変わりはしない）。
window.LIKES_LAYOUT = {
${stickers.map((s: Json) => { const v = at[s.name]; return `  ${JSON.stringify(s.name)}: [${[v.p, round(v.x), round(v.y), round(v.w), Math.round(v.r), v.z].join(", ")}]`; }).join(",\n")}
};
`;
      out.hidden = false; out.select();
      navigator.clipboard?.writeText(out.value).catch(() => {});
    });
    const apply = (el: HTMLElement) => el.setAttribute("style", vars(at[el.dataset.name!]));
    const topZ = () => Math.max(...Object.values(at).map((v) => v.z)) + 1;
    sheets.addEventListener("pointerdown", (e: PointerEvent) => {
      const el = closestOf(e, ".st"); if (!el) return;
      e.preventDefault();                    // 別のページへ移すと要素を付け替えるので、ポインタは要素ではなくウィンドウで追う
      const v = at[el.dataset.name!]; v.z = topZ(); apply(el);
      const move = (ev: PointerEvent) => {
        const pg = [...sheets.querySelectorAll<HTMLElement>(".pg")].find((p) => { const r = p.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; });
        if (!pg || !pg.querySelector(".folio")) return;   // 空きページには置かない
        const r = pg.getBoundingClientRect();
        if (ev.clientY < r.top || ev.clientY > r.bottom) return;   // ページの外（前 / 次 のボタンの上など）では動かさない
        if (el.parentElement !== pg) { pg.append(el); v.p = Number(pg.dataset.p); }
        v.x = Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100));
        v.y = Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100));
        apply(el);
      };
      book.classList.add("dragging");
      const up = (ev: PointerEvent) => {
        removeEventListener("pointermove", move); removeEventListener("pointerup", up);
        book.classList.remove("dragging");
        const nav = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".diary-nav button");
        if (nav) moveTo(el.dataset.name!, nav.getAttribute("aria-label") === "次のページ" ? 1 : -1);   // 最後の見開きでも「次 >」に落とせばページが増える
      };
      addEventListener("pointermove", move); addEventListener("pointerup", up);
    });
    sheets.addEventListener("wheel", (e: WheelEvent) => {
      const el = closestOf(e, ".st"); if (!el) return;
      e.preventDefault();
      const v = at[el.dataset.name!], d = Math.sign(e.deltaY || e.deltaX);
      if (e.shiftKey) v.r = Math.round(v.r + d * 3); else v.w = Math.max(6, Math.min(80, v.w - d * 1.5));
      apply(el);
    }, { passive: false });
  }

  // GitHub の草（直近 gh.weeks 週）と、最近いじったリポジトリのカード画像（github.js）
  function githubParts(gh: Json) {
    const parts: HTMLElement[] = [];
    if (gh.levels.length) {
      const grass = document.createElement("div");
      grass.className = "grass";
      grass.setAttribute("role", "img");
      grass.setAttribute("aria-label", `GitHub の草（直近 ${gh.weeks} 週で ${gh.total} contributions）`);
      grass.replaceChildren(...gh.levels.map((v: Json) => {
        const i = document.createElement("i");
        if (v) i.className = "l" + v;
        return i;
      }));
      const note = document.createElement("a");
      note.href = gh.url; note.target = "_blank"; note.rel = "noopener";
      note.className = "grass-note"; note.textContent = `${gh.total} contributions in the last ${gh.weeks} weeks ↗`;
      parts.push(grass, note);
    }
    if (gh.repos.length) {
      const box = document.createElement("div");
      box.className = "repos";
      box.replaceChildren(...gh.repos.map((r: Json) => {
        const a = document.createElement("a"), img = document.createElement("img");
        a.href = r.url; a.target = "_blank"; a.rel = "noopener";
        a.className = "image-link"; a.title = r.name;
        img.src = r.image; img.alt = r.name;
        img.addEventListener("error", () => a.remove());   // 取れないカードは消す
        a.append(img); return a;
      }));
      parts.push(box);
    }
    return parts;
  }

  // 睡眠: 直近 4 週の平均（入眠・起床・睡眠時間）と、直近 sl.weeks 週の「入眠〜起床」を 7 晩の平均でつないだリボン（sleep.js）。
  // 記録のない晩はリボンを切って前後を点線でつなぎ、軸の下に ▴ を付ける。グラフに触るとその晩の時刻が下に出る
  function sleepPart(sl: Json) {
    const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    // nights[i] は start から i 日目の夜。[入眠, 起床, 睡眠時間]（分。入眠・起床はその夜の日付の 0:00 から数える）か null
    const nights = sl.nights.map((v: Json, i: number) => {
      const date = new Date(Date.parse(sl.start + "T00:00:00Z") + i * 864e5);
      return v ? { date, bed: v[0], wake: v[1], asleep: v[2] } : { date, missing: true };
    });
    const clock = (m: number) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
    const dur = (m: number) => { m = Math.round(m); return `${Math.floor(m / 60)}<small class="u">h</small> ${String(m % 60).padStart(2, "0")}<small class="u">m</small>`; };
    const nightOf = (n: Json) => `${n.date.getUTCMonth() + 1}/${n.date.getUTCDate()} ${DOW[n.date.getUTCDay()]}`;
    const avg7 = (key: string) => nights.map((n: Json, i: number) => {
      if (n.missing) return null;
      const xs = nights.slice(Math.max(0, i - 6), i + 1).filter((m: Json) => !m.missing);
      return xs.reduce((s: Json, m: Json) => s + m[key], 0) / xs.length;
    });
    const bedAvg = avg7("bed"), wakeAvg = avg7("wake");
    const runs: [number, number][] = [];                          // 続けて記録のある区間 [最初, 最後]
    nights.forEach((n: Json, i: number) => { if (n.missing) return; const r = runs[runs.length - 1]; if (r && r[1] === i - 1) r[1] = i; else runs.push([i, i]); });
    const recent = nights.slice(-28).filter((n: Json) => !n.missing);
    const mean = (k: string) => recent.reduce((s: Json, n: Json) => s + n[k], 0) / recent.length;
    const lastI = runs[runs.length - 1][1];

    const box = document.createElement("div");
    box.className = "sleep";
    box.innerHTML = (recent.length ? `<div class="stats">
        <div class="bed"><small>Bedtime</small><b>${clock(mean("bed"))}</b></div>
        <div class="wake"><small>Wake-up</small><b>${clock(mean("wake"))}</b></div>
        <div><small>Time asleep</small><b>${dur(mean("asleep"))}</b></div>
        <span class="span">avg · 4 weeks</span></div>` : "") +
      `<svg role="img" aria-label="直近 ${sl.weeks} 週の入眠と起床の時刻"></svg>
      <div class="readout"><span class="now"></span><span>last ${sl.weeks} weeks</span></div>`;
    const svg = box.querySelector("svg")!, out = box.querySelector(".now")!;

    // 縦軸: 上が夜、下が朝。95% の晩が収まるよう偶数時の 2 時間刻みで広げる（少なくとも 22 時〜翌 10 時）。
    // 数晩だけの外れ（昼過ぎまで寝ていた日など）で軸が伸びないよう、はみ出した分はグラフの枠で切る。
    // 目盛りの文字は 4 時間おき（0:00・4:00・8:00…）
    const all = nights.filter((n: Json) => !n.missing);
    const pct = (xs: number[], p: number) => xs.sort((a: Json, b: Json) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))];
    const Y0 = Math.min(22 * 60, Math.floor(pct(all.map((n: Json) => n.bed), 0.05) / 120) * 120);
    const Y1 = Math.max(34 * 60, Math.ceil(pct(all.map((n: Json) => n.wake), 0.95) / 120) * 120);
    let geo: { W: number, H: number, T: number, B: number, L: number, step: number, x: (i: number) => number, y: (m: number) => number, f: (v: number) => string } | null = null;
    function draw() {
      const W = Math.round(svg.clientWidth); if (!W || (geo && geo.W === W)) return;
      const H = Math.round(W * 0.54), L = 34, R = 6, T = 6, B = 26;
      const y = (m: number) => T + ((m - Y0) / (Y1 - Y0)) * (H - T - B);
      const step = (W - L - R) / nights.length, x = (i: number) => L + (i + 0.5) * step, f = (v: number) => v.toFixed(1);
      geo = { W, H, T, B, L, step, x, y, f };
      let s = `<defs><linearGradient id="sleep-aurora" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7f9cc9" stop-opacity=".6"/><stop offset=".55" stop-color="#a99bb4" stop-opacity=".35"/><stop offset="1" stop-color="#f2b45a" stop-opacity=".5"/></linearGradient>
        <clipPath id="sleep-plot"><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/></clipPath></defs>`;
      for (let m = Y0; m <= Y1; m += 120) {
        s += `<line x1="${L}" x2="${W - R}" y1="${f(y(m))}" y2="${f(y(m))}" stroke="#262a33"/>`;
        if (m % 240 === 0) s += `<text x="${L - 6}" y="${f(y(m) + 3)}" font-size="9" fill="var(--muted)" text-anchor="end">${clock(m)}</text>`;
      }
      nights.forEach((n: Json, i: number) => {
        if (n.date.getUTCDate() === 1) s += `<line x1="${f(x(i))}" x2="${f(x(i))}" y1="${T}" y2="${H - B}" stroke="#262a33" stroke-dasharray="2 3"/><text x="${f(x(i) + 3)}" y="${H - 6}" font-size="9" fill="var(--muted)">${MON[n.date.getUTCMonth()]}</text>`;
      });
      s += `<g clip-path="url(#sleep-plot)">`;
      // 毎晩の記録は背景にかすかに
      nights.forEach((n: Json, i: number) => { if (!n.missing) s += `<line x1="${f(x(i))}" x2="${f(x(i))}" y1="${f(y(n.bed))}" y2="${f(y(n.wake))}" stroke="#c9ced8" stroke-opacity=".09" stroke-width="${Math.max(step * 0.8, 0.8).toFixed(2)}"/>`; });
      // リボンは区間ごと。1 晩だけの区間は細い柱にする
      for (const [a, b] of runs) {
        const top: number[][] = [], bot: number[][] = [];
        for (let i = a; i <= b; i++) { top.push([x(i), y(bedAvg[i])]); bot.push([x(i), y(wakeAvg[i])]); }
        if (a === b) for (const e of [top, bot]) e.splice(0, 1, [e[0][0] - step * 0.4, e[0][1]], [e[0][0] + step * 0.4, e[0][1]]);
        const pts = (arr: Json) => arr.map((p: Json) => f(p[0]) + " " + f(p[1])).join("L");
        s += `<path class="ribbon" d="M${pts([...top, ...[...bot].reverse()])}Z" fill="url(#sleep-aurora)"/>` +
          `<path d="M${pts(top)}" stroke="var(--night)" stroke-width="1" fill="none"/><path d="M${pts(bot)}" stroke="var(--hot)" stroke-width="1" fill="none"/>`;
      }
      for (let k = 1; k < runs.length; k++) {
        const a = runs[k - 1][1], b = runs[k][0];
        for (const [arr, color] of [[bedAvg, "var(--night)"], [wakeAvg, "var(--hot)"]])
          s += `<line class="gap" x1="${f(x(a))}" y1="${f(y(arr[a]))}" x2="${f(x(b))}" y2="${f(y(arr[b]))}" stroke="${color}" stroke-dasharray="1.5 2.5" stroke-opacity=".7"/>`;
      }
      s += `</g>`;
      nights.forEach((n: Json, i: number) => { if (n.missing && i > runs[0][0]) s += `<path d="M${f(x(i) - 2)} ${H - B + 6}L${f(x(i) + 2)} ${H - B + 6}L${f(x(i))} ${H - B + 2.5}Z" fill="#6b7382"/>`; });
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.innerHTML = s + `<g class="hover"></g>`;
      show(lastI);
    }
    function show(i: number) {
      if (!geo) return;
      const n = nights[i], { T, H, B, step, x, y, f } = geo!;
      svg.querySelector(".hover")!.innerHTML = `<rect x="${f(x(i) - step / 2)}" y="${T}" width="${Math.max(step, 2).toFixed(2)}" height="${H - T - B}" fill="#c9ced8" fill-opacity=".08"/>` +
        (n.missing ? "" : `<circle cx="${f(x(i))}" cy="${f(y(n.bed))}" r="3" fill="var(--night)" stroke="var(--panel)"/><circle cx="${f(x(i))}" cy="${f(y(n.wake))}" r="3" fill="var(--hot)" stroke="var(--panel)"/>`);
      out.className = "now" + (n.missing ? " none" : "");
      out.innerHTML = n.missing ? `${nightOf(n)}  — no record` : `${nightOf(n)}  ${clock(n.bed)} → ${clock(n.wake)}  ${dur(n.asleep)}`;
    }
    const pick = (e: PointerEvent) => {
      if (!geo) return;
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
      show(Math.max(0, Math.min(nights.length - 1, Math.floor((p.x - geo!.L) / geo!.step))));
    };
    svg.addEventListener("pointermove", pick);
    svg.addEventListener("pointerdown", pick);
    svg.addEventListener("pointerleave", () => show(lastI));
    new ResizeObserver(draw).observe(svg);   // パネルが開いて幅が決まってから描く。幅が変わったら描き直す
    return box;
  }

  // ブクログの本棚を読む。API に CORS ヘッダーがないので fetch ではなく JSONP で読む。
  const booklogCache: Record<string, any> = {};
  function loadBooklog({ user, count, status = 0 }: { user: string, count: number, status?: number }) {
    const key = user + "/" + count + "/" + status;
    return booklogCache[key] || (booklogCache[key] = new Promise((resolve, reject) => {
      const cb = "__booklog_" + Object.keys(booklogCache).length;
      const s = document.createElement("script");
      const done = () => { clearTimeout(timer); delete (window as Json)[cb]; s.remove(); };
      const fail = () => { done(); delete booklogCache[key]; reject(new Error("booklog")); };  // 次に開いたとき取り直す
      const https = (u: unknown) => typeof u === "string" && u.startsWith("https://");
      (window as Json)[cb] = (res: Json) => {
        done();
        resolve((res && res.books || []).filter((b: Json) => https(b.url) && https(b.image))
          .map((b: Json) => ({ url: b.url, image: b.image, title: String(b.title || "") })));
      };
      const timer = setTimeout(fail, 10000);   // 返事が来ないまま待ち続けない
      s.onerror = fail;                        // 通信エラー・404 など
      // 200 で届いたのに callback が呼ばれなかった（空の応答など）。callback は script の実行中に呼ばれるので、load 時点で残っていれば未呼び出し
      s.onload = () => { if ((window as Json)[cb]) fail(); };
      s.src = "https://api.booklog.jp/v2/json/" + encodeURIComponent(user) +
        "?count=" + encodeURIComponent(count) + "&status=" + encodeURIComponent(status) + "&callback=" + cb;
      document.head.append(s);
    }));
  }

  // パネルに出す画像（Spotify）。開く前に読んでおき、開いたときはその <img> をそのまま使う。
  // 古くなったら（IMAGE_TTL 超え）読み直す。失敗した画像は捨てて、次に開いたとき取り直す。
  const IMAGE_TTL = 5 * 60 * 1000;
  const imageCache: Record<string, any> = {};   // url -> { img, at, failed }
  function imageFor(url: string, size?: number[]) {
    const hit = imageCache[url];
    if (hit && !hit.failed && Date.now() - hit.at < IMAGE_TTL) return hit.img;
    const img = new Image(), entry = (imageCache[url] = { img, at: Date.now(), failed: false });
    if (size) {                              // 届くまでは同じ縦横比の枠を取って、高さが跳ねないようにする
      img.style.width = "100%"; img.style.aspectRatio = size[0] + " / " + size[1];
      img.addEventListener("load", () => { img.style.width = ""; img.style.aspectRatio = ""; });
    }
    img.addEventListener("error", () => {    // 取れなければ画像（とそのリンク）ごと消す
      entry.failed = true; (img.closest(".image-link") || img).remove();
    });
    img.src = url;
    return img;
  }

  // パネルを開く前に、画像と本の一覧・表紙を読んでおく（開いたときにはもう手元にある状態にする）。
  // 部屋の絵やフォントと回線を取り合わないよう、ページを読み終えて手が空いてから始める。
  // その前にパネルを開いたら、開いたときに取りに行く
  const preloaded: HTMLImageElement[] = [];
  function preloadPanels() {
    Object.values(items).filter((it) => it.image).forEach((it) => imageFor(it.image, it.imageSize));
    Object.values(items).filter((it) => it.booklog).forEach((it) => {
      loadBooklog(it.booklog)
        .then((books: Json) => books.forEach((b: Json) => { const im = new Image(); im.src = b.image; preloaded.push(im); }))
        .catch(() => {});                    // 失敗はパネルを開いたときに改めて扱う
    });
    if (window.FILMARKS && Object.values(items).some((it) => it.filmarks)) {
      window.FILMARKS.works.forEach((w: Json) => { const im = new Image(); im.src = w.image; preloaded.push(im); });
    }
    if (window.LIVES && Object.values(items).some((it) => it.lives)) {
      window.LIVES.lives.forEach((l: Json) => { if (l.image) { const im = new Image(); im.src = l.image; preloaded.push(im); } });
    }
    if (window.CHECKINS && Object.values(items).some((it) => it.checkins)) {
      window.CHECKINS.checkins.forEach((c: Json) => { const im = new Image(); im.src = c.photos[0].url; preloaded.push(im); });
    }
    if (window.LIKES && Object.values(items).some((it) => it.likes)) {
      window.LIKES.stickers.forEach((s: Json) => { if (s.image) { const im = new Image(); im.src = s.image; preloaded.push(im); } });
    }
    if (window.GITHUB && Object.values(items).some((it) => it.github)) {
      window.GITHUB.repos.forEach((r: Json) => { const im = new Image(); im.src = r.image; preloaded.push(im); });
    }
  }
  const whenIdle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1000));
  if (document.readyState === "complete") whenIdle(preloadPanels);
  else window.addEventListener("load", () => whenIdle(preloadPanels), { once: true });

  const idOf = (e: Event) => { const el = closestOf(e, "span[data-id]"); return el?.dataset.id ?? null; };
  pre.addEventListener("mouseover", (e) => setHot(idOf(e)));
  pre.addEventListener("mouseleave", () => setHot(null));
  pre.addEventListener("click", (e) => {
    if (String(window.getSelection())) return;   // 文字を選択しただけのときは開かない
    const id = idOf(e); if (id) open(id);
  });
  document.getElementById("panel-close")!.addEventListener("click", () => panel.close());
  { const id = itemInURL(); if (id) open(id, { fromHistory: true }); }   // ?item=<id> で来たら、そのパネルを開いて始める
  panel.addEventListener("click", (e) => { if (e.target === panel) panel.close(); });
  panel.addEventListener("keydown", (e) => {        // 日記帳は ← → でもめくれる。シール帳は ← → でページかシールを送り、Esc でまず詳細を閉じる
    const book = (panel.querySelector(".book") as HTMLElement | null);
    if (book?.key?.(e)) { e.preventDefault(); return; }
    const diary = (panel.querySelector(".diary") as HTMLElement | null);
    if (!diary || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault(); diary.turn?.(e.key === "ArrowLeft" ? -1 : 1);
  });

  // ---- 小物の一覧（カード） ----------------------------------------
  // パネルにリンクのほかの中身（画像、表紙、草、日記など）が出るか。open() が中身を出す条件と揃える
  const hasPanelContent = (it: Json) => !!(it.image || it.booklog
    || (it.filmarks && window.FILMARKS && window.FILMARKS.works.length)
    || (it.github && window.GITHUB)
    || (it.posts && window.POSTS && window.POSTS.posts.length)
    || (it.sleep && window.SLEEP && window.SLEEP.nights.some(Boolean))
    || (it.diary && window.DIARY && window.DIARY.pages.length)
    || (it.lives && window.LIVES && window.LIVES.total)
    || (it.likes && window.LIKES && window.LIKES.stickers.length));
  const thingsEl = document.getElementById("things")!;
  const cards = Object.entries(items).map(([id, it]) => {
    const li = document.createElement("li");
    li.className = "thing";
    // カード全体（寄りの AA と名前）が 1 つのボタンで、押すと部屋の小物と同じくパネルを開く。
    // パネルにリンクしか出ない小物は、カードを押すとそのリンクを直接開く
    const inner = `<pre class="crop" aria-hidden="true"></pre><h3></h3>`;
    if (it.links && it.links.length && !hasPanelContent(it)) {
      li.innerHTML = `<a class="card" target="_blank" rel="noopener">${inner}</a>`;
      (li.querySelector("a.card") as HTMLAnchorElement).href = it.links[0].url;
    } else {
      li.innerHTML = `<button type="button" class="card">${inner}</button>`;
      li.querySelector("button.card")!.addEventListener("click", () => open(id));
    }
    li.querySelector("h3")!.textContent = it.title;
    const crop = li.querySelector("pre.crop")!;
    thingsEl.append(li);
    return { id, li, crop, done: false };
  });


  // ---- 寄りの AA: 小物のまわりだけを高い解像度で描いたもの ----------------
  // 枠の大きさは CSS（.thing pre.crop）が決める
  thingsEl.style.setProperty("--crop-w", String(Scene.CROP_W));
  thingsEl.style.setProperty("--crop-h", String(Scene.CROP_H));
  thingsEl.style.setProperty("--cell", String(CELL_ASPECT));
  // 全体の絵の陰影（小物の範囲を出すのに使う）。ここで描いたときは描き終わりに入れる
  let sceneP: Promise<ReturnType<typeof Scene.stylize>> | null = null;
  const sceneOf = () => sceneP ||= Scene.render(COLS, ROWS, CELL_ASPECT, null).then((b) => Scene.stylize(b, STYLE));
  // ビルドで描いておいたもの（art/<文字数>/<小物の id>.html）を使う。取れなかったときと ?style= のときはここで描く
  const builtCrop = (id: string) => !prebuilt ? Promise.resolve(null)
    : fetch(`art/${COLS}/${encodeURIComponent(id)}.html`).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  async function drawnCrop(id: string) {
    const sc = await sceneOf();
    const b = Scene.boxesOf(sc, items)[id];
    return b ? Scene.cropHTML(id, b, COLS, ROWS, STYLE) : "";
  }

  // ---- 部屋の絵 --------------------------------------------------------
  // 文字の幅はフォントが届いてから測り直す（描くのは待たない）
  document.fonts.load('12px "JetBrains Mono"').catch(() => {}).then(measure);
  if (!prebuilt) {
    // ここで描くときは、上から少しずつ現像する
    try { await document.fonts.load('12px "JetBrains Mono"'); } catch (_) {}
    let shown = 0;
    const base = await Scene.render(COLS, ROWS, CELL_ASPECT, (y, part) => new Promise((res) => {
      const sc = Scene.stylize(part, STYLE, y + 1);
      let html = "";
      for (; shown <= y; shown++) html += (shown ? "\n" : "") + rowHTML(sc, shown);
      pre.insertAdjacentHTML("beforeend", html);
      requestAnimationFrame(res);
    }));
    // 全行がそろってから、隣の行を参照する処理（輪郭のほんのり強調）込みで描き直す
    const sc = Scene.stylize(base, STYLE);
    sceneP = Promise.resolve(sc);
    pre.innerHTML = Scene.roomHTML(sc, items);
  }
  indexSpans();
  pre.dataset.ready = "1";             // 描き終わり（確認用の目印）

  // スクロールして見えてきたカードから順に、寄りの AA を入れてふわっと出す
  
  let queue: Promise<unknown> = Promise.resolve();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const card = cards.find((c) => c.li === e.target)!;
      io.unobserve(card.li);
      card.li.classList.add("in");
      const built = builtCrop(card.id);    // 読み込みはすぐ始め、入れるのは見えた順に 1 枚ずつ
      queue = queue.then(async () => {
        const html = (await built) ?? await drawnCrop(card.id);
        card.crop.innerHTML = html;
      }).then(() => new Promise(requestAnimationFrame));
    }
  }, { rootMargin: "0px 0px 200px 0px" });
  cards.forEach((c) => io.observe(c.li));
});
