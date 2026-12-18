import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Container, CTA } from "@/components/Sections";
import { Pill } from "@/components/Pill";
import { ProjectPreview } from "@/components/ProjectPreview";
import { Reveal } from "@/components/Reveal";
import { projects } from "@/lib/data";

type Params = { slug: string };

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const p = projects.find((x) => x.slug === slug);
  if (!p) return {};
  return {
    title: `${p.name} — ${p.category} (Demo)`,
    description: `${p.description} A NEXORA demonstration concept.`,
    alternates: { canonical: `/work/${p.slug}` },
  };
}

export default async function ProjectPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const index = projects.findIndex((x) => x.slug === slug);
  if (index === -1) notFound();
  const p = projects[index];
  const next = projects[(index + 1) % projects.length];

  return (
    <>
      <section className="pt-32 sm:pt-40">
        <Container>
          <Link href="/work" className="inline-flex items-center gap-2 text-sm text-muted transition hover:text-white">
            <ArrowLeft className="size-4" aria-hidden="true" /> All projects
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Pill>Demo project</Pill>
            <span className="text-sm text-muted">{p.category}</span>
          </div>
          <h1 className="display mt-6 text-[clamp(48px,8vw,110px)]">{p.name}</h1>
          <p className="mt-6 max-w-2xl text-lg text-muted sm:text-xl">{p.description}</p>
          <Reveal className="mt-14">
            <ProjectPreview project={p} className="rounded-[28px]" />
          </Reveal>
          <p className="mt-4 text-sm text-muted">
            Demonstration concept designed by NEXORA. {p.name} is not a real business or client.
          </p>
        </Container>
      </section>

      <section className="py-20">
        <Container className="grid gap-6 lg:grid-cols-3">
          <Reveal className="card rounded-[28px] p-8 lg:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">The approach</p>
            <p className="mt-4 text-xl heading">{p.approach}</p>
          </Reveal>
          <Reveal delay={80} className="card rounded-[28px] p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Key features</p>
            <ul className="mt-5 space-y-3">
              {p.features.map((f) => (
                <li key={f} className="flex items-center gap-3">
                  <span className="grid size-6 place-items-center rounded-full bg-violet/20 text-violet">
                    <Check className="size-3.5" aria-hidden="true" />
                  </span>
                  {f}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={160} className="card rounded-[28px] p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Pages in the concept</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {p.pages.map((pg) => (
                <li key={pg} className="rounded-full border border-line px-4 py-2 text-sm">
                  {pg}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-muted">Industry: {p.industry}</p>
          </Reveal>
        </Container>
      </section>

      <Container>
        <Link
          href={`/work/${next.slug}`}
          className="group card flex items-center justify-between rounded-[28px] p-8 transition hover:border-violet/50 sm:p-10"
        >
          <span>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Next demo project</span>
            <span className="mt-2 block text-3xl heading sm:text-4xl">{next.name}</span>
          </span>
          <ArrowRight className="size-7 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </Container>
      <CTA title="Let’s build the real one." text="Tell us about your business and we’ll design a site that fits it exactly." />
    </>
  );
}
