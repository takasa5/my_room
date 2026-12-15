// 年間まとめの「書いたもの」（Notion の Posts の公開済みの投稿と、Paper Diary のページ）の数を recap/<年>/notes.js に書く。
//   使い方: node scripts/recap/notes.ts [年]
import { SITE, createdDate, dateProp, queryCollection, text } from "./notion.ts";
import { writeRecap, yearArg } from "./write.ts";

const year = yearArg(process.argv[2]);

// Posts（scripts/fetch/posts.ts と同じ見分け方で公開済みだけ。日付は作った日）
const posts = await queryCollection("e7f45df4-2036-447b-82e7-ac638137d4fd", "acd0eb82-5342-41a9-aa7f-becdef4dd8c7");
const PUBLISHED = posts.keyOf("Published");
if (!PUBLISHED) throw new Error("Notion: Published の列が見つからない");
const pub = posts.schema[PUBLISHED];
const doneIds = new Set((pub.groups || []).filter((g: Json) => g.name === "Complete").flatMap((g: Json) => g.optionIds || []));
const doneValues = new Set((pub.options || []).filter((o: Json) => doneIds.has(o.id)).map((o: Json) => o.value));
if (!doneValues.size) throw new Error("Notion: Published の「公開済み」にあたる値が見つからない");
const published = posts.pages
  .filter((b) => doneValues.has(text(b.properties?.[PUBLISHED]) || pub.defaultOption) && createdDate(b).startsWith(`${year}-`))
  .map((b) => ({ title: text(b.properties?.title).trim() || "（無題）", url: `${SITE}/${b.id.replaceAll("-", "")}`, date: createdDate(b) }))
  .sort((a, b) => (a.date < b.date ? -1 : 1));

// Paper Diary（Start の日付。なければ作った日）
const diary = await queryCollection("18d8baf3-c04b-80fd-8d2e-000b84bc6617", "18d8baf3-c04b-8086-ac9a-000cfd4fe4d2", 500);
const START = diary.keyOf("Start");
if (!START) throw new Error("Notion: Start の列が見つからない");
const diaryPages = diary.pages.filter((b) => (dateProp(b.properties?.[START]) || createdDate(b)).startsWith(`${year}-`)).length;

writeRecap(year, "notes", "scripts/recap/notes.ts", { year, posts: published, diaryPages });
console.log(`${year} 年の投稿 ${published.length} 件と日記のページ数を recap/${year}/notes.js に書いた`);
