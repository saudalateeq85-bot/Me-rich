import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/lib/data";
import { ProjectPreview } from "./ProjectPreview";

export function ProjectCard({ project, priority = false }: { project: Project; priority?: boolean }) {
  return (
    <article className="group card flex h-full flex-col rounded-[28px] p-4 transition-colors duration-500 hover:border-violet/50 sm:p-5">
      <div className="relative overflow-hidden rounded-2xl">
        <ProjectPreview
          project={project}
          className={`transition-transform duration-700 group-hover:scale-[1.02] ${priority ? "" : ""}`}
        />
        <span className="absolute bottom-3 left-3 rounded-full border border-white/15 bg-black/60 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-white backdrop-blur">
          DEMO PROJECT
        </span>
      </div>
      <div className="flex flex-1 flex-col px-2 pt-6 pb-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{project.category}</p>
        <h3 className="mt-2 text-2xl heading">{project.name}</h3>
        <p className="mt-3 text-muted">{project.description}</p>
        <ul className="mt-5 flex flex-wrap gap-2">
          {project.features.map((f) => (
            <li key={f} className="rounded-full border border-line px-3 py-1 text-xs text-white/80">
              {f}
            </li>
          ))}
        </ul>
        <Link
          href={`/work/${project.slug}`}
          className="mt-auto inline-flex items-center gap-1.5 self-start pt-7 font-medium text-white transition hover:text-violet"
        >
          View project <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
          <span className="sr-only">: {project.name}</span>
        </Link>
      </div>
    </article>
  );
}
