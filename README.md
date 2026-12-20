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
