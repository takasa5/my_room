// 年間まとめ（recap.html）。recap/<年>/*.js（scripts/recap/*.ts が生成）を読み、ストーリー風に 1 枚ずつ送るスライドにする。
// 年は ?year=2026 で選ぶ（省くと body の data-year）。ないデータのスライドは飛ばす。
// どの年にどのファイルがあるかは、scripts/build-site.ts が window.RECAP_FILES に入れておく（ないファイルを読みに行かないように）。
// 左 1/3 を押すと戻る、残りを押すと進む。← → でも動く。長押し・Space で止まる。

const SOURCES = ["lives", "sleep", "checkins", "notes", "films"];
const DURATION = 7000;   // 1 枚を出す時間（ミリ秒）

type Recap = { lives?: Json, sleep?: Json, checkins?: Json, notes?: Json, films?: Json };

const deck = document.getElementById("deck")!;
const year = Number(new URLSearchParams(location.search).get("year")) || Number(document.body.dataset.year);

// ---- 小さな道具 ----
function h(tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string | null | false)[]) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const k of kids) if (k) el.append(k);
  return el;
}
const kicker = (t: string) => h("p", { class: "kicker" }, t);
const big = (n: number | string, unit: string) => h("p", { class: "big" }, String(n), h("small", {}, unit));
const note = (t: string) => h("p", { class: "note" }, t);
const stat = (n: number | string, label: string) => h("div", { class: "stat" }, h("b", {}, String(n)), h("span", {}, label));
const clock = (m: number) => { const t = ((m % 1440) + 1440) % 1440; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
const hm = (m: number) => `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ""}`;
const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

// 文字の棒グラフ。hot の行だけ色を変える
function bars(rows: { label: string, value: number, text?: string, hot?: boolean }[]) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return h("ul", { class: "bars" }, ...rows.map((r) => h("li", r.hot ? { class: "hot" } : {},
    h("span", {}, r.label),
    h("span", { class: "bar" }, h("i", { style: `width:${(r.value / max) * 100}%` })),
    h("span", {}, r.text ?? String(r.value)))));
}
// 月ごとなどの縦の棒（12 本くらいまで）
function columns(rows: { label: string, value: number, hot?: boolean }[]) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return h("div", { class: "cols" }, ...rows.map((r) => h("div", r.hot ? { class: "hot" } : {},
    h("i", { style: `height:${(r.value / max) * 100}%`, title: String(r.value) }), h("span", {}, r.label))));
}
const rank = (rows: { name: string, sub: string }[]) => h("ol", { class: "rank" }, ...rows.map((r) => h("li", {}, r.name, h("span", {}, r.sub))));

// ---- スライド ----
type Slide = { label: string, body: (Node | string | null | false)[] };

function slides(r: Recap): Slide[] {
  const out: Slide[] = [];
  const { lives, sleep, checkins, notes, films } = r;

  out.push({ label: "表紙", body: [
    h("div", { class: "grow" }),
    kicker("my room recap"),
    h("p", { class: "big" }, String(year)),
    h("h2", {}, "この 1 年、部屋の外で\n何をしていたか"),
    note("右を押すと進み、左を押すと戻ります"),
  ] });

  const tiles = [
    lives && stat(lives.count, "本のライブ"),
    checkins && stat(checkins.places, "か所に行った"),
    films && stat(films.count, "本の映画"),
    sleep && stat(hm(sleep.sleep), "平均の睡眠"),
    notes && stat(notes.posts.length + notes.diaryPages, "本の投稿と日記"),
  ].filter(Boolean) as Node[];
  if (tiles.length) out.push({ label: "数字で", body: [kicker("in numbers"), h("h2", {}, `${year} 年を数字で`), h("div", { class: "stats" }, ...tiles)] });

  if (lives?.count) {
    const best = Math.max(...lives.years.map((y: [number, number]) => y[1]));
    out.push({ label: "ライブ", body: [
      kicker("lives"),
      h("h2", {}, "ライブに行った回数"),
      big(lives.count, "本"),
      note(lives.rank === 1 ? "これまででいちばん多い年でした" : `これまでで ${lives.rank} 番目に多い年でした（いちばんは ${best} 本）`),
      bars(lives.years.slice(-8).map(([y, n]: [number, number]) => ({ label: String(y), value: n, hot: y === year }))),
      note(`通算 ${lives.total} 本${lives.total % 100 ? `。${Math.ceil(lives.total / 100) * 100} 本まであと ${100 - (lives.total % 100)} 本` : ""}`),
    ] });
    out.push({ label: "ライブの内訳", body: [
      kicker("lives"),
      lives.topArtist && h("h2", {}, `いちばん観たのは\n${lives.topArtist.name}（${lives.topArtist.count} 回）`),
      h("div", { class: "stats" },
        stat(lives.artists, "組のアーティスト"),
        stat(lives.newArtists, "組をはじめて観た"),
        stat(lives.venues, "か所の会場"),
        lives.topVenue && stat(lives.topVenue.count, `回 ${lives.topVenue.name}`)),
      h("div", { class: "stubs grow" }, ...lives.lives.slice().reverse().map((l: Json) =>
        h("div", { class: "stub" }, h("span", {}, md(l.date)), h("b", {}, l.artists.join(" / ") || l.title), h("span", {}, l.venue)))),
    ] });
  }

  if (films?.count) {
    out.push({ label: "映画", body: [
      kicker("movies"),
      h("h2", {}, "観た映画"),
      big(films.count, "本"),
      films.average != null && note(`平均のスコアは ${films.average.toFixed(1)}`),
      films.top?.length && h("h2", {}, "いちばんよかった"),
      films.top?.length && rank(films.top.map((f: Json) => ({ name: f.title, sub: f.rating != null ? `★${f.rating.toFixed(1)}` : "" }))),
    ] });
  }

  if (sleep) {
    out.push({ label: "睡眠", body: [
      kicker("sleep"),
      h("h2", {}, "平均の睡眠時間"),
      h("p", { class: "big" }, String(Math.floor(sleep.sleep / 60)), h("small", {}, "時間"), String(sleep.sleep % 60), h("small", {}, "分")),
      h("div", { class: "stats" }, stat(clock(sleep.bed), "平均の入眠"), stat(clock(sleep.wake), "平均の起床")),
      // 曜日の差は数十分なので、いちばん短い曜日の 1 時間下から描く
      bars(sleep.weekdays.map((m: number | null, i: number) => ({
        label: `${WEEK[i]}曜の夜`, value: m == null ? 0 : m - (Math.min(...sleep.weekdays.filter((x: number | null) => x != null)) - 60),
        text: m == null ? "-" : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`, hot: m === Math.max(...sleep.weekdays.filter((x: number | null) => x != null)),
      }))),
      note(`いちばん夜ふかしは ${md(sleep.latest.date)} の夜（${clock(sleep.latest.bed)} に寝た）。いちばん長く眠ったのは ${md(sleep.longest.date)} の夜（${hm(sleep.longest.sleep)}）`),
    ] });
  }

  if (checkins?.count) {
    out.push({ label: "チェックイン", body: [
      kicker("check-ins"),
      h("h2", {}, "行った場所"),
      big(checkins.places, "か所"),
      note(`${checkins.days} 日、${checkins.count} 回のチェックイン。${checkins.prefectures.length} 都道府県${checkins.countries.length ? `と ${checkins.countries.length} か国` : ""}`),
      bars([...checkins.prefectures, ...checkins.countries].slice(0, 8).map((p: Json) => ({ label: p.name, value: p.count }))),
      columns(checkins.months.map((n: number, i: number) => ({ label: String(i + 1), value: n, hot: n === Math.max(...checkins.months) }))),
      note("月ごとのチェックイン"),
    ] });
    out.push({ label: "よく行った", body: [
      kicker("check-ins"),
      checkins.topVenue && h("h2", {}, `いちばん行ったのは\n${checkins.topVenue.name}（${checkins.topVenue.count} 回）`),
      h("h2", {}, "よく行ったところ"),
      rank(checkins.categories.map((c: Json) => ({ name: c.name, sub: `${c.count} 回` }))),
    ] });
  }

  const day = busiestDay(r);
  if (day) out.push({ label: "いちばん濃かった日", body: [
    kicker("the day"),
    h("h2", {}, "いちばん濃かった日"),
    big(md(day.date), ""),
    h("ul", { class: "rank" }, ...day.what.map((w) => h("li", {}, w))),
  ] });

  if (notes && (notes.posts.length || notes.diaryPages)) out.push({ label: "書いたもの", body: [
    kicker("notes"),
    h("h2", {}, "書いたもの"),
    h("div", { class: "stats" }, stat(notes.posts.length, "本の投稿"), stat(notes.diaryPages, "見開きの日記")),
    ...notes.posts.map((p: Json) => h("a", { href: p.url, target: "_blank", rel: "noopener" }, `${md(p.date)} ${p.title}`)),
  ] });

  out.push({ label: "おわり", body: [
    h("div", { class: "grow" }),
    kicker("see you"),
    h("h2", {}, `${year} 年、おつかれさまでした`),
    h("div", { class: "stats" }, ...tiles.map((t) => t.cloneNode(true))),
    h("a", { href: "./" }, "my room にもどる"),
  ] });
  return out;
}

// チェックインの多い日・ライブ・投稿を重ねて、いちばん出来事の多かった日
function busiestDay({ lives, checkins, notes, films }: Recap) {
  const days = new Map<string, { score: number, what: string[] }>();
  const add = (date: string, score: number, what: string) => {
    const d = days.get(date) ?? { score: 0, what: [] };
    d.score += score; d.what.push(what); days.set(date, d);
  };
  for (const d of checkins?.topDays ?? []) add(d.date, d.count, `${d.count} 回チェックイン`);
  for (const l of lives?.lives ?? []) add(l.date, 10, `ライブ: ${l.artists.join(" / ") || l.title}`);
  for (const p of notes?.posts ?? []) add(p.date, 5, `投稿: ${p.title}`);
  for (const f of films?.dated ?? []) add(f.date, 5, `映画: ${f.title}`);
  const [date, d] = [...days].sort((a, b) => b[1].score - a[1].score)[0] ?? [];
  return date && d.what.length > 1 ? { date, what: d.what } : null;
}

// ---- 送る ----
function start(list: Slide[]) {
  const bar = document.getElementById("bars")!;
  const els = list.map((s) => {
    const el = h("section", { class: "slide", "aria-label": s.label }, ...s.body);
    el.querySelectorAll("h2").forEach((t) => { t.innerHTML = t.textContent!.split("\n").map((x) => x.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)).join("<br>"); });
    deck.append(el);
    bar.append(h("i"));
    return el;
  });
  deck.style.setProperty("--dur", `${DURATION}ms`);
  let i = 0, timer = 0, paused = false;
  const show = (n: number) => {
    i = Math.max(0, Math.min(els.length - 1, n));
    els.forEach((el, k) => el.classList.toggle("on", k === i));
    [...bar.children].forEach((b, k) => { b.className = k < i ? "done" : k === i ? "now" : ""; });
    // アニメーションを最初からにする
    const now = bar.children[i] as HTMLElement; now.style.animation = "none"; void now.offsetWidth; now.style.animation = "";
    clearTimeout(timer);
    if (!paused && i < els.length - 1) timer = window.setTimeout(() => show(i + 1), DURATION);
  };
  const pause = (p: boolean) => { paused = p; deck.classList.toggle("paused", p); if (p) clearTimeout(timer); else show(i); };
  deck.querySelector(".tap.prev")!.addEventListener("click", () => show(i - 1));
  deck.querySelector(".tap.next")!.addEventListener("click", () => show(i + 1));
  addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(i + 1);
    else if (e.key === "ArrowLeft") show(i - 1);
    else if (e.key === " ") { e.preventDefault(); pause(!paused); }
  });
  // 長押しのあいだは止める（離したときの click では送らない）
  let hold = 0, held = false;
  deck.addEventListener("pointerdown", () => { held = false; hold = window.setTimeout(() => { held = true; pause(true); }, 300); });
  deck.addEventListener("pointerup", () => { clearTimeout(hold); if (held) pause(false); });
  deck.addEventListener("click", (e) => { if (held) { e.stopPropagation(); held = false; } }, true);
  show(0);
  deck.dataset.ready = "1";
}

// recap/<年>/<名前>.js を全部読む（ないものは飛ばす）
function load(name: string) {
  return new Promise<void>((resolve) => {
    const s = document.createElement("script");
    s.src = `recap/${year}/${name}.js`;
    s.onload = s.onerror = () => resolve();
    document.head.append(s);
  });
}
await Promise.all((window.RECAP_FILES ? window.RECAP_FILES[year] ?? [] : SOURCES).map(load));
const recap: Recap = window.RECAP ?? {};
if (!Object.keys(recap).length) { document.getElementById("empty")!.hidden = false; deck.dataset.ready = "1"; }
else start(slides(recap));

export {};
