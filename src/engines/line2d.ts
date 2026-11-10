// 2Dラインエンジン（従来のArToramの描画そのもの）
// 「閉じた1本の線」を数式で歪ませ、半透明の背景を毎フレーム重ねて残像を作る。
import type { LineParams } from '../lib/config';

export const LINE_MODES: { id: string; label: string }[] = [
  { id: 'Wave', label: 'サイン波' },
  { id: 'Chaos', label: 'タンジェント' },
  { id: 'Star', label: '星型' },
  { id: 'Rose', label: 'バラ曲線' },
  { id: 'Spirograph', label: 'トロコイド風' },
  { id: 'Polygon', label: '多角形' },
  { id: 'Butterfly', label: '蝶の羽' },
  { id: 'Lissajous', label: 'リサジュー' },
  { id: 'Web', label: 'クモの巣' },
  { id: 'Heart', label: 'ハート型' },
  { id: 'Epicycloid', label: 'エピサイクロイド' },
  { id: 'Hypocycloid', label: '星芒形' },
  { id: 'Lemniscate', label: '無限大' },
  { id: 'Snowflake', label: '雪の結晶' },
  { id: 'Flower', label: '花' },
  { id: 'Gear', label: '歯車' },
  { id: 'Vortex', label: '渦' },
  { id: 'Crystal', label: '結晶' },
  { id: 'Pulse', label: '脈動' },
  { id: 'Nebula', label: '星雲' },
];

// 「短辺 = 800px」のときに半径などのpx値がそのままの大きさになる基準。
// これで割った倍率を掛けることで、プレビューでも4K書き出しでも同じ見た目（構図）になる。
const REF_SHORT_SIDE = 800;

const hexToRgb = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
};

// w, h は描画バッファの実ピクセル数。widthBoost はサムネ用に線を太らせる係数
export const drawLine = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  currentParams: LineParams,
  time: number,
  widthBoost = 1,
) => {
  const scale = Math.min(w, h) / REF_SHORT_SIDE;

  ctx.fillStyle = `rgba(${hexToRgb(currentParams.bgColor)}, ${currentParams.fadeOpacity})`; // 残像効果
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2); // 原点を画面の中心に移動
  ctx.scale(scale, scale); // 解像度に依存しない座標系にする
  ctx.rotate(time * currentParams.rotationSpeed);

  ctx.beginPath();
  ctx.strokeStyle = currentParams.strokeColor;
  ctx.lineWidth = 2 * widthBoost;

  for (let i = 0; i <= currentParams.points; i++) {
    // angleが 0 から 2π まで一周
    const angle = (i / currentParams.points) * Math.PI * 2;

    let radius = currentParams.baseRadius;
    let x = 0;
    let y = 0;
    const t = time * currentParams.waveSpeed;

    // 20種類の描画アルゴリズム
    switch (currentParams.mode) {
      case 'Wave': // サイン波
        radius += Math.sin(angle * currentParams.waves + t) * currentParams.waveHeight;
        break;

      case 'Chaos': // タンジェント
        radius += Math.tan(angle * currentParams.waves + t) * currentParams.waveHeight;
        break;

      case 'Star': // 星型
        radius += (i % 2 === 0 ? currentParams.waveHeight : -currentParams.waveHeight) * Math.sin(time);
        break;

      case 'Rose': // バラ曲線
        radius = currentParams.baseRadius * Math.sin(currentParams.waves * angle + t * 0.5);
        break;

      case 'Spirograph': // スピログラフ風
        radius += currentParams.waveHeight * Math.cos(angle * (currentParams.waves * 2.5) + t);
        break;

      case 'Polygon': { // 多角形風（カクカクする）
        const sides = Math.max(3, currentParams.waves);
        const a = Math.PI / sides;
        radius = currentParams.baseRadius / Math.cos(a - (angle % (2 * a))) + Math.sin(t) * 20; // a から引くのはゼロ除算回避
        break;
      }

      case 'Butterfly': // 蝶の羽模様
        radius = currentParams.baseRadius * (
          Math.pow(Math.E, Math.cos(angle))
          - 2 * Math.cos(currentParams.waves * angle)
          + Math.pow(Math.sin(angle / 12), 5)
        ) * 0.3;
        break;

      case 'Lissajous': // リサジュー図形（媒介変数表示）
        x = currentParams.baseRadius * Math.sin(currentParams.waves * angle + t);
        y = currentParams.baseRadius * Math.sin((currentParams.waves + 1) * angle);
        break;

      case 'Web': // クモの巣
        radius += (i % Math.max(1, currentParams.waves) === 0 ? currentParams.waveHeight : 0) * Math.cos(t);
        break;

      case 'Heart': { // ハート型
        const r = currentParams.baseRadius * 0.1;
        x = r * 16 * Math.pow(Math.sin(angle), 3);
        y = -r * (13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle));
        x += Math.sin(t) * currentParams.waveHeight * 0.1;
        y += Math.cos(t) * currentParams.waveHeight * 0.1;
        break;
      }

      case 'Epicycloid': { // エピサイクロイド(外側を転がる円の軌跡)
        const R = currentParams.baseRadius;
        const n = currentParams.waves + 2; // カスプ(尖り)の数
        const r = R / n;
        const d = r + currentParams.waveHeight * 0.3;
        const k = (R + r) / r; // 常に整数になり2πで閉じる
        x = (R + r) * Math.cos(angle) - d * Math.cos(k * angle + t);
        y = (R + r) * Math.sin(angle) - d * Math.sin(k * angle + t);
        break;
      }

      case 'Hypocycloid': { // ハイポサイクロイド(内側を転がる円の軌跡)
        const R = currentParams.baseRadius;
        const n = currentParams.waves + 3;
        const r = R / n;
        const d = r + currentParams.waveHeight * 0.3;
        const k = (R - r) / r;
        x = (R - r) * Math.cos(angle) + d * Math.cos(k * angle + t);
        y = (R - r) * Math.sin(angle) - d * Math.sin(k * angle + t);
        break;
      }

      case 'Lemniscate': // レムニスケート(∞字型)
        radius = currentParams.baseRadius * Math.sqrt(Math.abs(Math.cos(2 * angle + t))) + currentParams.waveHeight * Math.sin(currentParams.waves * angle);
        break;

      case 'Snowflake': // 雪の結晶(三角波)
        radius += (2 / Math.PI) * Math.asin(Math.sin(currentParams.waves * angle + t)) * currentParams.waveHeight;
        break;

      case 'Flower': // 花
        radius = currentParams.baseRadius * Math.pow(Math.abs(Math.cos(currentParams.waves * angle + t)), 0.5) + currentParams.waveHeight * 0.2;
        break;

      case 'Gear': // 歯車(矩形波)
        radius += Math.sign(Math.sin(currentParams.waves * angle + t)) * currentParams.waveHeight;
        break;

      case 'Vortex': // 渦
        radius += Math.sin(currentParams.waves * angle + t) * currentParams.waveHeight * Math.sin(angle + t * 0.3);
        break;

      case 'Crystal': // 結晶
        radius += (Math.abs(Math.sin(currentParams.waves * angle + t)) - 0.5) * currentParams.waveHeight;
        break;

      case 'Pulse': // 脈動
        radius += Math.sin(t * 2) * currentParams.waveHeight * 0.7 + Math.sin(currentParams.waves * angle) * currentParams.waveHeight * 0.3;
        break;

      case 'Nebula': // 星雲(複数の周波数を重ねた有機的な形)
        radius +=
          Math.sin(currentParams.waves * angle + t) * currentParams.waveHeight * 0.5 +
          Math.sin((currentParams.waves * 2 + 1) * angle - t * 1.7) * currentParams.waveHeight * 0.3 +
          Math.sin(3 * angle + t * 0.6) * currentParams.waveHeight * 0.2;
        break;
    }

    // 極座標からXYへ変換しない(直接x,yを計算する)モード
    const isDirectXYMode = currentParams.mode === 'Lissajous' || currentParams.mode === 'Heart'
      || currentParams.mode === 'Epicycloid' || currentParams.mode === 'Hypocycloid';

    if (!isDirectXYMode) {
      x = Math.cos(angle) * radius;
      y = Math.sin(angle) * radius;
    }

    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }

  ctx.closePath();
  ctx.stroke();
  ctx.restore();
};

// 静止画用：残像（軌跡）を再現するため、過去60フレーム分をまとめて描く
export const renderLineStill = (params: LineParams, time: number, w: number, h: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');
  ctx.fillStyle = params.bgColor;
  ctx.fillRect(0, 0, w, h);
  for (let i = 60; i >= 0; i--) drawLine(ctx, w, h, params, time - i * 0.01);
  return canvas;
};
