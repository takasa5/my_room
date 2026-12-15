// 公開している Notion サイト（*.notion.site）が使う API を、トークンなしで読む（scripts/fetch/posts.ts などと同じ）。
// 公式の API ではないので、Notion 側が変わると取れなくなることがある。
export const SITE = "https://abstracted-lancer-5f0.notion.site";

// データベースの行（ページ）を全部と、列の定義
export async function queryCollection(collection: string, view: string, limit = 1000) {
  const res = await fetch(`${SITE}/api/v3/queryCollection`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "my_room" },
    body: JSON.stringify({
      collection: { id: collection },
      collectionView: { id: view },
      loader: { type: "reducer", reducers: { collection_group_results: { type: "results", limit } }, searchQuery: "", userTimeZone: "Asia/Tokyo" },
    }),
  });
  if (!res.ok) throw new Error(`Notion: HTTP ${res.status}`);
  const body = await res.json();
  const ids = body.result?.reducerResults?.collection_group_results?.blockIds;
  if (!Array.isArray(ids)) throw new Error("Notion: 一覧が返ってこなかった");
  const schema = unwrap(body.recordMap?.collection?.[collection])?.schema;
  if (!schema) throw new Error("Notion: データベースの列の定義が返ってこなかった");
  const pages: Json[] = ids.map((id: string) => unwrap(body.recordMap.block?.[id])).filter((b: Json) => b && b.alive !== false && b.type === "page");
  const keyOf = (name: string) => Object.keys(schema).find((k) => schema[k].name === name);
  return { pages, schema, keyOf };
}

// recordMap の値は { value: {...} } か { value: { value: {...} } } のどちらかで来る
const unwrap = (r: Json) => (r && r.value && r.value.value) || (r && r.value);
export const text = (prop: Json) => (prop || []).map((seg: Json) => seg[0]).join("");
// 日付の列の値（YYYY-MM-DD）
export const dateProp = (prop: Json): string | undefined => (prop || []).flatMap((seg: Json) => seg[1] || []).find((f: Json) => f[0] === "d")?.[1]?.start_date;
// 作った日（日本時間の YYYY-MM-DD）
export const createdDate = (b: Json) => new Date(b.created_time + 9 * 3600e3).toISOString().slice(0, 10);
