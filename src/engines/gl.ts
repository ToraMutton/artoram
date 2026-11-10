// WebGL2 シェーダーエンジン。
// やっていることは単純で、「画面全体を覆う三角形を1枚描き、各ピクセルの色をフラグメントシェーダーに計算させる」だけ。
// 模様の中身はすべて src/styles/ のGLSLにある。
import type { GLStyle } from '../styles';

export type GLUniforms = {
  time: number;
  seed: number;
  palette: string[];
  vals: number[];
  grain: number;
  vignette: number;
};

export type RenderOpts = {
  full?: [number, number]; // 出力全体の解像度（タイル分割時。省略時はキャンバスサイズ）
  offset?: [number, number]; // このタイルの左下位置
  aa?: number; // 1辺あたりのサンプル数
};

// 頂点バッファなしで全画面を覆う三角形を作る定番テクニック
const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p*2.0 - 1.0, 0.0, 1.0);
}`;

const UNIFORMS = ['uRes', 'uOffset', 'uTime', 'uSeed', 'uSeedV', 'uPal', 'uA', 'uGrain', 'uVignette', 'uAA'] as const;
type Prog = { prog: WebGLProgram; loc: Record<string, WebGLUniformLocation | null> };

// シード値(整数)から再現可能な乱数列を作る
const mulberry32 = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// sRGBの16進カラー → リニアRGB
const hexToLinear = (hex: string, out: Float32Array, at: number) => {
  for (let i = 0; i < 3; i++) {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    out[at + i] = Math.pow(Number.isFinite(v) ? v : 0, 2.2);
  }
};

export const hasWebGL2 = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
})();

export class GLRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null;
  private programs = new Map<string, Prog | null>();
  private vao: WebGLVertexArrayObject | null = null;
  private lost = false;
  private palBuf = new Float32Array(15);
  private onLost = (e: Event) => { e.preventDefault(); this.lost = true; };
  private onRestored = () => { this.lost = false; this.programs.clear(); this.vao = null; };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: false, stencil: false,
      powerPreference: 'high-performance',
    });
    // モバイルではメモリ逼迫時にGPUコンテキストが破棄されることがある。復帰したらシェーダーを作り直す
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  get ok() { return !!this.gl && !this.lost; }

  // サイズが変わったときだけ代入する（代入のたびに描画バッファが再確保されて重いため）
  setSize(w: number, h: number) {
    if (this.canvas.width === w && this.canvas.height === h) return false;
    this.canvas.width = w;
    this.canvas.height = h;
    return true;
  }

  private program(style: GLStyle): Prog | null {
    const gl = this.gl!;
    const cached = this.programs.get(style.id);
    if (cached !== undefined) return cached;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, style.frag);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    let result: Prog | null = null;
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const loc: Prog['loc'] = {};
      for (const name of UNIFORMS) loc[name] = gl.getUniformLocation(prog, name);
      result = { prog, loc };
    } else if (!gl.isContextLost()) {
      console.error(`[shader:${style.id}]`, gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog));
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (gl.isContextLost()) return null; // ロスト中の失敗はキャッシュしない
    this.programs.set(style.id, result);
    return result;
  }

  render(style: GLStyle, u: GLUniforms, opts: RenderOpts = {}): boolean {
    const gl = this.gl;
    if (!gl || this.lost) return false;
    const p = this.program(style);
    if (!p) return false;
    if (!this.vao) this.vao = gl.createVertexArray();

    const w = this.canvas.width, h = this.canvas.height;
    const [fw, fh] = opts.full ?? [w, h];
    const [ox, oy] = opts.offset ?? [0, 0];
    const rnd = mulberry32(u.seed);

    gl.viewport(0, 0, w, h);
    gl.useProgram(p.prog);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(p.loc.uRes, fw, fh);
    gl.uniform2f(p.loc.uOffset, ox, oy);
    gl.uniform1f(p.loc.uTime, u.time);
    gl.uniform1f(p.loc.uSeed, rnd() * 100);
    gl.uniform2f(p.loc.uSeedV, rnd() * 64, rnd() * 64);
    for (let i = 0; i < 5; i++) hexToLinear(u.palette[i] ?? '#000000', this.palBuf, i * 3);
    gl.uniform3fv(p.loc.uPal, this.palBuf);
    gl.uniform4f(p.loc.uA, u.vals[0] ?? 0, u.vals[1] ?? 0, u.vals[2] ?? 0, u.vals[3] ?? 0);
    gl.uniform1f(p.loc.uGrain, u.grain);
    gl.uniform1f(p.loc.uVignette, u.vignette);
    gl.uniform1i(p.loc.uAA, opts.aa ?? 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  // release=true は使い捨てキャンバス用（GPUコンテキストごと解放する）。
  // 画面表示用のキャンバスは同じ要素でコンテキストを使い回すので解放しない
  dispose(release = false) {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    const gl = this.gl;
    if (!gl) return;
    for (const p of this.programs.values()) if (p) gl.deleteProgram(p.prog);
    this.programs.clear();
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.vao = null;
    if (release) gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.gl = null;
  }
}

// 高解像度の静止画を「タイル分割」で描く。
// 4Kを一発で描くとGPUが長時間固まってブラウザに強制終了されることがあるので、
// 小さなタイルごとに描いては2Dキャンバスへ貼り付けていく。
export const renderGLStill = async (
  style: GLStyle,
  u: GLUniforms,
  W: number,
  H: number,
  onProgress?: (p: number) => void,
) => {
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');

  const TILE = 512;
  const glCanvas = document.createElement('canvas');
  const r = new GLRenderer(glCanvas);
  try {
    const total = Math.ceil(W / TILE) * Math.ceil(H / TILE);
    let done = 0;
    for (let y = 0; y < H; y += TILE) {
      for (let x = 0; x < W; x += TILE) {
        const tw = Math.min(TILE, W - x), th = Math.min(TILE, H - y);
        r.setSize(tw, th);
        // WebGLのy軸は下が0なので、上からy番目のタイルの左下は H - y - th
        const ok = r.render(style, u, { full: [W, H], offset: [x, H - y - th], aa: 2 });
        if (!ok) throw new Error('WebGL render failed');
        ctx.drawImage(glCanvas, x, y);
        onProgress?.(++done / total);
        await new Promise((res) => setTimeout(res, 0)); // 画面が固まらないよう1タイルごとに譲る
      }
    }
  } finally {
    r.dispose(true);
  }
  return out;
};
