// Likes / Dislikes（マグカップのパネル）。手で書く。置き場所は likes-layout.js（ページの ?item=mug&edit で並べて書き出す）。
//
// stickers: シール 1 枚ずつ。
//   name   名前（likes-layout.js はこの名前で置き場所を引く。変えると置き場所が自動に戻る）
//   shape  "cut"   背景を抜いた画像（輪郭に白フチ）
//          "photo" 写真（白枠の角丸）
//          "round" 丸（白い縁）
//          "label" 画像なし。名前を書いたラベルシール（image を書かない）
//   image  likes/ の画像。写真は scripts/make-sticker.py で作る。絵は Fluent Emoji（likes/fluent-emoji-LICENSE.txt）
//   tag    任意。詳細のメモに小さく出す
//   note   任意。ひとこと
//   link   任意。{ label, url }。詳細のメモに「↗」で出す
//   credit 任意。権利表記（CC BY の写真や、グッズの © など）。詳細のメモに小さく出す
//   kira   任意。true でキラシール（絵の上に虹の箔。乗せると光る。詳細のメモを出している間は消す）
// dislikes: 文字だけ。右上の「Dislikes →」で開く画面に「剥がした跡」として並べる
window.LIKES = {
  stickers: [
    { name: "いくら", shape: "cut", image: "likes/ikura.webp", tag: "食べ物" },
    { name: "もつ煮", shape: "cut", image: "likes/motsuni.webp", tag: "食べ物" },
    { name: "もつ鍋", shape: "cut", image: "likes/motsunabe.webp", tag: "食べ物" },
    { name: "熊本マー油ラーメン", shape: "cut", image: "likes/ramen.webp", tag: "食べ物" },
    { name: "魚粉", shape: "cut", image: "likes/gyofun.webp", tag: "食べ物" },
    { name: "いちごミルク", shape: "cut", image: "likes/ichigo-milk.webp", tag: "食べ物" },
    { name: "桃", shape: "cut", image: "likes/momo.webp", tag: "食べ物" },
    { name: "メリンガータ（サイゼリヤ）", shape: "cut", image: "likes/meringata.webp", tag: "食べ物" },
    { name: "ポテトサラダ", shape: "cut", image: "likes/potesara.webp", tag: "食べ物" },
    { name: "納豆パスタ", shape: "cut", image: "likes/natto-pasta.webp", tag: "食べ物" },
    { name: "ヴィシソワーズ", shape: "cut", image: "likes/vichyssoise.webp", tag: "食べ物" },
    { name: "アイスコンフェクト", shape: "cut", image: "likes/ice-confect.webp", tag: "食べ物" },
    { name: "デリース", shape: "cut", image: "likes/delice.webp", tag: "食べ物" },
    { name: "ラブポーションサーティーワン", shape: "cut", image: "likes/love-potion.webp", tag: "食べ物" },
    { name: "タル鶏天ぶっかけうどん", shape: "cut", image: "likes/toriten-udon.webp", tag: "食べ物" },
    { name: "イノベーティブフュージョン", shape: "cut", image: "likes/fusion.webp", tag: "食べ物" },
    { name: "ゼッポリーニ", shape: "cut", image: "likes/zeppole.webp", tag: "食べ物" },
    { name: "アヒージョ", shape: "cut", image: "likes/ajillo.webp", tag: "食べ物" },
    { name: "ロシアンティー", shape: "cut", image: "likes/russian-tea.webp", tag: "食べ物" },
    { name: "油炸花巻", shape: "cut", image: "likes/huajuan.webp", tag: "食べ物" },
    { name: "チョコチャンククッキー", shape: "cut", image: "likes/cookie.webp", tag: "食べ物" },
    { name: "自由", shape: "cut", image: "likes/jiyu.webp", tag: "概念" },
    { name: "三角形", shape: "cut", image: "likes/sankaku.webp", tag: "概念" },
    { name: "夕暮れ", shape: "cut", image: "likes/yugure.webp", tag: "概念" },
    { name: "ティーツリーの香り", shape: "cut", image: "likes/tea-tree.webp", tag: "概念" },
    { name: "英語の原題をカタカナと中点で書くやつ", shape: "label", tag: "概念" },
    { name: "川（河川敷）", shape: "cut", image: "likes/kasenjiki.webp", tag: "場所" },
    { name: "オウサマペンギン", shape: "cut", image: "likes/penguin.webp", tag: "動物", kira: true },
    { name: "ゴールデンターキン", shape: "cut", image: "likes/takin.webp", tag: "動物", note: "多摩動物公園やアドベンチャーワールドで会える。" },
    { name: "オオアリクイ", shape: "cut", image: "likes/anteater.webp", tag: "動物" },
    { name: "ムーミン", shape: "cut", image: "likes/moomin.webp", tag: "コンテンツ", credit: "© Moomin Characters™" },
    { name: "PUI PUI モルカー", shape: "cut", image: "likes/molcar.webp", tag: "コンテンツ" },
    { name: "SCP Foundation", shape: "cut", image: "likes/scp.webp", tag: "コンテンツ", credit: "ロゴ: Aelanna（Wikimedia Commons「SCP Foundation (emblem).svg」）。このシールの画像も CC BY-SA 3.0", link: { label: "CC BY-SA 3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/deed.ja" } },
    { name: "なかやまきんに君", shape: "cut", image: "likes/kinnikun.webp", tag: "コンテンツ" },
    { name: "桜井政博", shape: "cut", image: "likes/sakurai.webp", tag: "コンテンツ" },
    { name: "現実チャンネル", shape: "label", tag: "コンテンツ" },
    { name: "魔界ノりりむ", shape: "cut", image: "likes/lilim.webp", tag: "コンテンツ", credit: "©ANYCOLOR, Inc.", kira: true },
    { name: "モキュメンタリーホラー", shape: "label", tag: "コンテンツ" },
    { name: "クリーピーパスタ", shape: "label", tag: "コンテンツ" },
    { name: "カスタム君", shape: "cut", image: "likes/custom-kun.webp", tag: "コンテンツ", kira: true }
  ],
  dislikes: [
    { text: "ほとんどの野菜" },
    { text: "強いアルコール類" },
    { text: "コーヒー" },
    { text: "パクチー" },
    { text: "虫" },
    { text: "人混み" },
    { text: "独自ルールに厳しい飲食店" },
    { text: "アラサー25歳から説を流布する者" },
    { text: "アイロンがけ" },
    { text: "ジャパニーズマナー（呪い）" },
    { text: "ウケ狙いの服" },
    { text: "「こういうのでいいんだよ」" },
    { text: "エレベーター" },
    { text: "自分の好きなものこそが至上だという考え" }
  ]
};
