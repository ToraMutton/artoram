# Artoram

幾何学アートジェネレーター。壁紙・3D・ラインの計33スタイルとパラメータをリアルタイムで操作して、オリジナルの壁紙を生成・保存できます。

<img width="1292" height="1189" alt="image" src="https://github.com/user-attachments/assets/492ceb02-8de7-4a4b-b7c7-f97fad67ff02" />

<img width="1292" height="1194" alt="image" src="https://github.com/user-attachments/assets/87eaa501-3dfb-4a8e-8266-f082dc459b84" />

## 🔗 URL

https://artoram.toramutton.me

## ✨ 機能

- **壁紙スタイル 8種**（Aurora / Mesh / Fluted / Silk / Layers / Bokeh / Contour / Cosmos）
- **3Dスタイル 5種**（Liquid / Orbit / Blocks / Dunes / Synthwave）
- **ライン 20種**（Wave, Chaos, Rose, Lissajous, Epicycloid, Nebula など従来のアルゴリズム）
- パラメータのリアルタイム調整、シードによる配置の振り直し
- 16種のカラーパレット + 5色の自由編集
- ランダム生成
- FHD / WQHD / 4K / ウルトラワイド / 正方形 / スマホ・タブレット向け の高画質ダウンロード
- 5秒の動画書き出し
- URLで設定を共有

## 🛠 使用技術

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4
- Canvas API（ライン）
- WebGL2 + GLSL フラグメントシェーダー（壁紙・3D）

## 🗂 構成

```
src/
  engines/   line2d.ts（2Dライン） / gl.ts（WebGL2レンダラー・タイル書き出し）
  styles/    common.ts（共通GLSL） / wallpaper.ts / threed.ts
  lib/       config.ts（解像度・パレット） / state.ts（URL・ランダム） / export.ts / thumbs.ts
  components/ Studio.tsx（画面全体） / Panels.tsx（各タブ） / ui.tsx（部品）
```

## 🚀 ローカルで動かすには

```bash
git clone https://github.com/ToraMutton/artoram.git
cd artoram
npm install
npm run dev
```

## 😼もっとやさしく

たのしく、じゆうにちょさくけんフリーのかべがみがつくれます！
