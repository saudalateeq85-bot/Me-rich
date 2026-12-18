type MarkProps = { size?: number; className?: string; mono?: boolean };

/** NEXORA mark: a geometric "N" whose last stroke stops short, leaving a dot: the next step. */
export function LogoMark({ size = 32, className, mono = false }: MarkProps) {
  const id = mono ? "nx-mono" : "nx-grad";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={id} x1="4" y1="2" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor={mono ? "#080812" : "#A78BFA"} />
          <stop offset="0.55" stopColor={mono ? "#080812" : "#8B5CF6"} />
          <stop offset="1" stopColor={mono ? "#080812" : "#6D5DFB"} />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${id})`} />
      <path d="M12.5 28.5V12.5L27.5 27.5V18" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="27.5" cy="11.8" r="2.3" fill="#fff" />
    </svg>
  );
}

export function Logo({ className = "", size = 30 }: { className?: string; size?: number }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="text-[17px] font-semibold tracking-[0.2em] text-white">NEXORA</span>
    </span>
  );
}
