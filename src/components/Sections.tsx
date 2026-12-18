import type { ReactNode } from "react";
import { Button } from "./Button";
import { Pill } from "./Pill";
import { Reveal } from "./Reveal";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-7xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

export function PageHero({
  pill,
  title,
  text,
  children,
}: {
  pill: string;
  title: ReactNode;
  text: string;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden pt-36 pb-16 sm:pt-44 sm:pb-24">
      <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="glow pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2" aria-hidden="true" />
      <Container className="relative">
        <Pill>{pill}</Pill>
        <h1 className="display mt-8 max-w-4xl text-[clamp(44px,8vw,104px)]">{title}</h1>
        <p className="mt-7 max-w-2xl text-lg text-muted sm:text-xl">{text}</p>
        {children}
      </Container>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  text,
  aside,
}: {
  eyebrow?: string;
  title: ReactNode;
  text?: string;
  aside?: ReactNode;
}) {
  return (
    <Reveal className="mb-12 flex flex-col gap-6 md:mb-16 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        {eyebrow && <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-violet">{eyebrow}</p>}
        <h2 className="display text-[clamp(36px,5.6vw,72px)]">{title}</h2>
        {text && <p className="mt-5 max-w-2xl text-lg text-muted">{text}</p>}
      </div>
      {aside && <div className="max-w-xs text-muted md:text-right">{aside}</div>}
    </Reveal>
  );
}

export function CTA({
  title = "Your Next Big Idea Starts Here.",
  text = "Tell us what you want to build. We’ll reply with clear next steps and a custom quote.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <Reveal className="relative overflow-hidden rounded-[32px] border border-violet/30 bg-gradient-to-br from-[#1b1340] via-ink-2 to-ink-2 px-6 py-16 text-center sm:px-12 sm:py-24">
          <div className="glow pointer-events-none absolute -bottom-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2" aria-hidden="true" />
          <div className="relative">
            <h2 className="display mx-auto max-w-4xl text-[clamp(38px,6.4vw,84px)]">{title}</h2>
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted">{text}</p>
            <div className="mt-10 flex justify-center">
              <Button href="/contact">Let’s Talk</Button>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
