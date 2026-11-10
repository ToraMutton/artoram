// 状態の初期化・URLとの相互変換・ランダム生成
import {
  DEFAULT_LINE, DEFAULT_RES, PALETTES, RESOLUTIONS, isHex, paletteById,
  type AppState, type LineParams, type ResKey,
} from './config';
import { GL_BY_ID, GL_STYLES, defaultVals, type GLStyle } from '../styles';
import { LINE_MODES } from '../engines/line2d';
import { hasWebGL2, type GLUniforms } from '../engines/gl';

const DEFAULT_STYLE = 'aurora';

const num = (v: string | null, fallback: number) => {
  if (v === null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const LINE_NUM_KEYS = ['points', 'waves', 'waveHeight', 'baseRadius', 'rotationSpeed', 'waveSpeed', 'fadeOpacity'] as const;

// URLから状態を復元する。
// 旧バージョンのURL（?mode=Chaos&points=...）は style が無く mode があるので、2Dラインとして開く
export const loadState = (): AppState => {
  const p = new URLSearchParams(window.location.search);

  const line: LineParams = { ...DEFAULT_LINE };
  line.mode = p.get('mode') ?? line.mode;
  for (const k of LINE_NUM_KEYS) line[k] = num(p.get(k), line[k]);
  const bg = p.get('bgColor');
  if (bg && isHex(bg)) line.bgColor = bg;
  line.strokeColor = p.get('strokeColor') ?? line.strokeColor;

  const styleParam = p.get('style');
  let style = DEFAULT_STYLE;
  if (styleParam && (styleParam === 'line' || GL_BY_ID[styleParam])) style = styleParam;
  else if (p.has('mode')) style = 'line';
  if (!hasWebGL2) style = 'line';

  const gl = GL_BY_ID[style];
  const vals: Record<string, number[]> = {};
  if (gl) {
    const given = (p.get('v') ?? '').split(',');
    vals[gl.id] = gl.params.map((d, i) => num(given[i] ?? null, d.def));
  }

  const colors = (p.get('c') ?? '').split('-').map((c) => `#${c}`);
  const palette = colors.length === 5 && colors.every(isHex)
    ? colors
    : [...paletteById(gl?.palette ?? 'aurora').colors];

  const res = p.get('resolution');
  return {
    style,
    line,
    vals,
    palette,
    seed: Math.floor(num(p.get('seed'), 7)),
    speed: num(p.get('speed'), 1),
    grain: num(p.get('grain'), 0.15),
    vignette: num(p.get('vig'), 0.25),
    resolution: res && res in RESOLUTIONS ? (res as ResKey) : DEFAULT_RES,
  };
};

export const toQuery = (s: AppState) => {
  const p = new URLSearchParams();
  if (s.style === 'line') {
    // 旧バージョンとまったく同じ形式で書き出す
    Object.entries(s.line).forEach(([k, v]) => p.set(k, String(v)));
    p.set('resolution', s.resolution);
  } else {
    p.set('style', s.style);
    p.set('v', valsOf(s).join(','));
    p.set('c', s.palette.map((c) => c.slice(1)).join('-'));
    p.set('seed', String(s.seed));
    p.set('speed', String(s.speed));
    p.set('grain', String(s.grain));
    p.set('vig', String(s.vignette));
    p.set('resolution', s.resolution);
  }
  return `?${p.toString()}`;
};

// 現在のスタイルのスライダー値（未設定ならデフォルト）
export const valsOf = (s: AppState): number[] => {
  const gl = GL_BY_ID[s.style];
  if (!gl) return [];
  return s.vals[gl.id] ?? defaultVals(gl);
};

export const uniformsOf = (s: AppState, time: number): GLUniforms => ({
  time,
  seed: s.seed,
  palette: s.palette,
  vals: valsOf(s),
  grain: s.grain,
  vignette: s.vignette,
});

// ---- ランダム ----

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const randomSeed = () => Math.floor(Math.random() * 10000);

const hslToHex = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

const snap = (v: number, step: number) => Number((Math.round(v / step) * step).toFixed(4));

const randomVals = (style: GLStyle) =>
  // 両端の極端な値は破綻しやすいので、可動域の中央80%から選ぶ
  style.params.map((d) => snap(d.min + (d.max - d.min) * (0.1 + Math.random() * 0.8), d.step));

// 今と同じグループ（壁紙 / 3D / ライン）の中でランダムに作り直す
export const randomize = (s: AppState): AppState => {
  const cur = GL_BY_ID[s.style];
  if (!cur) {
    return {
      ...s,
      line: {
        ...s.line,
        strokeColor: hslToHex(Math.floor(Math.random() * 360), 0.7, 0.6),
        mode: pick(LINE_MODES).id,
        points: Math.floor(Math.random() * 1990) + 10,
        waves: Math.floor(Math.random() * 49) + 1,
        waveHeight: Math.floor(Math.random() * 500),
        baseRadius: Math.floor(Math.random() * 490) + 10,
        rotationSpeed: parseFloat(((Math.random() * 4) - 2).toFixed(1)),
        waveSpeed: parseFloat(((Math.random() * 20) - 10).toFixed(1)),
        fadeOpacity: parseFloat((Math.random() * 0.49 + 0.01).toFixed(2)),
      },
    };
  }
  const style = pick(GL_STYLES.filter((g) => g.group === cur.group));
  const palette = pick(PALETTES.filter((p) => !(style.darkOnly && p.light)));
  return {
    ...s,
    style: style.id,
    vals: { ...s.vals, [style.id]: randomVals(style) },
    palette: [...palette.colors],
    seed: randomSeed(),
  };
};
