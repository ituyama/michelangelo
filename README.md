# Michelangelo

スライダーと言葉で胴体像(首・腕・脚のないトルソ)を造形し、共有し、3Dプリント用STLを書き出すエディタ。

## 構成

- `src/index.html` `src/app.js` — 画面とUI(WebGL2、外部ライブラリなし)
- `src/core.js` — 幾何処理(モーフ合成、ポーズ変形、Catmull-Clark細分割、平面切断と蓋、頭の被せ物、布シミュレーション、採寸、STL)。ブラウザとnodeの両方で動く
- `src/worker.js` — 精細なメッシュの計算を別スレッドで行う
- `src/gpucloth.js` — ヴェールの布計算のWebGPU版(使えないブラウザではCPU版に戻る)
- `src/data.json` `src/data.bin` — 胴体メッシュとモーフ(`tools/build.py` の出力)
- `src/people.json` — サイズの近い人の検索用データ
- `tools/` — データ生成、検証、スクリーンショット、単一HTML化

## 動かす

```bash
python3 -m http.server 8765 --directory src
```

`node tools/bundle.js` で、全部を1ファイルにまとめた `dist/index.html` ができる。

## 検証

```bash
node tools/test.js
```

46条件でメッシュが閉じているかを確かめる。`tools/ui.js` `tools/mobile.js` `tools/ask.js` `tools/gallery.js` `tools/pic.js` `tools/e2e.js` は、ローカルサーバーを立てた状態で画面を操作して確かめる(Playwright)。

## ホスティング

`src/` は静的ファイルだけで動く。Cloudflare には `wrangler.jsonc` の設定でそのまま配信できる。

```bash
npx wrangler deploy
```

次の機能は Claude のアーティファクト上の仕組み(`window.claude`)に頼っていて、外でホストすると自動で隠れる。自前のホストで使うにはバックエンドが要る。

| 機能 | 今の実装 | 自前ホストで必要なもの |
|---|---|---|
| チャットで操作 | `claude.use('sample')` | Claude API を呼ぶ Worker |
| ギャラリー(投稿・いいね) | `claude.use('db')` `claude.use('user')` | ログイン、D1 などの保存先、通報と削除の仕組み |
| ファイル保存 | `claude.use('downloads')` | 不要(ブラウザの通常のダウンロードに切り替わる) |

## 素材の権利

- 人体メッシュとモーフは [MakeHuman](https://github.com/makehumancommunity/makehuman) のアセット(CC0)。成人(young / old)のモーフだけを取り込んでいる。
- `src/people.json` は DBpedia Japanese(日本語版Wikipediaの記事データ、CC BY-SA)から取得した公称プロフィール。


## 共有プラットフォーム(Cloudflare)

`worker/index.js` がサーバー、`migrations/` が D1 のスキーマ、`src/gallery.html`・`src/work.html`・`src/site.js`・`src/site.css` がギャラリー側の画面。

| パス | 中身 |
| --- | --- |
| `/` | みんなの作品(新着・人気) |
| `/make` | エディタ。ログイン中は「公開」で今の体と画像を投稿 |
| `/w/<id>` | 作品ページ。いいね、コメント、通報、この体をエディタで開く。リンクを貼るとカード画像が出る |
| `/u/<Xのユーザー名>` | その人の作品 |
| `/auth/x/login`, `/auth/x/callback` | Xログイン(OAuth 2.0 + PKCE) |
| `/api/*` | 作品・いいね・コメント・通報・退会 |

### Xログインの設定

1. X の Developer Console でアプリを作り、OAuth 2.0 を有効にする。種類は「Web App」(Client Secret が出る種類)。
2. Callback URL に `https://<サイトのドメイン>/auth/x/callback` を登録する(完全一致)。
3. Cloudflare ダッシュボードの Workers → michelangelo → Settings → Variables and Secrets に、Secret として `X_CLIENT_ID` と `X_CLIENT_SECRET` を入れる。
4. 管理者にしたい人の X のユーザーID(数字)を、カンマ区切りで `ADMIN_X_IDS` に入れる。管理者はどの作品・コメントも削除でき、`/api/admin/reports` で通報を見られる。

X から受け取るのはユーザーID・ユーザー名・表示名・アイコンURLだけで、アクセストークンは保存しない。

### 守っていること

- セッションは HttpOnly / Secure / SameSite=Lax のクッキー。DB にはそのハッシュだけを置く。
- データを変えるリクエストは、自サイトからのもの(Origin 一致)だけ受ける。
- 作品名・コメントは文字として表示する(HTML として解釈しない)。画像は先頭バイトで WebP/JPEG を確かめる。
- 1人60作品・1日20投稿・1分6コメントまで。別々の5人から通報された作品・コメントは管理者が見るまで非表示。
- 退会すると、その人の作品・コメント・いいね・セッションをすべて消す。

### 手元で動かす

```bash
npx wrangler d1 migrations apply michelangelo --local
```

```bash
npx wrangler dev
```

`.dev.vars` に `DEV_LOGIN=1` を置くと、X なしで `/auth/dev?as=<名前>` からログインできる(手元専用。本番には絶対に設定しない)。通しの確認は `node tools/site.js <出力先>`。

### 仮ログイン

`wrangler.jsonc` の `MOCK_LOGIN=1` が入っている間は、`/auth/mock` で表示名を決めるだけでログインできる。本人確認は一切ないので、X ログインを入れたらこの変数を消すこと。

## 男性の体

プリセットタブの「体」で女性／男性を切り替える。メッシュは共通で、MakeHuman の男性用形状(`universal-male-*`、`male-*-proportions`、`bodyshapes-elvs-man-*`)を混ぜる。共有コードでは `male=1`。

- 男性では胸の大きさ・形のスライダー、胸のタイプ、ブラサイズ、似た人の検索を出さない。水着は下だけ。
- 男性だけの項目: 大胸筋の輪郭、体型タイプ(男性)。首の太さは両方で使える。
- 基準身長は 177 cm(モデル上で女性の 1.088 倍)。乳輪は直径約 26 mm の横長、乳頭は約 7 mm を初期値にしている(男性の計測研究の平均)。
- 男性器は MakeHuman の `helper-genital`(別パッチ)を細分化して恥骨の皮膚の下に根元を埋め、裏を閉じて胴体に足している。長さ・太さ・陰嚢のスライダーあり。外観タブで非表示にでき(`gen=0`)、水着を着けると出さない。
- 確認: `node tools/male.js <出力先>`(静的サーバを 8765 で起動してから)。
