import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Button } from "@/components/Button";
import { Reveal } from "@/components/Reveal";
import { Container, CTA, PageHero } from "@/components/Sections";
import { IconTile, serviceIcons } from "@/components/Icons";
import { services } from "@/lib/data";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Business websites, e-commerce stores, landing pages, AI-powered websites and web applications, designed and built by NEXORA.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <PageHero
        pill="Services"
        title="Five ways we help your business grow online"
        text="Every project is designed for your brand and built around one goal: turning visitors into customers. Here is exactly what each service includes."
      >
        <nav aria-label="Services on this page" className="mt-10 flex flex-wrap gap-2">
          {services.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-full border border-line px-4 py-2 text-sm text-muted transition hover:border-violet/60 hover:text-white"
            >
              {s.name}
            </a>
          ))}
        </nav>
      </PageHero>

      <Container className="space-y-6 pb-10">
        {services.map((s) => {
          const Icon = serviceIcons[s.id];
          return (
            <Reveal as="section" key={s.id} className="scroll-mt-28" >
              <div id={s.id} className="card grid scroll-mt-28 gap-10 rounded-[32px] p-7 sm:p-12 lg:grid-cols-[1fr_1fr]">
                <div>
                  <div className="flex items-center gap-4">
                    <IconTile icon={Icon} />
                    <span className="text-sm font-semibold tabular-nums text-muted">{s.number}</span>
                  </div>
                  <h2 className="display mt-8 text-[clamp(36px,4.6vw,60px)]">{s.name}</h2>
                  <p className="mt-5 text-lg text-muted">{s.summary}</p>
                  <p className="mt-6 text-sm text-white/80">
                    <span className="text-muted">Ideal for: </span>
                    {s.idealFor}
                  </p>
                  <div className="mt-8">
                    <Button href={`/contact?service=${s.id}`}>Request a quote</Button>
                  </div>
                </div>
                <div className="rounded-3xl border border-line bg-ink/60 p-6 sm:p-8">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">What’s included</p>
                  <ul className="mt-5 space-y-3">
                    {s.includes.map((item) => (
                      <li key={item} className="flex items-start gap-3 rounded-2xl bg-white/[0.03] px-4 py-3.5">
                        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-violet/20 text-violet">
                          <Check className="size-3.5" aria-hidden="true" />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Reveal>
          );
        })}
      </Container>
      <CTA title="Not sure which service fits?" text="Tell us about your business and goals. We’ll recommend the right approach and send a custom quote." />
    </>
  );
}
