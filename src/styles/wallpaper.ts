// 壁紙系スタイル（平面的だけど「よく見るオシャレ壁紙」の表現）
import { frag } from './common';
import type { GLStyle } from './types';

const mesh: GLStyle = {
  id: 'mesh',
  name: 'Mesh',
  sub: 'メッシュグラデーション',
  group: 'wallpaper',
  palette: 'iris',
  params: [
    { label: 'スケール', min: 0.4, max: 2, step: 0.01, def: 0.9 },
    { label: 'ゆがみ', min: 0, max: 2, step: 0.01, def: 0.8 },
    { label: 'くっきり', min: 0.6, max: 3, step: 0.01, def: 1.4 },
  ],
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  return meshGradient(p, uA.x, uA.y, uA.z, uTime*0.2);
}
`),
};

const fluted: GLStyle = {
  id: 'fluted',
  name: 'Fluted',
  sub: 'リブガラス',
  group: 'wallpaper',
  palette: 'sunset',
  params: [
    { label: 'リブの数', min: 6, max: 80, step: 1, def: 26 },
    { label: '屈折', min: 0, max: 1, step: 0.01, def: 0.45 },
    { label: '角度', min: -1.57, max: 1.57, step: 0.01, def: 0 },
    { label: 'スケール', min: 0.4, max: 2, step: 0.01, def: 0.8 },
  ],
  // 縦溝ガラス越しにグラデーションを見た表現。
  // 溝1本ごとに「レンズ」として見る位置をずらすので、溝の境目で色が段々にズレる。
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  float ribs = uA.x * 0.5;
  vec2 r = rot(uA.z) * p;
  float x = r.x * ribs;
  float f = fract(x) - 0.5;
  float sx = (floor(x) + 0.5 + f*(1.0 + uA.y*5.0)) / ribs;
  vec3 col = meshGradient(rot(-uA.z)*vec2(sx, r.y), uA.w, 0.9, 1.6, uTime*0.2);
  col *= 1.0 - 0.22*pow(abs(f)*2.0, 3.0);            // 溝の端は少し暗く
  col += 0.07*smoothstep(0.12, 0.0, abs(f + 0.27));   // ハイライトの筋
  return col;
}
`),
};

const aurora: GLStyle = {
  id: 'aurora',
  name: 'Aurora',
  sub: 'オーロラ',
  group: 'wallpaper',
  palette: 'aurora',
  darkOnly: true,
  params: [
    { label: '明るさ', min: 0.2, max: 2, step: 0.01, def: 1 },
    { label: '高さ', min: -0.5, max: 0.6, step: 0.01, def: 0.05 },
    { label: '星の量', min: 0, max: 2, step: 0.01, def: 1 },
    { label: '山並み', min: 0, max: 1.5, step: 0.01, def: 0.8 },
  ],
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  vec2 P = p * (min(uRes.x, uRes.y)/uRes.y);   // 縦が常に -1〜1 になる座標
  float t = uTime;
  vec3 col = mix(uPal[0], uPal[0]*0.25, smoothstep(-1.0, 1.0, P.y));
  float tw = 0.75 + 0.25*sin(t*2.0 + hash21(floor(P*45.0 + uSeedV))*40.0);
  col += starField(P*45.0 + uSeedV, 0.12*uA.z)*tw + starField(P*90.0 + uSeedV + 7.0, 0.1*uA.z)*0.5;
  // 光のカーテンを4枚重ねる
  for(int i=0;i<4;i++){
    float fi = float(i);
    float x = P.x*(0.9 + 0.25*fi) + uSeedV.x + fi*13.7;
    float base = uA.y - fi*0.16 + 0.55*(fbm(vec2(x*0.7 + t*0.03*(1.0 + fi*0.3), fi*5.3 + uSeedV.y)) - 0.5)
               + 0.05*(gnoise(vec2(x*9.0 + t*0.05, fi*8.7)) - 0.5);   // 下端を縦スジ単位で少し不揃いにする
    float d = P.y - base;                       // カーテン下端からの高さ
    float rays = smoothstep(0.25, 0.75, fbm(vec2(x*9.0 + t*0.05, fi*3.1 + t*0.02)));  // 縦スジ
    float fall = exp(-max(d, 0.0)*(2.2 + 1.6*rays)) * smoothstep(-0.14, 0.06, d);
    vec3 c = mix(uPal[1 + (i%3)], uPal[1 + ((i+1)%3)], smoothstep(0.0, 0.7, d));
    col += c*fall*(0.25 + 0.75*rays)*uA.x*0.55;
  }
  // 手前の山のシルエット
  float ridge = -0.8 + uA.w*0.45*(fbm(vec2(P.x*1.3 + uSeedV.y, 1.7)) - 0.35);
  col = mix(col, uPal[0]*0.08, smoothstep(ridge + 0.004, ridge - 0.004, P.y)*step(0.001, uA.w));
  return col;
}
`),
};

const silk: GLStyle = {
  id: 'silk',
  name: 'Silk',
  sub: '流体マーブル',
  group: 'wallpaper',
  palette: 'cobalt',
  params: [
    { label: 'スケール', min: 0.3, max: 3, step: 0.01, def: 1.1 },
    { label: 'うねり', min: 0, max: 4, step: 0.01, def: 1.6 },
    { label: '光沢のすじ', min: 0, max: 1, step: 0.01, def: 0.35 },
    { label: 'コントラスト', min: 0.4, max: 2.5, step: 0.01, def: 1 },
  ],
  // ドメインワーピング：ノイズの入力座標を別のノイズでずらす、を2回繰り返すと流体っぽい模様になる
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  float t = uTime*0.06;
  vec2 q = p*uA.x + uSeedV;
  vec2 a = vec2(fbm(q + vec2(0.0, t)), fbm(q + vec2(5.2, 1.3 - t)));
  vec2 b = vec2(fbm(q + uA.y*a + vec2(1.7, 9.2) + t*0.6), fbm(q + uA.y*a + vec2(8.3, 2.8) - t*0.4));
  float f = fbm(q + uA.y*b);
  float v = (f - 0.5)*uA.w*2.2 + 0.5 + (b.x - 0.5)*0.6;
  vec3 col = pal(v);
  float sh = sin((f*18.0 + b.y*6.0)*(1.0 + uA.z*3.0));
  col += uPal[4]*pow(0.5 + 0.5*sh, 6.0)*0.22*uA.z;
  col *= 0.8 + 0.4*smoothstep(0.3, 0.7, a.x);
  return col;
}
`),
};

const waves: GLStyle = {
  id: 'waves',
  name: 'Layers',
  sub: 'レイヤーウェーブ',
  group: 'wallpaper',
  palette: 'ocean',
  params: [
    { label: '層の数', min: 2, max: 14, step: 1, def: 7 },
    { label: '波の高さ', min: 0, max: 2.5, step: 0.01, def: 1 },
    { label: '波の細かさ', min: 0.5, max: 8, step: 0.01, def: 2.4 },
    { label: '影', min: 0, max: 1, step: 0.01, def: 0.6 },
  ],
  // 切り絵のように波形の層を奥から手前へ重ね、1枚ごとに影を落とす
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  float layers = floor(uA.x + 0.5);
  float x = (uv.x - 0.5)*uRes.x/uRes.y;
  float t = uTime*0.25;
  vec3 col = mix(uPal[0], mix(uPal[0], uPal[1], 0.35), uv.y);
  float aa = 1.5/uRes.y;
  for(int i=0;i<14;i++){
    if(float(i) >= layers) break;
    float fi = float(i)/max(layers - 1.0, 1.0);
    float base = mix(0.74, 0.1, fi);
    float ph = uSeed*1.7 + float(i)*2.13;
    float y = base + uA.y*0.09*(0.6 + 0.7*fi)*(
      sin(x*uA.z*(1.0 + 0.35*fi) + ph + t*(0.6 + 0.5*fi))
      + 0.5*sin(x*uA.z*2.1 - ph*1.3 - t*0.4)
      + 0.25*sin(x*uA.z*4.3 + ph*0.7 + t*0.9));
    float d = uv.y - y;
    col *= 1.0 - uA.w*0.4*exp(-max(d, 0.0)/0.035)*step(0.0, d);   // 奥の層に落ちる影
    vec3 lc = pal(0.25 + 0.75*fi)*(1.06 - 0.3*clamp(-d/0.35, 0.0, 1.0));
    col = mix(col, lc, smoothstep(aa, -aa, d));
  }
  return col;
}
`),
};

const bokeh: GLStyle = {
  id: 'bokeh',
  name: 'Bokeh',
  sub: '玉ボケ',
  group: 'wallpaper',
  palette: 'ember',
  darkOnly: true,
  params: [
    { label: '密度', min: 0.5, max: 3, step: 0.01, def: 1.2 },
    { label: '大きさ', min: 0.3, max: 1.6, step: 0.01, def: 1 },
    { label: '明るさ', min: 0.2, max: 2.5, step: 0.01, def: 1 },
    { label: 'ぼかし', min: 0, max: 1, step: 0.01, def: 0.25 },
  ],
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  float t = uTime*0.05;
  vec3 col = mix(uPal[0]*0.6, uPal[0], uv.y);
  col += uPal[1]*0.25*exp(-2.0*length(p - vec2(0.3, -0.2)));
  // 大きさの違う3層。各マスに光の玉を1つ置き、はみ出しに備えて周囲3x3マスを調べる
  for(int L=0;L<3;L++){
    float fl = float(L);
    vec2 q = p*uA.x*(1.6 + fl*1.3) + uSeedV + fl*17.3 + vec2(t*(0.4 + fl*0.3), t*0.2*(fl - 1.0));
    vec2 g = floor(q);
    for(int j=-1;j<=1;j++){
      for(int i=-1;i<=1;i++){
        vec2 c = g + vec2(float(i), float(j));
        vec2 h = hash22(c + fl*31.0);
        float h2 = hash21(c + fl*7.7 + 2.3);
        if(h2 < 0.35) continue;
        float r = uA.y*(0.22 + 0.33*hash21(c + 5.1));
        float d = length(q - (c + 0.5 + (h - 0.5)*0.8));
        float a = smoothstep(r, r*(1.0 - mix(0.03, 0.7, uA.w)), d);
        a *= 0.55 + 0.45*smoothstep(r*0.55, r, d);            // 縁が少し明るいレンズらしさ
        float tw = 0.6 + 0.4*sin(uTime*0.6 + h2*40.0);
        col += uPal[1 + int(h.x*3.999)]*a*uA.z*0.22*tw*(0.5 + h.y*0.8);
      }
    }
  }
  return col;
}
`),
};

const topo: GLStyle = {
  id: 'topo',
  name: 'Contour',
  sub: '等高線',
  group: 'wallpaper',
  palette: 'forest',
  params: [
    { label: 'スケール', min: 0.3, max: 3, step: 0.01, def: 1 },
    { label: '線の本数', min: 4, max: 60, step: 1, def: 22 },
    { label: '線の太さ', min: 0.4, max: 4, step: 0.01, def: 1.4 },
    { label: '塗り分け', min: 0, max: 1, step: 0.01, def: 0.25 },
  ],
  // ノイズを「標高」とみなし、標高が整数をまたぐ場所に線を引く。
  // fwidth(隣のピクセルとの差)で割ることで、傾斜に関係なく線幅を一定のpxにできる
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  vec2 q = p*uA.x + uSeedV;
  float h0 = fbm3(q + 0.6*vec2(fbm3(q*0.5 + 3.1), fbm3(q*0.5 + 9.4)));
  float v = (h0 + uTime*0.01)*uA.y;
  float fw = fwidth(v) + 1e-5;
  float d = abs(fract(v - 0.5) - 0.5)/fw;
  float major = step(mod(floor(v + 0.5), 5.0), 0.5);   // 5本に1本は太い「計曲線」
  float lw = uA.z*(1.0 + 0.9*major)*min(uRes.x, uRes.y)/900.0;
  float line = clamp(lw*0.5 + 0.5 - d, 0.0, 1.0);
  float hn = smoothstep(0.25, 0.75, h0);
  float band = smoothstep(0.25, 0.75, floor(v)/uA.y - uTime*0.01);
  vec3 col = mix(uPal[0], pal(0.25 + 0.75*band), uA.w);
  vec3 lc = mix(pal(0.3 + 0.7*hn), uPal[4], 0.3);
  return mix(col, lc, line*(0.65 + 0.35*major));
}
`),
};

const nebula: GLStyle = {
  id: 'nebula',
  name: 'Cosmos',
  sub: '星雲と星空',
  group: 'wallpaper',
  palette: 'neon',
  darkOnly: true,
  params: [
    { label: 'スケール', min: 0.3, max: 3, step: 0.01, def: 1 },
    { label: 'ガスの量', min: 0, max: 2, step: 0.01, def: 1 },
    { label: '星の量', min: 0, max: 2, step: 0.01, def: 1 },
    { label: '輝き', min: 0, max: 2, step: 0.01, def: 1 },
  ],
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  float t = uTime*0.015;
  vec2 q = p*uA.x + uSeedV;
  vec2 w = vec2(fbm(q*0.8 + vec2(t, 0.0)), fbm(q*0.8 + vec2(4.1, -t) + 2.7));
  float n1 = fbm(q + 2.2*w);
  float n2 = fbm(q*1.9 + 7.3 + 1.5*w.yx);
  float dens = smoothstep(0.38, 0.72, n1)*uA.y;
  float dust = smoothstep(0.45, 0.7, fbm(q*2.7 + 19.0));      // 暗黒星雲（黒い筋）
  vec3 col = uPal[0]*0.35;
  col += pal(0.25 + 0.75*smoothstep(0.3, 0.7, n2))*dens*(1.0 - 0.6*dust);
  col += uPal[4]*pow(dens, 3.0)*0.35*uA.w;
  float s = starField(p*38.0 + uSeedV, 0.10*uA.z)
          + 0.6*starField(p*75.0 + uSeedV + 11.0, 0.12*uA.z)
          + 0.35*starField(p*150.0 + uSeedV + 3.0, 0.15*uA.z);
  col += s*(1.0 - 0.7*clamp(dens*dust, 0.0, 1.0))*mix(vec3(1.0), uPal[4], 0.4);
  // 十字の光芒がある明るい星
  vec2 g = p*3.0 + uSeedV; vec2 gc = floor(g);
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      vec2 c = gc + vec2(float(i), float(j));
      float h = hash21(c + 1.9);
      if(h < 0.72) continue;
      vec2 dv = (g - (c + 0.5 + (hash22(c) - 0.5)*0.8))/3.0;
      float d = length(dv);
      float glow = 0.00035/(d*d + 0.0001) + exp(-d*25.0)*0.004/(abs(dv.x*dv.y)*60.0 + 0.002);
      col += glow*min(uA.z, 1.0)*(0.4 + 0.6*uA.w)*mix(vec3(1.0), uPal[3], hash21(c + 4.4))*0.5;
    }
  }
  return col;
}
`),
};

export const WALLPAPER_STYLES: GLStyle[] = [aurora, mesh, fluted, silk, waves, bokeh, topo, nebula];
