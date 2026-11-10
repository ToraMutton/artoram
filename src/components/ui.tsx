// 小さなUI部品（アイコン・スライダー・グループ・セグメント）
import type { CSSProperties, ReactNode } from 'react';

const ICONS = {
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /></>,
  dice: <><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="9" cy="9" r="1.1" fill="currentColor" /><circle cx="15" cy="15" r="1.1" fill="currentColor" /><circle cx="15" cy="9" r="1.1" fill="currentColor" /><circle cx="9" cy="15" r="1.1" fill="currentColor" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" /><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  sliders: <><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2" /><circle cx="9" cy="16" r="2" /></>,
  palette: <><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.9 2-1.8 0-1.6-1.2-1.7-1.2-3 0-1 .8-1.7 1.9-1.7H17a3.5 3.5 0 0 0 3.5-3.5c0-3.9-3.8-7-8.5-7z" /><circle cx="8" cy="11" r="1" fill="currentColor" /><circle cx="11.5" cy="7.5" r="1" fill="currentColor" /><circle cx="16" cy="9" r="1" fill="currentColor" /></>,
  download: <><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19h14" /></>,
  film: <><rect x="3.5" y="6" width="12" height="12" rx="3" /><path d="m15.5 10.5 5-3v9l-5-3" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  shuffle: <><path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.6 0 2.7-1 3.6-2.4M20 7h-3c-1.6 0-2.7 1-3.6 2.4" /><path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5 20 17l-2.5 2.5" /></>,
} as const;

export type IconName = keyof typeof ICONS;

export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {ICONS[name]}
  </svg>
);

// 見出し付きのグループ（iOSの設定画面のひとかたまり）
export const Group = ({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="mb-4">
    {(title || action) && (
      <div className="mb-1.5 flex items-end justify-between px-3">
        <h3 className="text-[12px] font-medium tracking-wide text-white/45">{title}</h3>
        {action}
      </div>
    )}
    <div className="group-card">{children}</div>
  </section>
);

const decimals = (step: number) => (String(step).split('.')[1] ?? '').length;

export const Slider = ({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void;
}) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <label className="block px-4 pb-1.5 pt-2.5">
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="text-white/85">{label}</span>
        <span className="font-mono text-[12px] tabular-nums text-white/45">{value.toFixed(decimals(step))}</span>
      </div>
      <input
        type="range"
        className="rng"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--p': `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </label>
  );
};

// セグメントコントロール（選択中だけ明るいガラスのピルが乗る）
export const Segmented = <T extends string>({ options, value, onChange }: {
  options: { id: T; label: string }[]; value: T; onChange: (v: T) => void;
}) => (
  <div className="flex rounded-full bg-black/25 p-1" role="tablist">
    {options.map((o) => (
      <button
        key={o.id}
        role="tab"
        aria-selected={o.id === value}
        onClick={() => onChange(o.id)}
        className={`press flex-1 rounded-full px-3 py-1.5 text-[13px] font-medium ${o.id === value ? 'bg-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_8px_rgba(0,0,0,0.25)]' : 'text-white/55 hover:text-white/80'}`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

// 丸い色見本。中に透明なカラーピッカーを重ねて、タップでOSの色選択を開く
export const Swatch = ({ color, label, onChange }: { color: string; label: string; onChange: (c: string) => void }) => (
  <label className="flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1.5">
    <span
      className="press relative block h-10 w-10 rounded-full shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.35),0_4px_12px_rgba(0,0,0,0.35)]"
      style={{ backgroundColor: color }}
    >
      <input
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#000000'}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        aria-label={label}
      />
    </span>
    <span className="text-[11px] text-white/50">{label}</span>
  </label>
);
