import type { ReactNode } from "react";
import { Container } from "./Sections";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <section className="pt-36 pb-24 sm:pt-44">
      <Container className="max-w-3xl">
        <h1 className="display text-[clamp(44px,7vw,80px)]">{title}</h1>
        <p className="mt-4 text-muted">Last updated: {updated}</p>
        <div className="mt-12 space-y-10 text-lg leading-relaxed text-white/80 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:text-white [&_h2]:heading [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_a]:text-violet [&_a]:underline [&_a]:underline-offset-4">
          {children}
        </div>
      </Container>
    </section>
  );
}
