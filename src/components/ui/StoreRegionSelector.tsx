import type { StoreRegion } from '../../data/elefitProducts';

interface StoreRegionSelectorProps {
  region: StoreRegion;
  onChange: (region: StoreRegion) => void;
  variant?: 'on-light' | 'on-dark';
  compact?: boolean;
}

export function StoreRegionSelector({
  region,
  onChange,
  variant = 'on-light',
  compact = false,
}: StoreRegionSelectorProps) {
  const options: Array<{ value: StoreRegion; label: string; shortLabel: string; flag: string }> = [
    { value: 'india', label: 'India', shortLabel: 'IN', flag: '🇮🇳' },
    { value: 'international', label: 'International', shortLabel: 'Global', flag: '🌍' },
  ];

  if (variant === 'on-dark') {
    return (
      <div
        className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] p-0.5"
        role="group"
        aria-label="Select EleFit store region"
      >
        {options.map((opt) => {
          const active = region === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full transition ${
                compact ? 'px-2.5 py-1 text-[11px] font-bold' : 'px-3.5 py-1.5 text-xs font-bold'
              } ${
                active
                  ? 'bg-[#9AE62E] text-[#111619] shadow-2xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span aria-hidden="true">{opt.flag}</span>
              <span>{compact ? opt.shortLabel : opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-2xs"
      role="group"
      aria-label="Select EleFit store region"
    >
      {options.map((opt) => {
        const active = region === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              active
                ? 'bg-[#111619] text-[#9AE62E] shadow-xs'
                : 'text-slate-600 hover:text-[#111619]'
            }`}
          >
            <span aria-hidden="true">{opt.flag}</span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
