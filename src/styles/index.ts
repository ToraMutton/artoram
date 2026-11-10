import { WALLPAPER_STYLES } from './wallpaper';
import { THREED_STYLES } from './threed';
import type { GLStyle } from './types';

export type { GLStyle, ParamDef } from './types';

export const GL_STYLES: GLStyle[] = [...WALLPAPER_STYLES, ...THREED_STYLES];

export const GL_BY_ID: Record<string, GLStyle | undefined> = Object.fromEntries(
  GL_STYLES.map((s) => [s.id, s]),
);

export const defaultVals = (style: GLStyle) => style.params.map((p) => p.def);
