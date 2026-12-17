interface EleFitLogoProps {
  variant?: 'on-dark' | 'on-light';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

const sizes = {
  sm: { box: 'h-7 w-9 rounded-lg px-1', img: 'h-6 w-auto', text: 'text-base' },
  md: { box: 'h-9 w-12 rounded-xl px-1.5', img: 'h-7 w-auto', text: 'text-xl' },
  lg: { box: 'h-11 w-14 rounded-xl px-1.5', img: 'h-9 w-auto', text: 'text-2xl' },
};

export function EleFitLogo({
  variant = 'on-dark',
  size = 'md',
  showWordmark = true,
}: EleFitLogoProps) {
  const s = sizes[size];

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white ${s.box} ${
          variant === 'on-dark'
            ? 'shadow-sm ring-1 ring-white/20'
            : 'ring-1 ring-slate-200/80'
        }`}
      >
        <img
          src="/images/elefit-logo.png"
          alt="EleFit"
          className={`${s.img} object-contain`}
        />
      </span>
      {showWordmark && (
        <span
          className={`font-display ${s.text} font-extrabold italic tracking-tight ${
            variant === 'on-dark' ? 'text-white' : 'text-[#111619]'
          }`}
        >
          Ele<span className={variant === 'on-dark' ? 'text-[#9AE62E]' : 'text-[#65A30D]'}>Fit</span>
        </span>
      )}
    </span>
  );
}
