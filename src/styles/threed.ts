// 3D系スタイル。ポリゴンは使わず、すべてフラグメントシェーダーの中で
// 「視線(レイ)を飛ばして何に当たるか計算する」方式で立体を描いている。
import { frag, RAYMARCH } from './common';
import type { GLStyle } from './types';

const blob: GLStyle = {
  id: 'blob',
  name: 'Liquid',
  sub: 'メタボール',
  group: '3d',
  palette: 'iris',
  params: [
    { label: '大きさ', min: 0.5, max: 1.6, step: 0.01, def: 1 },
    { label: '広がり', min: 0.2, max: 1.5, step: 0.01, def: 0.85 },
    { label: 'とろみ', min: 0.05, max: 1, step: 0.01, def: 0.5 },
    { label: 'ツヤ', min: 0, max: 1.5, step: 0.01, def: 1 },
  ],
  // 複数の球を smin（なめらかな最小値）でつなぐと、水滴がくっつくような形になる
  frag: frag(`
float gT;
float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5*(b - a)/k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0 - h);
}
float map(vec3 q){
  float d = 1e5;
  for(int i=0;i<7;i++){
    float fi = float(i);
    vec3 c = vec3(
      sin(fi*1.31 + uSeed + gT*(0.5 + 0.07*fi)),
      cos(fi*2.17 + uSeed*1.3 + gT*(0.4 + 0.05*fi)),
      sin(fi*0.73 + uSeed*0.7 + gT*0.33)) * vec3(1.15, 0.8, 0.7) * uA.y;
    float r = (0.34 + 0.22*fract(sin(fi*12.9898 + uSeed)*43758.5453))*uA.x;
    d = smin(d, length(q - c) - r, uA.z);
  }
  return d;
}
${RAYMARCH}
vec3 render(vec2 uv, vec2 p){
  gT = uTime*0.5;
  vec3 ro = vec3(0.0, 0.0, 4.6);
  vec3 rd = normalize(vec3(p, -2.2));
  vec3 col = mix(uPal[0]*0.55, uPal[0], smoothstep(-1.0, 1.0, p.y));
  col += uPal[1]*0.22*exp(-1.6*length(p));
  float t = march(ro, rd, 9.0);
  if(t > 0.0){
    vec3 pos = ro + rd*t;
    vec3 n = calcNormal(pos);
    vec3 L = normalize(vec3(0.5, 0.8, 0.6));
    vec3 rf = reflect(rd, n);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);   // 輪郭に近いほど反射が強くなる(フレネル)
    float diff = 0.5 + 0.5*dot(n, L);
    float ao = calcAO(pos, n);
    vec3 base = pal(0.25 + 0.6*(0.5 + 0.5*dot(n, normalize(vec3(0.4, 0.8, 0.3)))));
    col = base*(0.2 + 0.9*diff)*ao;
    col = mix(col, envMap(rf), clamp((0.08 + 0.9*fres)*uA.w, 0.0, 1.0));
    col += uPal[4]*pow(max(dot(rf, L), 0.0), 60.0)*1.2*uA.w;
    col += uPal[3]*fres*0.25;
  }
  return col;
}
`),
};

const rings: GLStyle = {
  id: 'rings',
  name: 'Orbit',
  sub: '金属リング',
  group: '3d',
  palette: 'gold',
  params: [
    { label: 'リングの数', min: 1, max: 6, step: 1, def: 4 },
    { label: '太さ', min: 0.3, max: 2.5, step: 0.01, def: 1 },
    { label: 'コアの大きさ', min: 0, max: 1.5, step: 0.01, def: 1 },
    { label: '映り込み', min: 0.2, max: 1.6, step: 0.01, def: 1 },
  ],
  frag: frag(`
float gT;
float gMat;
float map(vec3 q){
  float d = length(q) - 0.36*uA.z;
  gMat = 0.0;
  int n = int(uA.x + 0.5);
  for(int i=0;i<6;i++){
    if(i >= n) break;
    float fi = float(i);
    vec3 r = q;
    r.xy = rot(uSeed*1.3 + fi*1.1 + gT*(0.35 + 0.11*fi))*r.xy;
    r.yz = rot(uSeed*0.7 + fi*2.3 + gT*(0.27 - 0.05*fi))*r.yz;
    // 断面が角丸の長方形になる「帯状」のリング
    vec2 c = vec2(length(r.xz) - (0.75 + fi*0.33), r.y);
    float dt = length(max(abs(c) - vec2(0.022, 0.085)*uA.y, 0.0)) - 0.012;
    if(dt < d){ d = dt; gMat = fi + 1.0; }
  }
  return d;
}
${RAYMARCH}
vec3 render(vec2 uv, vec2 p){
  gT = uTime*0.5;
  float n = floor(uA.x + 0.5);
  float rmax = max(0.75 + (n - 1.0)*0.33, 0.8);
  vec3 ro = vec3(0.0, 0.0, rmax*2.75);              // リングが増えたらカメラを引く
  vec3 rd = normalize(vec3(p, -2.2));
  vec3 col = mix(uPal[0]*0.5, uPal[0], smoothstep(-1.0, 1.0, p.y));
  col += uPal[1]*0.3*exp(-1.4*length(p));
  col += uPal[3]*0.3*uA.z*exp(-5.0*length(p)*rmax);  // コアのにじむ光
  float t = march(ro, rd, rmax*6.0);
  if(t > 0.0){
    vec3 pos = ro + rd*t;
    map(pos); float m = gMat;
    vec3 nr = calcNormal(pos);
    vec3 rf = reflect(rd, nr);
    float fres = pow(1.0 - max(dot(nr, -rd), 0.0), 4.0);
    float ao = calcAO(pos, nr);
    if(m < 0.5){
      col = mix(uPal[3], uPal[4], fres)*1.25;       // 自ら光るコア
    } else {
      vec3 tint = mix(vec3(1.0), pal(0.35 + 0.65*(m - 1.0)/max(n - 1.0, 1.0)), 0.6);
      col = envMap(rf)*tint*uA.w*(0.35 + 0.65*ao);   // 金属は「映り込み×色」でほぼ決まる
      col += uPal[3]*0.5*uA.z*ao/(1.0 + 3.0*dot(pos, pos));   // コアの光を受ける
      col += uPal[4]*fres*0.35;
    }
  }
  return col;
}
`),
};

const cubes: GLStyle = {
  id: 'cubes',
  name: 'Blocks',
  sub: 'アイソメトリック',
  group: '3d',
  palette: 'vapor',
  params: [
    { label: '高低差', min: 0, max: 2, step: 0.01, def: 1 },
    { label: '地形の細かさ', min: 0.2, max: 3, step: 0.01, def: 1 },
    { label: 'ズーム', min: 3, max: 16, step: 0.1, def: 7 },
    { label: 'すき間', min: 0, max: 0.2, step: 0.005, def: 0.04 },
  ],
  // 柱が並ぶ格子を、マス目を1つずつたどる方法(DDA)で正確に交差判定する。
  // 同じ関数を「当たった場所→太陽」にも飛ばすことで、柱が落とす影も計算している
  frag: frag(`
float colH(vec2 c){
  float n = gnoise(c*uA.y*0.35 + uSeedV + uTime*0.04);
  return 0.3 + uA.x*4.0*(smoothstep(0.25, 0.8, n)*0.8 + 0.2*hash21(c + uSeedV));
}
float traceGrid(vec3 ro, vec3 rd, float hmax, out vec3 nrm, out vec2 cid, out float ch){
  vec2 cell = floor(ro.xz);
  vec2 stp = sign(rd.xz);
  vec3 inv = 1.0/rd;
  vec2 tD = abs(inv.xz);
  vec2 tM = (cell + max(stp, 0.0) - ro.xz)*inv.xz;
  float gap = uA.w;
  for(int i=0;i<64;i++){
    float H = colH(cell);
    vec3 bmin = vec3(cell.x + gap, -30.0, cell.y + gap);
    vec3 bmax = vec3(cell.x + 1.0 - gap, H, cell.y + 1.0 - gap);
    vec3 tA = (bmin - ro)*inv, tB = (bmax - ro)*inv;
    vec3 t1 = min(tA, tB), t2 = max(tA, tB);
    float tn = max(max(t1.x, t1.y), t1.z), tf = min(min(t2.x, t2.y), t2.z);
    if(tn < tf && tf > 0.0){
      nrm = (tn == t1.y) ? vec3(0.0, -sign(rd.y), 0.0)
          : (tn == t1.x) ? vec3(-stp.x, 0.0, 0.0) : vec3(0.0, 0.0, -stp.y);
      cid = cell; ch = H;
      return max(tn, 0.0);
    }
    float ye = ro.y + rd.y*min(tM.x, tM.y);
    if(ye > hmax + 0.01 && rd.y > 0.0) break;
    if(ye < -1.0) break;
    if(tM.x < tM.y){ cell.x += stp.x; tM.x += tD.x; } else { cell.y += stp.y; tM.y += tD.y; }
  }
  return -1.0;
}
vec3 render(vec2 uv, vec2 p){
  float hmax = 0.3 + uA.x*4.0;
  vec3 rd = normalize(vec3(-1.0, -1.0, -1.0));         // アイソメトリック(等角)の視線
  vec3 right = normalize(cross(rd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, rd);
  vec3 ro = right*p.x*uA.z + up*p.y*uA.z - rd*80.0 + vec3(0.0, hmax*0.5, 0.0);
  vec3 start = ro + rd*((hmax + 0.001 - ro.y)/rd.y);   // 柱の最高点の高さまで一気に進める
  vec3 n; vec2 cid; float H;
  float t = traceGrid(start, rd, hmax, n, cid, H);
  if(t < 0.0) return uPal[0]*0.08;
  vec3 pos = start + rd*t;
  float hn = clamp((H - 0.3)/max(uA.x*4.0, 0.001), 0.0, 1.0);
  vec3 base = pal(0.25 + 0.75*hn);
  float glowing = step(0.93, hash21(cid + 3.3 + uSeedV));   // たまに光る柱
  vec3 L = normalize(vec3(-0.45, 0.8, 0.55));
  vec3 n2; vec2 c2; float h2;
  float sh = traceGrid(pos + n*0.003, L, hmax, n2, c2, h2) > 0.0 ? 0.45 : 1.0;
  float lit = n.y > 0.5 ? 1.0 : (abs(n.x) > 0.5 ? 0.7 : 0.48);   // 面ごとに明るさを変える
  vec3 col = base*lit*sh;
  if(n.y > 0.5){
    vec2 lp = fract(pos.xz);
    float e = min(min(lp.x - uA.w, 1.0 - uA.w - lp.x), min(lp.y - uA.w, 1.0 - uA.w - lp.y));
    col += base*0.25*smoothstep(0.05, 0.0, e);          // 天面の縁のハイライト
  } else {
    col *= 0.55 + 0.45*clamp(pos.y/max(H, 0.001), 0.0, 1.0);   // 側面は下ほど暗く
  }
  col = mix(col, uPal[4]*1.15*(n.y > 0.5 ? 1.0 : 0.75), glowing);
  return col;
}
`),
};

const dunes: GLStyle = {
  id: 'dunes',
  name: 'Dunes',
  sub: '3Dウェーブ',
  group: '3d',
  palette: 'sunset',
  params: [
    { label: '波の高さ', min: 0.1, max: 1.6, step: 0.01, def: 0.8 },
    { label: '波の細かさ', min: 0.2, max: 1.6, step: 0.01, def: 0.6 },
    { label: 'ゆがみ', min: 0, max: 2, step: 0.01, def: 1 },
    { label: 'ワイヤー', min: 0, max: 1, step: 0.01, def: 0 },
  ],
  frag: frag(`
float hgt(vec2 x){
  float t = uTime*0.25;
  vec2 w = x + 3.0*uA.z*(vec2(gnoise(x*0.18 + uSeedV), gnoise(x*0.18 + uSeedV + 7.3)) - 0.5);
  float h = 0.55*sin(dot(w, vec2(0.8, 0.6))*uA.y + t + uSeed)
          + 0.30*sin(dot(w, vec2(-0.5, 0.86))*uA.y*1.7 - t*1.3 + uSeed*2.0)
          + 0.15*sin(dot(w, vec2(0.2, -0.98))*uA.y*3.1 + t*0.7);
  return h*uA.x;
}
vec3 render(vec2 uv, vec2 p){
  vec2 P = p*(min(uRes.x, uRes.y)/uRes.y);
  vec3 ro = vec3(0.0, 2.4 + uA.x, 0.0);
  vec3 rd = normalize(vec3(P.x, P.y - 0.55, -1.6));
  vec3 sky = mix(uPal[1], uPal[0], smoothstep(-0.15, 0.9, P.y));
  // 地形(高さ関数)へのレイマーチ。「今の高さ - 地面の高さ」を進む距離の目安にする
  float t = 0.5; float hit = 0.0;
  for(int i=0;i<110;i++){
    vec3 q = ro + rd*t;
    float d = q.y - hgt(q.xz);
    if(d < 0.002*t){ hit = 1.0; break; }
    t += d*0.5;
    if(t > 45.0) break;
  }
  vec3 pos = ro + rd*t;
  float e = 0.02 + 0.002*t;
  vec3 n = normalize(vec3(hgt(pos.xz - vec2(e, 0.0)) - hgt(pos.xz + vec2(e, 0.0)), 2.0*e,
                          hgt(pos.xz - vec2(0.0, e)) - hgt(pos.xz + vec2(0.0, e))));
  float g = pos.x*3.0;
  float fw = fwidth(g) + 1e-5;
  float ln = clamp(1.3 - abs(fract(g - 0.5) - 0.5)/fw, 0.0, 1.0)*smoothstep(0.7, 0.15, fw);
  vec3 L = normalize(vec3(-0.5, 0.55, -0.65));          // 奥からの逆光で稜線を光らせる
  vec3 base = pal(0.25 + 0.7*(pos.y/max(uA.x, 0.001)*0.5 + 0.5));
  float fres = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
  vec3 surf = base*(0.22 + 0.95*max(dot(n, L), 0.0));
  surf += mix(uPal[3], uPal[4], 0.5)*fres*0.6;
  surf += uPal[4]*pow(max(dot(reflect(rd, n), L), 0.0), 40.0)*0.5;
  vec3 wire = uPal[0]*0.5 + (base + uPal[4])*0.75*ln;
  vec3 col = mix(surf, wire, uA.w);
  col = mix(col, sky, 1.0 - exp(-t*t*0.0014));           // 遠くは霞ませて空に溶かす
  return mix(sky, col, hit);
}
`),
};

const synth: GLStyle = {
  id: 'synth',
  name: 'Synthwave',
  sub: 'レトロな地平線',
  group: '3d',
  palette: 'vapor',
  darkOnly: true,
  params: [
    { label: '地平線', min: -0.6, max: 0.4, step: 0.01, def: -0.15 },
    { label: 'グリッド密度', min: 0.5, max: 4, step: 0.01, def: 1.6 },
    { label: '太陽の大きさ', min: 0.1, max: 0.8, step: 0.01, def: 0.42 },
    { label: 'グロー', min: 0, max: 2, step: 0.01, def: 1 },
  ],
  // 床は「画面の縦位置の逆数 = 奥行き」とみなすだけで遠近感のあるグリッドになる
  frag: frag(`
vec3 render(vec2 uv, vec2 p){
  vec2 P = p*(min(uRes.x, uRes.y)/uRes.y);
  float y = P.y - uA.x;
  float aa = 2.0/uRes.y;
  float z = 1.0/max(-y, 0.0005);
  vec2 g = vec2(P.x*z, z)*uA.y*0.5;
  g.y += uTime*0.6;
  vec2 fw = fwidth(g);
  vec2 gl = abs(fract(g - 0.5) - 0.5)/max(fw, vec2(1e-4));
  float line = clamp(1.2 - min(gl.x, gl.y), 0.0, 1.0);
  line = mix(line, 0.3, smoothstep(0.3, 1.0, max(fw.x, fw.y)));   // 遠すぎて潰れる所は平均の明るさに
  vec3 col;
  if(y > 0.0){
    col = mix(uPal[1]*0.8, uPal[0], smoothstep(0.0, 1.1, y));
    col += starField(P*40.0 + uSeedV, 0.1)*smoothstep(0.15, 0.7, y);
    float R = uA.z;
    vec2 sp = vec2(P.x, y - R*0.55);
    float d = length(sp);
    float sy = sp.y/R*0.5 + 0.5;                       // 太陽の中での高さ 0(下)〜1(上)
    float cut = step(fract(sy*9.0 - uTime*0.15), (0.55 - sy)*1.1)*step(sy, 0.55);   // 下半分の横スリット
    col += uPal[3]*uA.w*0.35*exp(-max(d - R, 0.0)*4.0);
    col = mix(col, mix(uPal[3], uPal[4], smoothstep(0.1, 0.9, sy)), smoothstep(R + aa, R - aa, d)*(1.0 - cut));
    float m = 0.3*(fbm(vec2(P.x*1.8 + uSeedV.x, 3.0)) - 0.3)*smoothstep(0.1, 0.9, abs(P.x));   // 左右の山
    col = mix(col, uPal[0]*0.55, smoothstep(m + aa, m - aa, y));
    col += uPal[2]*smoothstep(3.0*aa, 0.0, abs(y - m))*0.8*step(aa, m);
  } else {
    col = uPal[0]*0.4 + uPal[2]*line*(0.3 + 0.9*exp(-z*0.25));
    col += uPal[1]*uA.w*0.6*exp(y*9.0);
    col += uPal[3]*0.18*exp(-abs(P.x)*2.5)*exp(y*3.0);   // 太陽の照り返し
  }
  col += uPal[2]*uA.w*0.5*exp(-abs(y)*60.0);
  return col;
}
`),
};

export const THREED_STYLES: GLStyle[] = [blob, rings, cubes, dunes, synth];
