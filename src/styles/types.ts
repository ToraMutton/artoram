// シェーダースタイル1つぶんの定義
export type ParamDef = { label: string; min: number; max: number; step: number; def: number };

export type GLStyle = {
  id: string;
  name: string;
  sub: string; // 日本語の補足名
  group: 'wallpaper' | '3d';
  frag: string; // 完成済みのフラグメントシェーダー
  params: ParamDef[]; // 最大4本。シェーダー内では uA.x〜uA.w に入る
  palette: string; // このスタイルの「顔」になるパレットid
  darkOnly?: boolean; // 光を足し算する表現なので暗い背景でないと破綻するスタイル
};
