// Foursquare の v2 API（users/self/checkins）を読む部分と、場所の市区町村の書き方。fetch.ts と scripts/recap/checkins-review.ts が使う。
// Secret の FOURSQUARE_TOKEN（期限のないアクセストークン）で読む。トークンは URL に入るので、URL はどこにも出さない。
import type { Location } from "./exclude.ts";

const API = "https://api.foursquare.com/v2";
const VERSION = "20261208";                  // v2 API の版（この日付の時点の応答の形で返ってくる）
export const PAGE = 250;                     // 1 回に取る数（API の上限）

// 新しい順に offset 件目から PAGE 件。afterTimestamp・beforeTimestamp（秒）で期間を絞れる
export async function fetchPage(offset: number, range: { afterTimestamp?: number, beforeTimestamp?: number } = {}) {
  const token = process.env.FOURSQUARE_TOKEN;
  if (!token) throw new Error("FOURSQUARE_TOKEN がない");
  const url = new URL(`${API}/users/self/checkins`);
  const params = new URLSearchParams({ oauth_token: token, v: VERSION, limit: String(PAGE), offset: String(offset), sort: "newestfirst" });
  for (const [k, v] of Object.entries(range)) if (v !== undefined) params.set(k, String(v));
  url.search = params.toString();
  const res = await fetch(url, { headers: { "User-Agent": "my_room" } });
  // エラーの中身（meta.errorType）だけを出す。URL にはトークンが入るので出さない
  if (!res.ok) throw new Error(`Foursquare: HTTP ${res.status} ${(await res.json().catch(() => ({}))).meta?.errorType ?? ""}`.trim());
  const items = (await res.json()).response?.checkins?.items;
  if (!Array.isArray(items)) throw new Error("Foursquare: チェックインの一覧が返ってこなかった");
  return items as Json[];
}

// その場所の時刻での日付（YYYY-MM-DD）。timeZoneOffset は分
export const dateOf = (c: Json) => new Date((c.createdAt + (c.timeZoneOffset || 0) * 60) * 1000).toISOString().slice(0, 10);

// 市区町村。city が「東京」のように都道府県と同じ粒度で入っていることがあるので、
// そのときは formattedAddress の「港区, 東京都」の行から取る。海外は「都市, 国」
export function placeOf(loc: Location = {}) {
  if (loc.cc && loc.cc !== "JP") return [loc.city || loc.state, loc.country].filter(Boolean).join(", ");
  const line = (loc.formattedAddress || []).find((l) => loc.state && l.endsWith(", " + loc.state));
  const city = line ? line.slice(0, -(", " + loc.state).length) : loc.city;
  return [loc.state, city && city !== loc.state && !loc.state?.startsWith(city) ? city : ""].filter(Boolean).join(" ");
}
