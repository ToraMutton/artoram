// スタイル一覧に並べるサムネイルを、実際のエンジンで1枚ずつ描いて作る。
// 起動を重くしないよう、1枚描くごとにブラウザへ処理を返す。
import { useEffect, useState } from 'react';
import { GLRenderer, hasWebGL2 } from '../engines/gl';
import { LINE_MODES, drawLine } from '../engines/line2d';
import { GL_STYLES, defaultVals } from '../styles';
import { DEFAULT_LINE, paletteById } from './config';

const W = 240, H = 150;
const cache: Record<string, string> = {}; // 一度作ったら使い回す（キー: スタイルid / 'line:モード名'）

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const generate = async (emit: (id: string, url: string) => void, cancelled: () => boolean) => {
  const flat = document.createElement('canvas');
  flat.width = W;
  flat.height = H;
  const ctx = flat.getContext('2d');
  if (!ctx) return;

  if (hasWebGL2) {
    const glCanvas = document.createElement('canvas');
    const r = new GLRenderer(glCanvas);
    r.setSize(W, H);
    try {
      for (const style of GL_STYLES) {
        if (cancelled()) return;
        if (cache[style.id]) continue;
        const ok = r.render(style, {
          time: 3, seed: 7, palette: paletteById(style.palette).colors,
          vals: defaultVals(style), grain: 0, vignette: 0.15,
        }, { aa: 2 });
        if (ok) {
          ctx.drawImage(glCanvas, 0, 0);
          emit(style.id, (cache[style.id] = flat.toDataURL('image/jpeg', 0.85)));
        }
        await pause(30);
      }
    } finally {
      r.dispose(true);
    }
  }

  for (const mode of LINE_MODES) {
    if (cancelled()) return;
    const id = `line:${mode.id}`;
    if (cache[id]) continue;
    const params = {
      ...DEFAULT_LINE, mode: mode.id, points: 600, waves: 6, waveHeight: 60, baseRadius: 230,
      rotationSpeed: 0, waveSpeed: 1, fadeOpacity: 0.2, bgColor: '#0b0b10', strokeColor: '#8fd8ff',
    };
    ctx.fillStyle = params.bgColor;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 10; i++) drawLine(ctx, W, H, params, 1 + i * 0.04, 3);
    emit(id, (cache[id] = flat.toDataURL('image/jpeg', 0.85)));
    await pause(0);
  }
};

export const useThumbs = () => {
  const [thumbs, setThumbs] = useState<Record<string, string>>(() => ({ ...cache }));
  useEffect(() => {
    let cancel = false;
    // まずメインの絵を表示させたいので、少し待ってから作り始める
    const id = setTimeout(() => {
      void generate((k, url) => { if (!cancel) setThumbs((prev) => ({ ...prev, [k]: url })); }, () => cancel);
    }, 500);
    return () => { cancel = true; clearTimeout(id); };
  }, []);
  return thumbs;
};
