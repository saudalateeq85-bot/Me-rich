import type { Metadata } from "next";
import { Compass, Eye, Gauge, Heart, Lightbulb, ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { Container, CTA, PageHero, SectionHeading } from "@/components/Sections";

export const metadata: Metadata = {
  title: "About",
  description:
    "NEXORA is a digital agency that helps businesses build a strong online presence with custom websites, online stores and AI-powered experiences.",
  alternates: { canonical: "/about" },
};

const values = [
  { icon: Lightbulb, title: "Clarity", text: "We explain things simply, write plainly and design pages that are easy to understand." },
  { icon: Heart, title: "Craft", text: "We care about the details: spacing, speed, and how a page feels on a small phone." },
  { icon: ShieldCheck, title: "Honesty", text: "We say what a feature does and what it costs, and we only promise what we deliver." },
  { icon: Gauge, title: "Momentum", text: "We keep projects moving with clear steps, regular updates and quick decisions." },
];

const philosophy = [
  { title: "Start with the customer", text: "Before we design anything, we ask who will visit the site and what they need to decide." },
  { title: "One goal per page", text: "Every page leads to a single next step, so visitors never wonder what to do." },
  { title: "Design and build together", text: "Design and code are planned side by side, so what you approve is what goes live." },
  { title: "Launch, then improve", text: "A website is never really finished. We launch well, then help you improve it." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        pill="About NEXORA"
        title={<>Technology Meets <span className="text-gradient">Creativity.</span></>}
        text="NEXORA is a digital agency focused on helping businesses build their online presence. We design and develop websites, online stores and digital products that look premium, work fast and bring in real inquiries."
      />

      <section className="pb-24">
        <Container className="grid gap-6 md:grid-cols-2">
          <Reveal className="relative overflow-hidden rounded-[32px] border border-violet/30 bg-gradient-to-br from-[#2a1f5c] to-[#14112f] p-8 sm:p-12">
            <Compass className="size-8 text-violet" aria-hidden="true" />
            <h2 className="display mt-8 text-[clamp(34px,4vw,52px)]">Our mission</h2>
            <p className="mt-5 text-lg text-white/75">
              To give every ambitious business, small or large, a website that represents it at its best and helps it
              grow.
            </p>
          </Reveal>
          <Reveal delay={100} className="card relative overflow-hidden rounded-[32px] p-8 sm:p-12">
            <Eye className="size-8 text-violet" aria-hidden="true" />
            <h2 className="display mt-8 text-[clamp(34px,4vw,52px)]">Our vision</h2>
            <p className="mt-5 text-lg text-muted">
              A world where a great online presence is not reserved for big companies, and where technology like AI
              makes every business easier to reach.
            </p>
          </Reveal>
        </Container>
      </section>

      <section className="py-24">
        <Container>
          <SectionHeading eyebrow="Values" title="What we stand for" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={i * 80} className="card rounded-[28px] p-7">
                <v.icon className="size-7 text-violet" aria-hidden="true" />
                <h3 className="mt-6 text-2xl heading">{v.title}</h3>
                <p className="mt-3 text-muted">{v.text}</p>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-24">
        <Container>
          <SectionHeading eyebrow="How we work" title="Our working philosophy" />
          <ol className="divide-y divide-line border-y border-line">
            {philosophy.map((p, i) => (
              <Reveal as="li" key={p.title} className="grid gap-4 py-8 md:grid-cols-[120px_1fr_1.2fr] md:items-baseline">
                <span className="text-sm font-semibold tabular-nums text-violet">0{i + 1}</span>
                <h3 className="text-3xl heading">{p.title}</h3>
                <p className="text-lg text-muted">{p.text}</p>
              </Reveal>
            ))}
          </ol>
        </Container>
      </section>
      <CTA />
    </>
  );
}
