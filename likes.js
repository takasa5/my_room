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
//   note   任意。詳細のメモの本文。下の「本文の書き方」で書く。長ければメモの中で縦に送る
//   credit 任意。権利表記（CC BY の写真や、グッズの © など）。詳細のメモに小さく出す。リンクは本文と同じ書き方で書ける
//   kira   任意。true でキラシール（絵の上に虹の箔。乗せると光る。詳細のメモを出している間は消す）
// dislikes: 右上の「Dislikes →」で開く画面に「剥がした跡」として並べる
//   text   名前
//   note   任意。名前の下に小さく出す補足。本文と同じ書き方（画像は置けない）
//
// 本文の書き方（md.js が読む。npm run check がリンク先と画像を確かめる）
//   空行で段落を分ける。段落の中の改行はそのまま改行になる
//   - 項目          リスト。2 字下げると入れ子。字下げした続きの行は項目の中の改行
//   > 文            引用
//   [文字](https://〜)  リンク（http・https だけ。新しいタブで開く）
//   **文字**        太字
//   ![説明](likes/〜.webp)  画像（1 行にこれだけ。likes/ の画像だけ。説明は下に出す）
//   \* \[ のように "\" を付けた記号はそのまま出す。文字列の中の改行は "\n" か、`…` で書く
window.LIKES = {
  stickers: [
    { name: "いくら", shape: "cut", image: "likes/ikura.webp", tag: "食べ物" },
    { name: "もつ煮", shape: "cut", image: "likes/motsuni.webp", tag: "食べ物" },
    { name: "もつ鍋", shape: "cut", image: "likes/motsunabe.webp", tag: "食べ物" },
    { name: "熊本マー油ラーメン", shape: "cut", image: "likes/ramen.webp", tag: "食べ物" },
    { name: "魚粉", shape: "cut", image: "likes/gyofun.webp", tag: "食べ物", note: "まぜそばをいくつも食べた結果、自分はまぜそばというか魚粉が好きなんだなと思った。\n\n魚粉グルメとしては、[江ノ島小屋](http://enoshima-koya.com/)の魚イスがおすすめ。" },
    { name: "いちごミルク", shape: "cut", image: "likes/ichigo-milk.webp", tag: "食べ物" },
    { name: "桃", shape: "cut", image: "likes/momo.webp", tag: "食べ物" },
    { name: "メリンガータ（サイゼリヤ）", shape: "cut", image: "likes/meringata.webp", tag: "食べ物" },
    { name: "ポテトサラダ", shape: "cut", image: "likes/potesara.webp", tag: "食べ物", note: "きゅうりが入ってるやつはダメだし、ブラックペッパーも求めてない。\nシャキシャキの玉ねぎとじゃがいも、それがあればいいんだ・・・" },
    { name: "納豆パスタ", shape: "cut", image: "likes/natto-pasta.webp", tag: "食べ物" },
    { name: "ヴィシソワーズ", shape: "cut", image: "likes/vichyssoise.webp", tag: "食べ物", note: "[トップス](https://www.akasaka-tops.co.jp/restaurant/shibuya.html)のカレーセットについてくるものではまった。" },
    { name: "アイスコンフェクト", shape: "cut", image: "likes/ice-confect.webp", tag: "食べ物" },
    { name: "デリース", shape: "cut", image: "likes/delice.webp", tag: "食べ物", note: "[商品ページ](https://yuzuki-sendai.jp/item-detail/300736)" },
    { name: "ラブポーションサーティーワン", shape: "cut", image: "likes/love-potion.webp", tag: "食べ物" },
    { name: "タル鶏天ぶっかけうどん", shape: "cut", image: "likes/toriten-udon.webp", tag: "食べ物", note: "元祖の丸亀製麺のもの。\n\n2023年、てりやきタル鶏天ぶっかけというマイナーチェンジ（若干コレジャナイ）を引き連れて大幅値上げ。" },
    { name: "イノベーティブフュージョン", shape: "cut", image: "likes/fusion.webp", tag: "食べ物", note: "何を食べてるんだかワケがわからんくて、かつ、おいしいと最高。" },
    { name: "ゼッポリーニ", shape: "cut", image: "likes/zeppole.webp", tag: "食べ物" },
    { name: "アヒージョ", shape: "cut", image: "likes/ajillo.webp", tag: "食べ物" },
    { name: "ロシアンティー", shape: "cut", image: "likes/russian-tea.webp", tag: "食べ物", note: "甘いジャムと一緒に飲む紅茶。\n[スンガリー](http://www.sungari.jp/index.php)の、特にバラジャムがおいしい。" },
    { name: "油炸花巻", shape: "cut", image: "likes/huajuan.webp", tag: "食べ物" },
    { name: "チョコチャンククッキー", shape: "cut", image: "likes/cookie.webp", tag: "食べ物" },
    { name: "自由", shape: "cut", image: "likes/jiyu.webp", tag: "概念" },
    { name: "三角形", shape: "cut", image: "likes/sankaku.webp", tag: "概念" },
    { name: "夕暮れ", shape: "cut", image: "likes/yugure.webp", tag: "概念" },
    { name: "ティーツリーの香り", shape: "cut", image: "likes/tea-tree.webp", tag: "概念", note: "[hibi](https://hibi-jp.com/)" },
    { name: "英語の原題をカタカナと中点で書くやつ", shape: "label", tag: "概念", note: "キャッチ・ミー・イフ・ユー・キャン的なやつ（キャッチ・ミー・イフ・ユー・キャンは観てない）。" },
    { name: "川（河川敷）", shape: "cut", image: "likes/kasenjiki.webp", tag: "場所" },
    { name: "オウサマペンギン", shape: "cut", image: "likes/penguin.webp", tag: "動物", kira: true },
    { name: "ゴールデンターキン", shape: "cut", image: "likes/takin.webp", tag: "動物", note: "多摩動物公園やアドベンチャーワールドで会える。\n\n![多摩動物公園のナズナさんとミナトくん](likes/note-takin-tama.webp)\n\n![アドベンチャーワールドのジャジャ、チマキ、テン](likes/note-takin-aw.webp)\n\n- [多摩動物公園のブログ](https://www.tokyo-zoo.net/tama/blog/12162/index.html)\n- [アドベンチャーワールドのお知らせ](https://www.aws-s.com/topics/detail?id=top4548)" },
    { name: "オオアリクイ", shape: "cut", image: "likes/anteater.webp", tag: "動物" },
    { name: "ムーミン", shape: "cut", image: "likes/moomin.webp", tag: "コンテンツ", credit: "© Moomin Characters™" },
    { name: "PUI PUI モルカー", shape: "cut", image: "likes/molcar.webp", tag: "コンテンツ" },
    {
      name: "SCP Foundation", shape: "cut", image: "likes/scp.webp", tag: "コンテンツ",
      note: `シンプルな中にフックを効かせた記事が好き。EN/JP の目につくタイトルを一通り読んでからは、最新記事をずっと追っている。

**おすすめ**（思い出し次第追記）
- **[SCP-231 特別職員要件](https://scp-jp.wikidot.com/scp-231)**
  SCP 漁りにハマったきっかけかもしれない。読者の脳内で起きたことまで含めて創作なんだということが深く印象づいた。
- **[SCP-8900-EX 青い、青い空](https://scp-jp.wikidot.com/scp-8900-ex)**
  Explained のお手本となる偉大な作品で、読むたびにすげ～って思う。
- **[SCP-4183 自動収容プロトコル](https://scp-jp.wikidot.com/scp-4183)**
  物語として非常に良い。せつなさを感じる作品。
- **[SCP-2718 その後に起こるのは](https://scp-jp.wikidot.com/scp-2718)**
  人によっては読む前後で世界が違って見えるかもしれない（悪い意味で）、そういう危険性を持った作品だと思う。
- **[SCP-3008 完全に普通の、ありきたりな古いイケア](https://scp-jp.wikidot.com/scp-3008)**
  "異空間探索系"報告書の中でも独特の雰囲気で好き。イケアという点でイメージしやすいのもよい。
- **[SCP-3519 静かなる日々](https://scp-jp.wikidot.com/scp-3519)**
  こういうタイプの Neutralized はだいたい好き。
- **[SCP-1970-JP 13](https://scp-jp.wikidot.com/scp-1970-jp)**
  「悪のコンテスト」の優勝作としてふさわしい、血も涙もない収容プロトコルでよい。
- **[SCP-161-JP 伊れない病](https://scp-jp.wikidot.com/scp-161-jp)**
  こういう形でゾっとさせられるのは好き。`,
      credit: "ロゴ: Aelanna（Wikimedia Commons「SCP Foundation (emblem).svg」）。このシールの画像も [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.ja)"
    },
    { name: "なかやまきんに君", shape: "cut", image: "likes/kinnikun.webp", tag: "コンテンツ" },
    { name: "桜井政博", shape: "cut", image: "likes/sakurai.webp", tag: "コンテンツ" },
    { name: "現実チャンネル", shape: "label", tag: "コンテンツ" },
    { name: "魔界ノりりむ", shape: "cut", image: "likes/lilim.webp", tag: "コンテンツ", note: "[（音楽）きゅうくらりん - 魔界ノりりむ](https://abstracted-lancer-5f0.notion.site/d9091bd0dfe44045b254fd830c1d8d89#9a2a532a831342afa2b6b815fa914b84)（2024年上半期 心が動いたものたち）", credit: "©ANYCOLOR, Inc.", kira: true },
    { name: "モキュメンタリーホラー", shape: "label", tag: "コンテンツ", note: "[四谷七丁目交差点 - 奇譚師にんぎょ](https://abstracted-lancer-5f0.notion.site/16c8baf3c04b80b498a3ef0a08c9e011#16c8baf3c04b80329edae65a25a15d8f)（2024年下半期 心が動いたものたち）" },
    { name: "クリーピーパスタ", shape: "label", tag: "コンテンツ", note: "> クリーピーパスタ（英: Creepypasta）とは、インターネット上でコピー・アンド・ペーストを通じて流布している、恐怖を催させる説話や画像のことである。（[Wikipedia](https://ja.wikipedia.org/wiki/%E3%82%AF%E3%83%AA%E3%83%BC%E3%83%94%E3%83%BC%E3%83%91%E3%82%B9%E3%82%BF)）\n\n「洒落怖」より「意味怖」派。" },
    {
      name: "カスタム君", shape: "cut", image: "likes/custom-kun.webp", tag: "コンテンツ", kira: true,
      note: `税関のイメージキャラクター。独特の解像度の粗さ、所属する税関によって解釈・デザインが異なる着ぐるみ、キャラクターがツボで好きになった。

![東京税関庁舎にいるカスタム君と、愛用のカスタム君ぬいぐるみマスコット](likes/note-custom-kun-tokyo.webp)

![東京カスタム君と横浜カスタム君。あまり区別がつかない](likes/note-custom-kun-pair.webp)

![公式 SNS によく登場するが、非売品のカスタム君ぬいぐるみ。なんで？](likes/note-custom-kun-plush.webp)

![横浜税関庁舎にいるつぶれカスタム君（イチオシ）](likes/note-custom-kun-flat.webp)

- [税関のカスタム君のページ](https://www.customs.go.jp/kyotsu/rules_c.htm)
- [カスタム君の X](https://x.com/Custom_kun)`
    }
  ],
  dislikes: [
    { text: "ほとんどの野菜" },
    { text: "強いアルコール類" },
    { text: "コーヒー" },
    { text: "パクチー" },
    { text: "虫" },
    { text: "人混み" },
    { text: "不自由", note: "- 独自ルールに厳しい飲食店" },
    { text: "アラサー25歳から説を流布する者" },
    { text: "アイロンがけ" },
    { text: "ジャパニーズマナー（呪い）" },
    { text: "ウケ狙いの服" },
    { text: "「こういうのでいいんだよ」" },
    { text: "エレベーター", note: "待ち時間に対して得られる快適さ・時間の非効率さ" },
    { text: "自分の好きなものこそが至上だという考え" }
  ]
};
