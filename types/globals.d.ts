// ページが読むスクリプトが window に置くもの。中身の形は scripts/check-data.ts が確かめるので、ここでは名前だけを知らせる
interface Window {
  ROOM_DATA: Json;
  FILMARKS: Json;
  GITHUB: Json;
  POSTS: Json;
  DIARY: Json;
  SLEEP: Json;
  LIVES: Json;
  CHECKINS: Json;
  LIKES: Json;
  LIKES_LAYOUT: Json;
  RECAP?: Json;
  RECAP_FILES?: Record<string, string[]>;      // 年ごとにある recap/<年>/*.js の名前（scripts/build-site.ts が recap.html に入れる）                                 // 年間まとめ（recap/<年>/*.js が足していく）
  // 計測（GoatCounter）。E2E では数えた中身を __counted に残す偽物に差し替える
  goatcounter?: { count: (vars: unknown) => void };
  __counted?: unknown[];
}

// app.ts がパネルの要素に付ける、キー操作を受ける関数
interface HTMLElement {
  turn?: (d: number) => void;                  // 日記帳: ← → でめくる
  key?: (e: KeyboardEvent) => boolean;         // シール帳: 受け取ったキーを使ったら true
}

// 外部の API・HTML から読んだ値と、ページが読むデータファイルの中身。形は保証されないので any で受け、使う所や scripts/check-data.ts で確かめる
type Json = any;
