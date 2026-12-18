import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  external?: boolean;
  className?: string;
};

const styles = {
  primary:
    "bg-gradient-to-br from-violet to-indigo text-white shadow-[0_10px_40px_-10px_rgb(139_92_246/0.7)] hover:shadow-[0_14px_50px_-8px_rgb(139_92_246/0.85)] hover:brightness-110",
  secondary: "border border-line bg-white/[0.03] text-white hover:border-violet/60 hover:bg-white/[0.06]",
  ghost: "text-white hover:text-violet",
};

export function Button({ href, children, variant = "primary", external, className = "" }: Props) {
  const cls = `group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-medium transition-all duration-300 ${styles[variant]} ${className}`;
  const Icon = external ? ArrowUpRight : ArrowRight;
  const content = (
    <>
      {children}
      <Icon className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
    </>
  );
  if (external) {
    return (
      <a href={href} className={cls} target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {content}
    </Link>
  );
}
