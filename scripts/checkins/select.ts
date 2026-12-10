// Foursquare のチェックイン（新しい順でなくてもよい）から、checkins.js に入れるものを選ぶ。fetch.ts が使う。
//   - recent: 直近 days 日のチェックイン（除外した市区町村のものは入れない）。checkins.js にはその数だけを出す
//   - shown: 写真を付けたチェックインの新しいものから max 件（直近 days 日より前のものも含む）
// 除外した市区町村のものは、どちらにも入れない。
import { isExcluded, type Location } from "./exclude.ts";

type Checkin = { createdAt: number, venue?: { location?: Location }, photos?: { items?: unknown[] } };

export function selectCheckins<T extends Checkin>(items: T[], { now, days, max, excludes }: { now: number, days: number, max: number, excludes: string[][] }) {
  const after = now - days * 86400;
  const kept = items.filter((c) => c.venue && !isExcluded(c.venue.location, excludes));
  return {
    recent: kept.filter((c) => c.createdAt >= after),
    shown: kept.filter((c) => c.photos?.items?.length).sort((a, b) => b.createdAt - a.createdAt).slice(0, max),
  };
}
