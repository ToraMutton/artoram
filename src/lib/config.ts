// アプリ全体で共有する型・定数（解像度、パレット、状態の形）

// 解像度の定義（既存キーは共有URL互換のため名前を変えない）
export const RESOLUTIONS = {
  'FHD (1080p)': { w: 1920, h: 1080 },
  'WQHD (1440p)': { w: 2560, h: 1440 },
  '4K (2160p)': { w: 3840, h: 2160 },
  'Ultrawide (3440×1440)': { w: 3440, h: 1440 },
  'Square (2048×2048)': { w: 2048, h: 2048 },
  'iPhone (1290×2796)': { w: 1290, h: 2796 },
  'Android (1080×2400)': { w: 1080, h: 2400 },
  'iPad (2048×2732)': { w: 2048, h: 2732 },
} as const;

export type ResKey = keyof typeof RESOLUTIONS;
export const DEFAULT_RES: ResKey = 'FHD (1080p)';

// 2Dライン（従来機能）のパラメータ。キー名は旧URLと同じ
export type LineParams = {
  mode: string;
  points: number;
  waves: number;
  waveHeight: number;
  baseRadius: number;
  rotationSpeed: number;
  waveSpeed: number;
  fadeOpacity: number;
  bgColor: string;
  strokeColor: string;
};

export const DEFAULT_LINE: LineParams = {
  mode: 'Chaos',
  points: 890,
  waves: 7,
  waveHeight: 30,
  baseRadius: 226,
  rotationSpeed: -0.5,
  waveSpeed: -6.6,
  fadeOpacity: 0.22,
  bgColor: '#1a1a1a',
  strokeColor: '#00aaff',
};

// アプリの状態まるごと
export type AppState = {
  style: string; // 'line' またはシェーダースタイルのid
  line: LineParams;
  vals: Record<string, number[]>; // スタイルごとのスライダー値（切り替えても覚えておく）
  palette: string[]; // 5色 [背景, 色1, 色2, 色3, アクセント]
  seed: number;
  speed: number;
  grain: number;
  vignette: number;
  resolution: ResKey;
};

// パレットは [背景, 色1, 色2, 色3, アクセント] の5色
export type Palette = { id: string; name: string; colors: string[]; light?: boolean };

export const PALETTES: Palette[] = [
  { id: 'aurora', name: 'Aurora', colors: ['#04060f', '#16c79a', '#19a7ce', '#7b5cd6', '#eafff6'] },
  { id: 'sunset', name: 'Sunset', colors: ['#1a0b2e', '#ff5e62', '#ff9966', '#ffd56b', '#fff3d6'] },
  { id: 'ocean', name: 'Ocean', colors: ['#03111f', '#0b4f8a', '#1fa2ff', '#12d8fa', '#a6ffcb'] },
  { id: 'neon', name: 'Neon', colors: ['#0a0118', '#ff2e97', '#7a2cff', '#00e5ff', '#f9f871'] },
  { id: 'iris', name: 'Iris', colors: ['#0c0a1f', '#3b2f8f', '#7f5af0', '#e45fd0', '#ffd1f7'] },
  { id: 'cobalt', name: 'Cobalt', colors: ['#06080d', '#1c3d7a', '#3f7de0', '#9cc4ff', '#f2f7ff'] },
  { id: 'ember', name: 'Ember', colors: ['#0d0503', '#8a1c0b', '#e25822', '#ffb347', '#fff1c1'] },
  { id: 'forest', name: 'Forest', colors: ['#08130d', '#1e5631', '#4c9a2a', '#a4de02', '#f1ffd0'] },
  { id: 'vapor', name: 'Vapor', colors: ['#1b1035', '#ff71ce', '#b967ff', '#01cdfe', '#fffb96'] },
  { id: 'candy', name: 'Candy', colors: ['#12061f', '#ff4d6d', '#ff9e00', '#3ddc97', '#f8f9fa'] },
  { id: 'gold', name: 'Gold', colors: ['#0b0906', '#5c4514', '#b8892b', '#f1cf6b', '#fff7d6'] },
  { id: 'mono', name: 'Mono', colors: ['#0a0a0a', '#3a3a3a', '#7d7d7d', '#c8c8c8', '#ffffff'] },
  { id: 'sakura', name: 'Sakura', colors: ['#fdf2f4', '#f7b7c5', '#f48fb1', '#c79bf2', '#ffffff'], light: true },
  { id: 'peach', name: 'Peach', colors: ['#fff4e6', '#ffb88c', '#ff8fa3', '#c4a1ff', '#ffffff'], light: true },
  { id: 'mint', name: 'Mint', colors: ['#effaf5', '#9be3c9', '#5cc9d6', '#7aa5f7', '#ffffff'], light: true },
  { id: 'glacier', name: 'Glacier', colors: ['#e8f1f8', '#a9cdee', '#6d9fdc', '#4d6fc4', '#ffffff'], light: true },
];

export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];

export const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
