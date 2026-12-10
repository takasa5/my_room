// ページが読むスクリプトが window に置くもの。中身の形は scripts/check-data.ts が確かめるので、ここでは名前だけを知らせる
interface Window {
  ROOM_DATA: any;
  FILMARKS: any;
  GITHUB: any;
  POSTS: any;
  DIARY: any;
  SLEEP: any;
  LIVES: any;
  CHECKINS: any;
  LIKES: any;
  LIKES_LAYOUT: any;
  // 計測（GoatCounter）。E2E では数えた中身を __counted に残す偽物に差し替える
  goatcounter?: { count: (vars: unknown) => void };
  __counted?: unknown[];
}

// app.ts がパネルの要素に付ける、キー操作を受ける関数
interface HTMLElement {
  turn?: (d: number) => void;                  // 日記帳: ← → でめくる
  key?: (e: KeyboardEvent) => boolean;         // シール帳: 受け取ったキーを使ったら true
}
