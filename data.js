// 部屋の家具 ⇔ Notion ページの対応表。
// 将来 Notion から同期する場合は、このファイルをバッチで生成し直せばよい。
window.ROOM_DATA = {
  title: "My Room",
  items: {
    photo: {
      title: "🌇 All About Me",
      links: [{ label: "All About Me", url: "https://abstracted-lancer-5f0.notion.site/ee7345238d91474d9cd093b9b24f0fea" }]
    },
    books: {
      title: "📚 Books",
      links: [
        { label: "Books", url: "https://abstracted-lancer-5f0.notion.site/1d08baf3c04b80209612c2bc34b493f0" }
      ],
      // パネルに出す「読み終わった本」の表紙（ブクログ）
      // status: 1=読みたい 2=いま読んでる 3=読み終わった 4=積読（省くと全部）
      booklog: { user: "takasa5", count: 8, status: 3 }
    },
    audio: {
      title: "🎧 Music",
      links: [
        { label: "Music", url: "https://abstracted-lancer-5f0.notion.site/1d08baf3c04b80c687eae831b0f5fe2a" }
      ],
      // パネルに出す「最近聴いた曲」（Spotify）
      image: "https://spotify-recently-played.jeffreyca.workers.dev/svg?user=31ygta77bna6yas5r6kxch7nlxfm&theme=nord&width=450&username=off&footer=wave",
      imageSize: [450, 362],                       // 画像の縦横（届くまでの枠の大きさ。ずれても届けば本来の大きさになる）
      imageAlt: "最近聴いた曲",                     // 画像の代わりに読み上げる文
      imageLink: "https://www.last.fm/user/tixino",  // 画像を押すと開くページ（last.fm）
      // 画像の横に出す「行ったライブ」（Notion の Lives）。中身は lives.js（scripts/fetch/lives.ts が生成）
      lives: true
    },
    papers: {
      title: "📮 Posts",
      links: [{ label: "Posts", url: "https://abstracted-lancer-5f0.notion.site/eb09df3ad61a4adea8765eea005cacbe" }],
      // パネルに出す「新しい投稿」。中身は posts.js（scripts/fetch/posts.ts が生成）
      posts: true
    },
    mug: {
      title: "💕 Likes / Dislikes",
      links: [{ label: "Likes / Dislikes", url: "https://abstracted-lancer-5f0.notion.site/d03f9de4fd3e4ef0b05da36c76c9f64e" }],
      // パネルに出すシール帳。中身は likes.js（手で書く）、置き場所は likes-layout.js（?item=mug&edit で並べて書き出す）
      likes: true
    },
    console: {
      title: "🎮 Games",
      links: [{ label: "Games", url: "https://abstracted-lancer-5f0.notion.site/b90f257a35244fa2bbb64ab8977486cd" }],
      // パネルに出す「よく遊んだゲーム」（Steam Widget）
      image: "https://steam-widget.com/widget/img?id=76561199209336122&gameList=TOP_GAMES_TOTAL",
      imageSize: [1800, 1200],
      imageAlt: "Steam でよく遊んだゲーム",
      imageLabel: "STEAM",                          // 画像の上の小さな見出し（imageNote はその右に添える一言）
      imageNote: "most played",
      imageLink: "https://steamcommunity.com/profiles/76561199209336122"   // 画像を押すと開くページ（Steam のプロフィール）
    },
    calendar: {
      title: "📜 History",
      links: [{ label: "History", url: "https://abstracted-lancer-5f0.notion.site/59ed737f5c9a4f10926634551374438f" }]
    },
    poster: {
      title: "🎬 Movie",
      links: [{ label: "Movie", url: "https://abstracted-lancer-5f0.notion.site/9ab4d8a8b82f454ebe987e7d19c9bf75" }],
      // パネルに出す「最近観た映画」のポスター（Filmarks）。中身は filmarks.js（scripts/fetch/filmarks.ts が生成）
      filmarks: true
    },
    computer: {
      title: "💻 Developments",
      links: [{ label: "Developments", url: "https://abstracted-lancer-5f0.notion.site/1db9e26d46c6417da13ade7ddeca6691" }],
      // パネルに出す GitHub の草と、最近いじったリポジトリのカード画像。中身は github.js（scripts/fetch/github.ts が生成）
      github: true
    },
    diary: {
      title: "📓 Paper Diary",
      links: [{ label: "Paper Diary", url: "https://abstracted-lancer-5f0.notion.site/18d8baf3c04b8062841fca772ac82592" }],
      // パネルに出す日記のページの写真（見開きで 2 枚ずつ、ページ送りできる）。中身は diary.js（scripts/fetch/diary.ts が生成）
      diary: true
    },
    clock: {
      title: "😴 Sleep",
      // 対応する Notion ページはないので links は書かない（一覧のカードはパネルを開く）
      // パネルに出す直近 26 週の入眠・起床。中身は sleep.js（scripts/fetch/sleep.ts が生成）
      sleep: true
    },
    window: {
      title: "📍 Check-ins",
      // 対応する Notion ページはないので links は書かない
      // パネルに出す直近 1 週間のチェックインの数と、写真付きチェックインの新しいもの 6 件（Swarm）。中身は checkins.js（scripts/checkins/fetch.ts が生成）
      checkins: true,
      // パネルの下に出す「Swarm でフォローする」リンク（プロフィールの共有リンク）。一覧のカードはパネルを開いたままにしたいので links には入れない
      swarm: "https://app.foursquare.com/share/profile/123588998"
    },
    poker: {
      title: "🃏 Poker",
      links: [{ label: "Poker", url: "https://abstracted-lancer-5f0.notion.site/18e8baf3c04b80279dc1d5aea7c3518a" }]
    }
  }
};
