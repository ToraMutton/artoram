// すべてのシェーダースタイルで共有するGLSLの部品。
//
// 仕組み：各スタイルは `vec3 render(vec2 uv, vec2 p)` という関数を1つ書くだけ。
//   uv … 画面全体を 0〜1 に正規化した座標（左下が原点）
//   p  … 画面中心が原点、短辺が -1〜1 になる座標（縦長でも横長でも形が歪まない）
// HEAD(共通の道具) + スタイル本体 + TAIL(main関数) を連結して1本のフラグメントシェーダーにする。
//
// 色は「リニア空間」で計算して最後にガンマ補正する。こうすると色の混ざり方が濁りにくい。

export const HEAD = `#version 300 es
precision highp float;

uniform vec2 uRes;      // 出力全体の解像度(px)
uniform vec2 uOffset;   // タイル分割レンダリング時の、このタイルの左下位置(px)
uniform float uTime;
uniform float uSeed;    // シードから作った位相(0〜100)
uniform vec2 uSeedV;    // シードから作ったノイズ空間のずらし量
uniform vec3 uPal[5];   // パレット [背景, 色1, 色2, 色3, アクセント]（リニア）
uniform vec4 uA;        // スタイル固有のスライダー4本
uniform float uGrain;
uniform float uVignette;
uniform int uAA;        // 1辺あたりのサンプル数（書き出し時は2 = 4倍スーパーサンプリング）
out vec4 fragColor;

#define PI 3.14159265359

// ---- 乱数（ピクセル座標のような大きい値でも崩れにくいハッシュ） ----
float hash21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

// ---- グラディエントノイズ（パーリンノイズ）: だいたい 0〜1 を返す ----
vec2 grad2(vec2 i){ float a = hash21(i) * 6.2831853; return vec2(cos(a), sin(a)); }
float gnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0);
  float a = dot(grad2(i), f);
  float b = dot(grad2(i+vec2(1.0,0.0)), f-vec2(1.0,0.0));
  float c = dot(grad2(i+vec2(0.0,1.0)), f-vec2(0.0,1.0));
  float d = dot(grad2(i+vec2(1.0,1.0)), f-vec2(1.0,1.0));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y) * 0.7 + 0.5;
}
// fbm = ノイズを周波数を上げながら重ねたもの。雲や大理石のような「自然なムラ」の素
float fbm(vec2 p){
  float a = 0.5, s = 0.0;
  for(int i=0;i<5;i++){ s += a*gnoise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= 0.5; }
  return s / 0.96875;
}
float fbm3(vec2 p){
  float a = 0.5, s = 0.0;
  for(int i=0;i<3;i++){ s += a*gnoise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= 0.5; }
  return s / 0.875;
}

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }

// パレット5色を 0〜1 でなめらかにたどる
vec3 pal(float t){
  t = clamp(t, 0.0, 1.0) * 4.0;
  int i = int(floor(t));
  if(i >= 4) return uPal[4];
  return mix(uPal[i], uPal[i+1], smoothstep(0.0, 1.0, fract(t)));
}

// 星空：マス目ごとに確率で星を1つ置く
float starField(vec2 p, float density){
  vec2 g = floor(p); vec2 f = fract(p) - 0.5;
  float h = hash21(g);
  if(h > density) return 0.0;
  vec2 o = (hash22(g + 3.7) - 0.5) * 0.7;
  float b = hash21(g + 9.1);
  return smoothstep(0.035 + 0.06*b, 0.0, length(f - o)) * (0.35 + 0.65*b);
}

// メッシュグラデーション：ゆがめた空間に5色の「色の源」を置き、距離の逆数で混ぜる
vec3 meshGradient(vec2 p, float scale, float warp, float sharp, float t){
  vec2 q = p * scale;
  vec2 w = vec2(fbm(q*0.7 + uSeedV + vec2(0.0, t)), fbm(q*0.7 + uSeedV + vec2(31.7, -t))) - 0.5;
  q += w * warp * 2.0;
  vec3 col = vec3(0.0); float ws = 0.0;
  for(int i=0;i<5;i++){
    float fi = float(i);
    vec2 c = 1.1 * vec2(sin(fi*2.399 + uSeed + t*(0.6+0.17*fi)), cos(fi*1.618 + uSeed*1.7 + t*(0.45+0.13*fi)));
    float d2 = dot(q-c, q-c);
    float wgt = pow(1.0/(d2 + 0.05), sharp);
    col += uPal[i]*wgt; ws += wgt;
  }
  return col / ws;
}

// 3D用：パレットから作る「スタジオ照明」的な環境光。反射に使うと金属やガラスっぽく見える
vec3 envMap(vec3 d){
  vec3 c = mix(uPal[0]*0.35, uPal[1], smoothstep(-1.0, 0.2, d.y));
  c = mix(c, uPal[2], smoothstep(0.0, 1.0, d.y)*0.8);
  c += uPal[3]*pow(max(dot(d, normalize(vec3(-0.7,0.2,0.6))), 0.0), 6.0)*0.9;
  c += uPal[4]*pow(max(dot(d, normalize(vec3(0.6,0.7,0.4))), 0.0), 24.0)*1.6;
  return c;
}

vec3 render(vec2 uv, vec2 p);
`;

export const TAIL = `
void main(){
  vec2 frag = gl_FragCoord.xy + uOffset;
  float n = float(uAA);
  vec3 col = vec3(0.0);
  for(int j=0;j<uAA;j++){
    for(int i=0;i<uAA;i++){
      vec2 f = frag + (vec2(float(i), float(j)) + 0.5)/n - 0.5;
      col += render(f/uRes, (f*2.0 - uRes)/min(uRes.x, uRes.y));
    }
  }
  col /= n*n;
  vec2 uv = frag/uRes;
  col *= 1.0 - uVignette*smoothstep(0.3, 1.1, length(uv-0.5)*1.6);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0/2.2));
  // フィルム粒子。grain=0でも1/255ぶんだけ混ぜて、グラデーションの縞(バンディング)を防ぐ
  float g = hash21(frag + fract(uSeed*0.37)*91.0) - 0.5;
  col += g*(uGrain*0.16 + 1.5/255.0);
  fragColor = vec4(col, 1.0);
}
`;

// レイマーチング用の部品。これより前に `float map(vec3 p)`（形までの距離を返す関数）を定義しておく。
// レイマーチング = 視線を「一番近い表面までの距離」ぶんずつ進めて、ぶつかる場所を探す描き方。
export const RAYMARCH = `
vec3 calcNormal(vec3 p){
  const vec2 e = vec2(1.0,-1.0)*0.0015;
  return normalize(e.xyy*map(p+e.xyy) + e.yyx*map(p+e.yyx) + e.yxy*map(p+e.yxy) + e.xxx*map(p+e.xxx));
}
float march(vec3 ro, vec3 rd, float tmax){
  float t = 0.0;
  for(int i=0;i<90;i++){
    float d = map(ro + rd*t);
    if(d < 0.0008*t + 0.0004) return t;
    t += d;
    if(t > tmax) break;
  }
  return -1.0;
}
float calcAO(vec3 p, vec3 n){
  float o = 0.0, s = 1.0;
  for(int i=1;i<=4;i++){ float h = 0.07*float(i); o += (h - map(p + n*h))*s; s *= 0.6; }
  return clamp(1.0 - 2.0*o, 0.0, 1.0);
}
`;

export const frag = (body: string) => HEAD + body + TAIL;
