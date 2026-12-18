import type { ReactNode } from "react";

export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 rounded-full border border-line bg-white/[0.03] px-4 py-2 text-sm text-white/85 ${className}`}
    >
      <span className="size-2 rounded-full bg-violet animate-pulse-dot" aria-hidden="true" />
      {children}
    </span>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">{children}</p>;
}
