import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: 'emerald' | 'charcoal' | 'amber' | 'rose' | 'slate';
  badge?: string;
}

const accentStyles: Record<NonNullable<StatCardProps['accent']>, { iconBg: string; iconText: string; badgeBg: string }> = {
  emerald: {
    iconBg: 'bg-emerald-50 ring-1 ring-emerald-600/15',
    iconText: 'text-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-700',
  },
  charcoal: {
    iconBg: 'bg-[#111417]',
    iconText: 'text-[#34D399]',
    badgeBg: 'bg-slate-100 text-slate-700',
  },
  amber: {
    iconBg: 'bg-amber-50 ring-1 ring-amber-600/15',
    iconText: 'text-amber-600',
    badgeBg: 'bg-amber-50 text-amber-700',
  },
  rose: {
    iconBg: 'bg-rose-50 ring-1 ring-rose-600/15',
    iconText: 'text-rose-600',
    badgeBg: 'bg-rose-50 text-rose-700',
  },
  slate: {
    iconBg: 'bg-slate-100 ring-1 ring-slate-200',
    iconText: 'text-slate-700',
    badgeBg: 'bg-slate-100 text-slate-600',
  },
};

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'emerald',
  badge,
}: StatCardProps) {
  const style = accentStyles[accent];
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:border-slate-300/90 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {value}
          </p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}>
          <Icon className={`h-5 w-5 ${style.iconText}`} />
        </div>
      </div>
      {(sublabel || badge) && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {sublabel && <span className="text-xs text-slate-500">{sublabel}</span>}
          {badge && (
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${style.badgeBg}`}>
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
