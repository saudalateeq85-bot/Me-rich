import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/Button";
import { Pill } from "@/components/Pill";
import { Reveal } from "@/components/Reveal";
import { Container, CTA, SectionHeading } from "@/components/Sections";
import { HeroVisual } from "@/components/HeroVisual";
import { IconTile, industryIcons, serviceIcons } from "@/components/Icons";
import { ProjectCard } from "@/components/ProjectCard";
import { industries, process, projects, reasons, services } from "@/lib/data";

const panelTints = [
  "from-[#2a1f5c] to-[#16123a] border-violet/30",
  "from-[#241f66] to-[#13123b] border-indigo/30",
  "from-[#1f2a4a] to-[#101a30] border-[#5b7bd6]/25",
  "from-[#33204f] to-[#1a1230] border-[#b07cf0]/25",
  "from-[#3b2a8a] to-[#1d1450] border-violet/40",
];

export default function HomePage() {
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 lg:pb-28">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
        <Container className="relative grid items-center gap-16 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <Pill>Websites · E-commerce · AI</Pill>
            <h1 className="display mt-8 text-[clamp(44px,6.2vw,84px)]">
              We Build Digital Experiences That <span className="text-gradient">Move Businesses Forward.</span>
            </h1>
            <p className="mt-8 max-w-xl text-lg text-muted sm:text-xl">
              From powerful websites to intelligent digital solutions, we help ambitious businesses turn ideas into
              exceptional online experiences.
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Button href="/contact">Start a Project</Button>
              <Button href="/work" variant="secondary">
                Explore Our Work
              </Button>
            </div>
          </div>
          <Reveal delay={150}>
            <HeroVisual />
          </Reveal>
        </Container>
      </section>

      {/* INDUSTRIES MARQUEE */}
      <section className="overflow-hidden border-y border-line bg-ink-2/50 py-16" aria-labelledby="industries-title">
        <Container className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="industries-title" className="display text-[clamp(34px,5vw,60px)]">
            Built for businesses like yours
          </h2>
          <p className="max-w-xs text-muted sm:text-right">
            Eight kinds of businesses we design for, from first website to full platform.
          </p>
        </Container>
        <div className="space-y-4 [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
          {[industries, [...industries].reverse()].map((row, r) => (
            <div key={r} className={`flex w-max gap-4 ${r ? "animate-marquee-reverse" : "animate-marquee"} hover:[animation-play-state:paused]`}>
              {[...row, ...row].map((name, i) => {
                const Icon = industryIcons[name];
                return (
                  <div
                    key={`${name}-${i}`}
                    aria-hidden={i >= row.length ? true : undefined}
                    className="flex items-center gap-4 rounded-2xl border border-line bg-ink-2 py-3 pl-3 pr-7"
                  >
                    <span className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-violet/30 to-indigo/10 text-violet">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="whitespace-nowrap text-lg font-medium">{name}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {/* SERVICES PREVIEW */}
      <section className="py-24 sm:py-32">
        <Container>
          <SectionHeading
            eyebrow="Services"
            title="Everything your business needs online"
            aside={
              <Link href="/services" className="inline-flex items-center gap-2 text-white hover:text-violet">
                All services <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />
          <Reveal className="card overflow-hidden rounded-[32px] p-3 sm:p-4">
            <div className="flex items-center justify-between px-4 pt-4 pb-6 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">What we build</p>
                <p className="mt-2 text-2xl heading">Five ways we help</p>
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">NEXORA</p>
            </div>
            <ul className="divide-y divide-line border-t border-line">
              {services.map((s) => {
                const Icon = serviceIcons[s.id];
                return (
                  <li key={s.id}>
                    <Link
                      href={`/services#${s.id}`}
                      className="group flex items-center gap-5 rounded-2xl px-4 py-5 transition-colors duration-300 hover:bg-violet/[0.08] sm:px-6"
                    >
                      <IconTile icon={Icon} className="transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-3">
                          <span className="text-xs tabular-nums text-muted">{s.number}</span>
                          <span className="text-xl heading">{s.name}</span>
                        </span>
                        <span className="mt-1 block text-muted">{s.short}</span>
                      </span>
                      <span className="hidden items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-muted transition group-hover:border-violet/60 group-hover:text-white sm:inline-flex">
                        Explore <ArrowRight className="size-4" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </Container>
      </section>

      {/* WHY NEXORA */}
      <section className="py-24 sm:py-32">
        <Container className="grid gap-16 lg:grid-cols-[1fr_1.1fr]">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <Reveal>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-violet">Why NEXORA</p>
              <h2 className="display text-[clamp(38px,5.6vw,76px)]">A website that works as hard as you do</h2>
              <p className="mt-6 max-w-lg text-lg text-muted">
                A good-looking website is the start. We build sites that explain your business clearly, load fast on
                every phone, and turn visitors into conversations.
              </p>
            </Reveal>
          </div>
          <div className="space-y-5">
            {reasons.map((r, i) => (
              <Reveal key={r.title} delay={i * 80} className="card rounded-[28px] p-7 sm:p-9">
                <div className="flex items-start gap-5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-violet/15 text-violet">
                    <Check className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-2xl heading">{r.title}</h3>
                    <p className="mt-3 text-muted">{r.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* PROCESS */}
      <section className="py-24 sm:py-32" aria-labelledby="process-title">
        <Container>
          <SectionHeading
            eyebrow="Process"
            title={<span id="process-title">From idea to launch, without the guesswork</span>}
            text="Five clear steps. You always know what’s happening and what comes next."
          />
          <ol className="space-y-6">
            {process.map((p, i) => (
              <li
                key={p.number}
                className="sticky"
                style={{ top: `calc(96px + ${i * 18}px)` }}
              >
                <div
                  className={`overflow-hidden rounded-[32px] border bg-gradient-to-br p-8 shadow-[0_-20px_60px_-30px_rgb(0_0_0/0.9)] sm:p-12 ${panelTints[i]}`}
                >
                  <div className="grid gap-8 md:grid-cols-[1fr_1.2fr] md:items-center">
                    <div className="flex items-start gap-5">
                      <span className="pt-3 text-sm font-semibold tabular-nums text-white/70">{p.number}</span>
                      <div>
                        <h3 className="display text-[clamp(36px,5vw,64px)]">{p.name}</h3>
                        <p className="mt-4 max-w-md text-lg text-white/70">{p.text}</p>
                      </div>
                    </div>
                    <ProcessCard index={i} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* FEATURED WORK */}
      <section className="py-24 sm:py-32">
        <Container>
          <SectionHeading
            eyebrow="Featured work"
            title="Concepts that show what we can build"
            text="Demonstration projects designed by NEXORA to show our range across industries. They are concepts, not client work."
            aside={
              <Link href="/work" className="inline-flex items-center gap-2 text-white hover:text-violet">
                See all projects <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projects.slice(0, 3).map((p, i) => (
              <Reveal key={p.slug} delay={i * 100}>
                <ProjectCard project={p} />
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <CTA />
    </>
  );
}

const processDetails = [
  { label: "Questions we ask", items: ["Who are your customers?", "What should a visitor do?", "What makes you different?"] },
  { label: "What you get", items: ["Sitemap of every page", "Content plan", "One clear goal per page"] },
  { label: "Design review", items: ["Homepage design", "Mobile layouts", "Your feedback, applied"] },
  { label: "Build checklist", items: ["Responsive on every device", "Fast loading", "Forms and links tested"] },
  { label: "Launch day", items: ["Domain connected", "Forms delivering", "Site live"] },
];

function ProcessCard({ index }: { index: number }) {
  const d = processDetails[index];
  return (
    <div className="rounded-3xl border border-white/10 bg-ink/70 p-6 backdrop-blur">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">{d.label}</p>
      <ul className="mt-4 space-y-3">
        {d.items.map((item) => (
          <li key={item} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3">
            <span className="grid size-6 place-items-center rounded-full bg-violet/20 text-violet">
              <Check className="size-3.5" aria-hidden="true" />
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
