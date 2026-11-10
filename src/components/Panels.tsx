// コントロールパネルの4つのタブの中身
import { useState } from 'react';
import { PALETTES, RESOLUTIONS, type AppState, type LineParams, type ResKey } from '../lib/config';
import { randomSeed, valsOf } from '../lib/state';
import { VIDEO_SECONDS } from '../lib/export';
import { GL_BY_ID, GL_STYLES, defaultVals } from '../styles';
import { LINE_MODES } from '../engines/line2d';
import { hasWebGL2 } from '../engines/gl';
import { Group, Icon, Segmented, Slider, Swatch } from './ui';

type Patch = (fn: (s: AppState) => AppState) => void;
type GroupId = 'wallpaper' | '3d' | 'line';

const GROUPS: { id: GroupId; label: string }[] = [
  { id: 'wallpaper', label: '壁紙' },
  { id: '3d', label: '3D' },
  { id: 'line', label: 'ライン' },
];

const samePalette = (a: string[], b: string[]) => a.every((c, i) => c.toLowerCase() === b[i]?.toLowerCase());

// ざっくりした明るさ（0〜1）。背景が明るいかどうかの判定用
const luminance = (hex: string) =>
  (parseInt(hex.slice(1, 3), 16) * 0.299 + parseInt(hex.slice(3, 5), 16) * 0.587 + parseInt(hex.slice(5, 7), 16) * 0.114) / 255;

// ---------------- スタイル ----------------

const StyleCard = ({ name, sub, thumb, selected, onClick }: {
  name: string; sub: string; thumb?: string; selected: boolean; onClick: () => void;
}) => (
  <button onClick={onClick} aria-pressed={selected} className="press group min-w-0 text-left">
    <div className={`relative aspect-[16/10] overflow-hidden rounded-2xl bg-white/5 ${selected ? 'shadow-[0_0_0_2px_#fff,0_8px_24px_rgba(0,0,0,0.4)]' : 'shadow-[0_0_0_1px_rgba(255,255,255,0.1)] group-hover:shadow-[0_0_0_1px_rgba(255,255,255,0.35)]'}`}>
      {thumb && <img src={thumb} alt="" className="h-full w-full object-cover" draggable={false} />}
      {selected && (
        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black">
          <Icon name="check" size={13} />
        </span>
      )}
    </div>
    <div className="mt-1.5 truncate px-0.5 text-[13px] font-medium leading-tight text-white/90">{name}</div>
    <div className="truncate px-0.5 text-[11px] leading-tight text-white/40">{sub}</div>
  </button>
);

export const StyleTab = ({ st, patch, thumbs }: { st: AppState; patch: Patch; thumbs: Record<string, string> }) => {
  const current = GL_BY_ID[st.style];
  const [group, setGroup] = useState<GroupId>(current?.group ?? 'line');

  const pickGL = (id: string) => patch((s) => {
    const style = GL_BY_ID[id]!;
    // サムネと同じ雰囲気で始められるよう、パレットがプリセットのままならスタイルの「顔」の配色に替える。
    // 自分で色を作り込んでいる場合は尊重する（ただし暗い背景が前提のスタイルに明るい背景は合わないので替える）
    const untouched = PALETTES.some((p) => samePalette(p.colors, s.palette));
    const clash = style.darkOnly && luminance(s.palette[0]) > 0.5;
    const signature = PALETTES.find((p) => p.id === style.palette)!.colors;
    return { ...s, style: id, palette: untouched || clash ? [...signature] : s.palette };
  });

  return (
    <div>
      {hasWebGL2 ? (
        <div className="mb-3"><Segmented options={GROUPS} value={group} onChange={setGroup} /></div>
      ) : (
        <p className="mb-3 px-1 text-[12px] text-white/50">この端末はWebGL2に対応していないため、ラインのみ利用できます。</p>
      )}
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-3 sm:grid-cols-4 lg:grid-cols-3">
        {hasWebGL2 && group !== 'line'
          ? GL_STYLES.filter((g) => g.group === group).map((g) => (
            <StyleCard key={g.id} name={g.name} sub={g.sub} thumb={thumbs[g.id]} selected={st.style === g.id} onClick={() => pickGL(g.id)} />
          ))
          : LINE_MODES.map((m) => (
            <StyleCard
              key={m.id} name={m.id} sub={m.label} thumb={thumbs[`line:${m.id}`]}
              selected={st.style === 'line' && st.line.mode === m.id}
              onClick={() => patch((s) => ({ ...s, style: 'line', line: { ...s.line, mode: m.id } }))}
            />
          ))}
      </div>
    </div>
  );
};

// ---------------- 調整 ----------------

const ResetButton = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} className="press rounded-full px-2 text-[12px] text-white/55 hover:text-white">リセット</button>
);

export const AdjustTab = ({ st, patch }: { st: AppState; patch: Patch }) => {
  const style = GL_BY_ID[st.style];

  if (!style) {
    const set = (key: keyof LineParams) => (v: number) => patch((s) => ({ ...s, line: { ...s.line, [key]: v } }));
    const l = st.line;
    return (
      <div>
        <Group title="形状">
          <Slider label="頂点数" value={l.points} min={10} max={2000} step={1} onChange={set('points')} />
          <Slider label="波の数 / 頂点係数" value={l.waves} min={1} max={50} step={1} onChange={set('waves')} />
          <Slider label="振幅 / 歪み" value={l.waveHeight} min={0} max={500} step={1} onChange={set('waveHeight')} />
          <Slider label="基本半径" value={l.baseRadius} min={10} max={1500} step={1} onChange={set('baseRadius')} />
        </Group>
        <Group title="モーション">
          <Slider label="回転速度" value={l.rotationSpeed} min={-2} max={2} step={0.1} onChange={set('rotationSpeed')} />
          <Slider label="時間変化速度" value={l.waveSpeed} min={-10} max={10} step={0.1} onChange={set('waveSpeed')} />
          <Slider label="残像の濃さ" value={l.fadeOpacity} min={0.01} max={0.5} step={0.01} onChange={set('fadeOpacity')} />
        </Group>
      </div>
    );
  }

  const vals = valsOf(st);
  const setVal = (i: number) => (v: number) => patch((s) => {
    const next = [...valsOf(s)];
    next[i] = v;
    return { ...s, vals: { ...s.vals, [style.id]: next } };
  });

  return (
    <div>
      <Group
        title={`${style.name} のかたち`}
        action={<ResetButton onClick={() => patch((s) => ({ ...s, vals: { ...s.vals, [style.id]: defaultVals(style) } }))} />}
      >
        {style.params.map((d, i) => (
          <Slider key={d.label} label={d.label} value={vals[i] ?? d.def} min={d.min} max={d.max} step={d.step} onChange={setVal(i)} />
        ))}
      </Group>
      <Group title="シード（同じ設定のまま配置だけ変える）">
        <div className="flex items-center justify-between px-4 py-2.5">
          <span className="font-mono text-[15px] tabular-nums text-white/85">#{String(st.seed).padStart(4, '0')}</span>
          <button
            onClick={() => patch((s) => ({ ...s, seed: randomSeed() }))}
            className="press flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1.5 text-[13px] font-medium hover:bg-white/20"
          >
            <Icon name="shuffle" size={16} />振り直す
          </button>
        </div>
      </Group>
      <Group title="モーション">
        <Slider label="速度" value={st.speed} min={0} max={3} step={0.05} onChange={(v) => patch((s) => ({ ...s, speed: v }))} />
      </Group>
      <Group title="仕上げ">
        <Slider label="フィルム粒子" value={st.grain} min={0} max={1} step={0.01} onChange={(v) => patch((s) => ({ ...s, grain: v }))} />
        <Slider label="周辺減光" value={st.vignette} min={0} max={1} step={0.01} onChange={(v) => patch((s) => ({ ...s, vignette: v }))} />
      </Group>
    </div>
  );
};

// ---------------- カラー ----------------

const SLOT_LABELS = ['背景', '色 1', '色 2', '色 3', 'アクセント'];

export const ColorTab = ({ st, patch }: { st: AppState; patch: Patch }) => {
  const style = GL_BY_ID[st.style];
  const isLine = !style;

  const applyPalette = (colors: string[]) => patch((s) => (
    isLine
      ? { ...s, line: { ...s.line, bgColor: colors[0], strokeColor: colors[3] } }
      : { ...s, palette: [...colors] }
  ));
  const isActive = (colors: string[]) => (
    isLine
      ? st.line.bgColor.toLowerCase() === colors[0] && st.line.strokeColor.toLowerCase() === colors[3]
      : samePalette(colors, st.palette)
  );

  return (
    <div>
      <Group title="カスタム">
        <div className="flex gap-1 px-3 py-3">
          {isLine ? (
            <>
              <Swatch label="背景色" color={st.line.bgColor} onChange={(c) => patch((s) => ({ ...s, line: { ...s.line, bgColor: c } }))} />
              <Swatch label="線の色" color={st.line.strokeColor} onChange={(c) => patch((s) => ({ ...s, line: { ...s.line, strokeColor: c } }))} />
            </>
          ) : st.palette.map((c, i) => (
            <Swatch
              key={i} label={SLOT_LABELS[i]} color={c}
              onChange={(v) => patch((s) => ({ ...s, palette: s.palette.map((x, j) => (j === i ? v : x)) }))}
            />
          ))}
        </div>
      </Group>
      <Group title="パレット">
        <div className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-4 lg:grid-cols-2">
          {PALETTES.filter((p) => !(style?.darkOnly && p.light)).map((p) => (
            <button
              key={p.id}
              onClick={() => applyPalette(p.colors)}
              aria-pressed={isActive(p.colors)}
              className={`press flex items-center gap-2 rounded-full p-1 pr-3 ${isActive(p.colors) ? 'bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]' : 'bg-white/5 hover:bg-white/10'}`}
            >
              <span className="flex h-7 w-16 shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]">
                {p.colors.map((c) => <span key={c} className="flex-1" style={{ backgroundColor: c }} />)}
              </span>
              <span className="truncate text-[12px] text-white/80">{p.name}</span>
            </button>
          ))}
        </div>
      </Group>
    </div>
  );
};

// ---------------- 書き出し ----------------

export type Busy = { kind: 'png' | 'video'; progress: number } | null;

export const ExportTab = ({ st, patch, busy, canVideo, onSavePng, onSaveVideo, onCopyLink }: {
  st: AppState; patch: Patch; busy: Busy; canVideo: boolean;
  onSavePng: () => void; onSaveVideo: () => void; onCopyLink: () => void;
}) => (
  <div>
    <Group title="解像度">
      <div className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-4 lg:grid-cols-2">
        {(Object.keys(RESOLUTIONS) as ResKey[]).map((key) => {
          const { w, h } = RESOLUTIONS[key];
          const k = 18 / Math.max(w, h);
          const active = st.resolution === key;
          return (
            <button
              key={key}
              onClick={() => patch((s) => ({ ...s, resolution: key }))}
              aria-pressed={active}
              className={`press flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left ${active ? 'bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]' : 'bg-white/5 hover:bg-white/10'}`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                <span className={`block rounded-[3px] border-[1.5px] ${active ? 'border-white' : 'border-white/45'}`} style={{ width: w * k, height: h * k }} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-medium text-white/90">{key.split(' (')[0]}</span>
                <span className="block font-mono text-[10px] tabular-nums text-white/40">{w}×{h}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Group>

    {busy && (
      <div className="mb-3 px-1">
        <div className="mb-1.5 text-[12px] text-white/60">
          {busy.kind === 'png'
            ? `高画質でレンダリング中… ${Math.round(busy.progress * 100)}%`
            : `録画中… ${(busy.progress * VIDEO_SECONDS).toFixed(1)} / ${VIDEO_SECONDS.toFixed(1)}秒（タブを切り替えないでください）`}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/12">
          <div className="h-full rounded-full bg-white transition-[width] duration-150" style={{ width: `${busy.progress * 100}%` }} />
        </div>
      </div>
    )}

    <div className="flex flex-col gap-2">
      <button
        onClick={onSavePng}
        disabled={!!busy}
        className="press flex items-center justify-center gap-2 rounded-full bg-white py-3 text-[15px] font-semibold text-black hover:bg-white/90 disabled:opacity-40"
      >
        <Icon name="download" />画像を保存
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onSaveVideo}
          disabled={!!busy || !canVideo}
          title={canVideo ? undefined : 'このブラウザは動画出力に対応していません'}
          className="press flex items-center justify-center gap-2 rounded-full bg-white/12 py-2.5 text-[14px] font-medium hover:bg-white/20 disabled:opacity-40"
        >
          <Icon name="film" size={18} />動画（{VIDEO_SECONDS}秒）
        </button>
        <button
          onClick={onCopyLink}
          className="press flex items-center justify-center gap-2 rounded-full bg-white/12 py-2.5 text-[14px] font-medium hover:bg-white/20"
        >
          <Icon name="link" size={18} />リンクをコピー
        </button>
      </div>
    </div>
  </div>
);
