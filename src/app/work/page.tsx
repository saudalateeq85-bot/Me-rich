import type { Metadata } from "next";
import { Reveal } from "@/components/Reveal";
import { Container, CTA, PageHero } from "@/components/Sections";
import { ProjectCard } from "@/components/ProjectCard";
import { projects } from "@/lib/data";

export const metadata: Metadata = {
  title: "Work",
  description:
    "Demonstration projects by NEXORA: restaurant, luxury fashion, real estate, automotive and technology startup website concepts.",
  alternates: { canonical: "/work" },
};

export default function WorkPage() {
  return (
    <>
      <PageHero
        pill="Portfolio"
        title="Work that shows what’s possible"
        text="Five demonstration projects across five industries. Each one is a concept designed by NEXORA to show how we approach a real business problem."
      >
        <p className="mt-8 inline-flex rounded-2xl border border-violet/30 bg-violet/10 px-5 py-3 text-sm text-white/90">
          These are demo projects, not real client work.
        </p>
      </PageHero>
      <Container className="pb-10">
        <div className="grid gap-6 md:grid-cols-2">
          {projects.map((p, i) => (
            <Reveal key={p.slug} delay={(i % 2) * 100} className={i === 0 ? "md:col-span-2" : ""}>
              <ProjectCard project={p} priority={i === 0} />
            </Reveal>
          ))}
        </div>
      </Container>
      <CTA title="Want something like this for your business?" />
    </>
  );
}
