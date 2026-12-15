// 年間まとめのライブ（Notion の Lives）を recap/<年>/lives.js に書く。
//   使い方: node scripts/recap/lives.ts [年]
import { SITE, dateProp, queryCollection, text } from "./notion.ts";
import { summarizeLives, type Live } from "./summarize.ts";
import { writeRecap, yearArg } from "./write.ts";

const year = yearArg(process.argv[2]);
const { pages, keyOf } = await queryCollection("3b83cdf7-c025-4d48-ae56-0f3baef5e50d", "0666f93a-02f6-4773-90ae-3652a2a49244");   // 🎤 ライブ履歴
const DATE = keyOf("Date"), ARTISTS = keyOf("Artists"), VENUE = keyOf("Venue");
if (!DATE) throw new Error("Notion: Date の列が見つからない");

const lives: Live[] = pages.filter((b) => dateProp(b.properties?.[DATE])).map((b) => {
  const live: Live = {
    title: text(b.properties?.title).trim() || "（無題）",
    url: `${SITE}/${b.id.replaceAll("-", "")}`,
    date: dateProp(b.properties?.[DATE])!,
    artists: ARTISTS ? text(b.properties?.[ARTISTS]).split(",").map((t: string) => t.trim()).filter(Boolean) : [],
    venue: VENUE ? text(b.properties?.[VENUE]).trim() : "",
  };
  const cover = b.format?.page_cover;
  if (typeof cover === "string" && cover.startsWith("attachment:")) {
    live.image = `${SITE}/image/${encodeURIComponent(cover)}?table=block&id=${b.id}&spaceId=${b.space_id}&width=400&cache=v2`;
    const pos = b.format?.page_cover_position;
    live.position = typeof pos === "number" && pos >= 0 && pos <= 1 ? Math.round(pos * 100) / 100 : 0.5;
  }
  return live;
});
if (!lives.length) throw new Error("Notion: ライブが 1 件も取れなかった");

const out = summarizeLives(lives, year);
writeRecap(year, "lives", "scripts/recap/lives.ts", out);
console.log(`${year} 年のライブ ${out.lives.length} 本を recap/${year}/lives.js に書いた`);
