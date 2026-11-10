// メイン画面。状態を持ち、描画ループを回し、プレビューとコントロールパネルを並べる。
import { useEffect, useRef, useState } from 'react';
import { RESOLUTIONS, isHex, type AppState } from '../lib/config';
import { loadState, randomize, toQuery, uniformsOf } from '../lib/state';
import { downloadCanvasPng, pickVideoMime, recordCanvas, videoSize } from '../lib/export';
import { useThumbs } from '../lib/thumbs';
import { GLRenderer, renderGLStill } from '../engines/gl';
import { drawLine, renderLineStill } from '../engines/line2d';
import { GL_BY_ID } from '../styles';
import { AdjustTab, ColorTab, ExportTab, StyleTab, type Busy } from './Panels';
import { Icon, type IconName } from './ui';

type TabId = 'style' | 'adjust' | 'color' | 'export';
const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'style', label: 'スタイル', icon: 'grid' },
  { id: 'adjust', label: '調整', icon: 'sliders' },
  { id: 'color', label: 'カラー', icon: 'palette' },
  { id: 'export', label: '書き出し', icon: 'download' },
];

const MAX_DPR = 2; // これ以上細かくしても見た目はほぼ変わらず、負荷だけ増える
const MAX_PREVIEW_PIXELS = 2.4e6; // プレビューの描画バッファ上限（モバイルのメモリ保護）
const videoMime = pickVideoMime();

const Logo = () => (
  <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden>
    <circle cx="14" cy="14" r="12" stroke="white" strokeWidth="0.5" opacity="0.5" />
    <path d="M14 2 Q18 8 14 14 Q10 20 14 26" stroke="white" strokeWidth="0.8" opacity="0.9" />
    <path d="M2 14 Q8 10 14 14 Q20 18 26 14" stroke="white" strokeWidth="0.8" opacity="0.9" />
    <path d="M4 4 Q10 10 14 14 Q18 18 24 24" stroke="white" strokeWidth="0.8" opacity="0.6" />
    <path d="M24 4 Q18 10 14 14 Q10 18 4 24" stroke="white" strokeWidth="0.8" opacity="0.6" />
    <circle cx="14" cy="14" r="1.5" fill="white" />
  </svg>
);

const BarButton = ({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className="press flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white disabled:opacity-40"
  >
    <Icon name={icon} />
  </button>
);

export const Studio = () => {
  const [st, setSt] = useState<AppState>(loadState);
  const [playing, setPlaying] = useState(true);
  const [tab, setTab] = useState<TabId>('style');
  const [sheetOpen, setSheetOpen] = useState(false); // モバイルの下部シートの開閉（デスクトップは常時表示）
  const [busy, setBusy] = useState<Busy>(null);
  const [toast, setToast] = useState<{ msg: string; n: number } | null>(null);
  const thumbs = useThumbs();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areaRef = useRef<HTMLDivElement>(null); // キャンバスを収める表示枠
  const fitRef = useRef<() => void>(() => { });
  // 描画ループから毎フレーム読む値。stateのままだとループを作り直す必要があるのでrefに写しておく
  const live = useRef({ st, playing: true, paused: false, dirty: true, lineTime: 0, glTime: 0 });

  const engine = st.style === 'line' ? 'line' : 'gl';
  const glStyle = GL_BY_ID[st.style];

  useEffect(() => {
    live.current.st = st;
    live.current.dirty = true;
    fitRef.current();

    // URL更新はデバウンスする（スライダー操作中に history.replaceState を連打すると
    // iOS の WebKit でメモリが解放されずクラッシュすることがあるため）
    const id = setTimeout(() => window.history.replaceState(null, '', toQuery(st)), 300);
    return () => clearTimeout(id);
  }, [st]);

  useEffect(() => { live.current.playing = playing; }, [playing]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(id);
  }, [toast]);

  // ---- 描画ループ（エンジンが切り替わったときだけ作り直す） ----
  useEffect(() => {
    const canvas = canvasRef.current;
    const area = areaRef.current;
    if (!canvas || !area) return;
    const L = live.current;

    const ctx = engine === 'line' ? canvas.getContext('2d') : null;
    const glr = engine === 'gl' ? new GLRenderer(canvas) : null;

    let cssW = 0, cssH = 0;
    let raf = 0;
    let last = performance.now();
    // GLの自動画質調整：フレームが遅いときだけ描画解像度を段階的に下げる
    let quality = 1, slowAvg = 0, settle = 0, lastStyle = '';

    // 表示枠に、選択中の解像度と同じ縦横比で収まる最大サイズを計算する
    const fit = () => {
      const { w: rw, h: rh } = RESOLUTIONS[L.st.resolution];
      const aw = area.clientWidth, ah = area.clientHeight;
      // レイアウト確定前（モバイルでアドレスバーが出入りする瞬間など）は0になることがあるのでスキップ
      if (aw <= 0 || ah <= 0) return;
      let w = aw, h = aw / (rw / rh);
      if (h > ah) { h = ah; w = ah * (rw / rh); }
      cssW = Math.floor(w);
      cssH = Math.floor(h);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      L.dirty = true;
    };
    fitRef.current = fit;
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(area);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (L.paused || cssW === 0) return; // 静止画の書き出し中はGPUを譲る

      const s = L.st;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      if (ctx) {
        const bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
        // サイズが変わったときだけ代入する（代入は描画バッファを破棄・再確保する重い処理で、
        // 無条件に行うとiOSのWebKitでメモリを圧迫してクラッシュの原因になる）
        if (canvas.width !== bw || canvas.height !== bh) {
          canvas.width = bw;
          canvas.height = bh;
          ctx.fillStyle = s.line.bgColor;
          ctx.fillRect(0, 0, bw, bh);
          L.dirty = true;
        }
        if (L.playing || L.dirty) {
          if (L.playing) L.lineTime += 0.01;
          drawLine(ctx, bw, bh, s.line, L.lineTime);
          L.dirty = false;
        }
        return;
      }

      const style = GL_BY_ID[s.style];
      if (!glr || !style) return;
      if (style.id !== lastStyle) { lastStyle = style.id; quality = 1; slowAvg = 0; settle = 0; }

      let bw = cssW * dpr * quality, bh = cssH * dpr * quality;
      const k = Math.min(1, Math.sqrt(MAX_PREVIEW_PIXELS / (bw * bh)));
      bw = Math.max(2, Math.round(bw * k));
      bh = Math.max(2, Math.round(bh * k));
      if (glr.setSize(bw, bh)) L.dirty = true;

      if (L.playing) {
        L.glTime += dt * s.speed;
        slowAvg = slowAvg ? slowAvg * 0.9 + dt * 0.1 : dt;
        if (++settle > 40 && slowAvg > 1 / 28 && quality > 0.4) {
          quality = Math.max(0.4, quality * 0.8);
          settle = 0;
        }
      }
      // 停止中は、何かが変わったフレームだけ描く（バッテリー節約）
      if (L.playing || L.dirty) {
        glr.render(style, uniformsOf(s, L.glTime));
        L.dirty = false;
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      fitRef.current = () => { };
      glr?.dispose();
    };
  }, [engine]);

  // ---- 操作 ----
  const patch = (fn: (s: AppState) => AppState) => { if (!busy) setSt(fn); };

  const fileBase = () => {
    const name = glStyle ? glStyle.id : st.line.mode.toLowerCase();
    return `artoram-${name}-${st.resolution.split(' ')[0]}-${Date.now()}`;
  };

  const savePng = async () => {
    if (busy) return;
    const L = live.current;
    const { w, h } = RESOLUTIONS[st.resolution];
    setBusy({ kind: 'png', progress: 0 });
    L.paused = true;
    try {
      const canvas = glStyle
        ? await renderGLStill(glStyle, uniformsOf(st, L.glTime), w, h, (p) => setBusy({ kind: 'png', progress: p }))
        : renderLineStill(st.line, L.lineTime, w, h);
      await downloadCanvasPng(canvas, `${fileBase()}.png`);
    } catch (e) {
      console.error(e);
      setToast({ msg: '書き出しに失敗しました', n: Date.now() });
    } finally {
      L.paused = false;
      L.dirty = true;
      setBusy(null);
    }
  };

  const saveVideo = async () => {
    if (busy || !videoMime) return;
    const L = live.current;
    const res = RESOLUTIONS[st.resolution];
    const { w, h } = videoSize(res.w, res.h);

    // 録画専用のオフスクリーンキャンバス（画面には表示しない）
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    let drawFrame: (dt: number) => void;
    let cleanup = () => { };

    if (glStyle) {
      const r = new GLRenderer(off);
      let t = L.glTime;
      drawFrame = (dt) => { t += dt * st.speed; r.render(glStyle, uniformsOf(st, t)); };
      cleanup = () => r.dispose(true);
    } else {
      const ctx = off.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = st.line.bgColor;
      ctx.fillRect(0, 0, w, h);
      // ウォームアップ：録画開始前に残像を事前に蓄積しておく
      let t = L.lineTime;
      for (let i = 60; i >= 1; i--) drawLine(ctx, w, h, st.line, t - i * 0.01);
      drawFrame = () => { t += 0.01; drawLine(ctx, w, h, st.line, t); };
    }

    setBusy({ kind: 'video', progress: 0 });
    try {
      drawFrame(0);
      await recordCanvas(off, videoMime, drawFrame, fileBase(), (p) => setBusy({ kind: 'video', progress: p }));
    } catch (e) {
      console.error(e);
      setToast({ msg: '録画に失敗しました', n: Date.now() });
    } finally {
      cleanup();
      setBusy(null);
    }
  };

  const copyLink = async () => {
    window.history.replaceState(null, '', toQuery(st));
    try {
      await navigator.clipboard.writeText(window.location.href);
      setToast({ msg: 'リンクをコピーしました', n: Date.now() });
    } catch {
      setToast({ msg: 'コピーできませんでした（アドレスバーのURLを共有してください）', n: Date.now() });
    }
  };

  const selectTab = (id: TabId) => {
    // モバイル：開いているタブをもう一度押すとシートを閉じる
    setSheetOpen((open) => !(open && id === tab));
    setTab(id);
  };

  // ガラスが透かす「環境光」。今の配色から作るので、絵を変えるとUI全体の色気も変わる
  const glow = glStyle
    ? [st.palette[1], st.palette[2], st.palette[3]]
    : Array(3).fill(isHex(st.line.strokeColor) ? st.line.strokeColor : '#3f7de0');
  const ambient = [
    `radial-gradient(60% 55% at 12% 8%, ${glow[0]}50, transparent 70%)`,
    `radial-gradient(55% 60% at 95% 35%, ${glow[1]}45, transparent 70%)`,
    `radial-gradient(70% 55% at 55% 105%, ${glow[2]}45, transparent 70%)`,
  ].join(',');

  const res = RESOLUTIONS[st.resolution];

  return (
    <div className="relative h-dvh w-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 transition-[background] duration-700" style={{ background: ambient }} />

      {toast && (
        <div key={toast.n} role="status" className="glass toast absolute left-1/2 top-4 z-50 max-w-[90vw] rounded-full px-5 py-2.5 text-[13px] font-medium">
          {toast.msg}
        </div>
      )}

      <div className="relative z-10 flex h-full flex-col lg:flex-row">
        {/* 左：ヘッダー + プレビュー */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-5 lg:pt-4">
            <div className="glass flex h-12 items-center gap-2 rounded-full pl-3.5 pr-5">
              <Logo />
              <h1 className="text-[21px] font-light tracking-widest" style={{ fontFamily: "'Outfit', sans-serif" }}>ArToram</h1>
            </div>
            <div className="hidden min-w-0 flex-1 truncate text-center text-[12px] text-white/40 md:block">
              {glStyle ? `${glStyle.name} — ${glStyle.sub}` : `Line — ${st.line.mode}`}
              <span className="mx-2 text-white/20">|</span>
              <span className="font-mono tabular-nums">{res.w}×{res.h}</span>
            </div>
            <div className="glass flex h-12 items-center gap-0.5 rounded-full px-1">
              <BarButton icon={playing ? 'pause' : 'play'} label={playing ? '一時停止' : '再生'} onClick={() => setPlaying((p) => !p)} />
              <BarButton icon="dice" label="ランダム" onClick={() => patch(randomize)} disabled={!!busy} />
              <BarButton icon="link" label="リンクをコピー" onClick={copyLink} />
            </div>
          </header>

          <div className="min-h-0 flex-1 p-3 lg:p-5">
            <div ref={areaRef} className="flex h-full w-full items-center justify-center overflow-hidden">
              <canvas
                key={engine}
                ref={canvasRef}
                className="block rounded-[22px] shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_30px_80px_rgba(0,0,0,0.55)]"
              />
            </div>
          </div>
        </div>

        {/* 右（モバイルでは下）：コントロールパネル */}
        <aside className="glass flex shrink-0 flex-col rounded-t-[30px] border-b-0 lg:my-4 lg:mr-4 lg:w-[400px] lg:rounded-[32px] lg:border-b">
          <nav className="order-last shrink-0 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:order-first lg:p-2.5 lg:pb-2">
            <div className="flex rounded-full bg-black/25 p-1">
              {TABS.map((t) => {
                const active = t.id === tab;
                return (
                  <button
                    key={t.id}
                    onClick={() => selectTab(t.id)}
                    aria-pressed={active}
                    className={`press flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium lg:flex-row lg:justify-center lg:gap-1.5 lg:py-2 lg:text-[13px] ${active ? `text-white lg:bg-white/20 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_8px_rgba(0,0,0,0.25)] ${sheetOpen ? 'bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_8px_rgba(0,0,0,0.25)]' : ''}` : 'text-white/50 hover:text-white/80'}`}
                  >
                    <Icon name={t.icon} size={19} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className={`min-h-0 flex-col lg:flex lg:flex-1 ${sheetOpen ? 'flex' : 'hidden'}`}>
            <button
              onClick={() => setSheetOpen(false)}
              aria-label="パネルを閉じる"
              className="flex shrink-0 justify-center pb-1 pt-2.5 lg:hidden"
            >
              <span className="h-1.5 w-10 rounded-full bg-white/30" />
            </button>
            <div className={`scroll-quiet max-h-[42dvh] min-h-0 overflow-y-auto px-3 pb-2 pt-1 lg:max-h-none lg:flex-1 lg:px-3.5 lg:pb-4 ${busy && tab !== 'export' ? 'pointer-events-none opacity-50' : ''}`}>
              {tab === 'style' && <StyleTab st={st} patch={patch} thumbs={thumbs} />}
              {tab === 'adjust' && <AdjustTab st={st} patch={patch} />}
              {tab === 'color' && <ColorTab st={st} patch={patch} />}
              {tab === 'export' && (
                <ExportTab
                  st={st} patch={patch} busy={busy} canVideo={!!videoMime}
                  onSavePng={savePng} onSaveVideo={saveVideo} onCopyLink={copyLink}
                />
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
