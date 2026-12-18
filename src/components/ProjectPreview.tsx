import type { Project } from "@/lib/data";

/** Hand-built mini website mockups for each demo concept (pure HTML/CSS, no images). */
export function ProjectPreview({ project, className = "" }: { project: Project; className?: string }) {
  const t = project.theme;
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-white/10 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] ${className}`}
      style={{ background: t.bg, color: t.text }}
      role="img"
      aria-label={`Preview of the ${project.name} demo concept`}
    >
      <div className="flex items-center gap-1.5 border-b px-3 py-2" style={{ borderColor: `${t.muted}33` }}>
        <span className="size-2 rounded-full bg-[#ff5f57]" />
        <span className="size-2 rounded-full bg-[#febc2e]" />
        <span className="size-2 rounded-full bg-[#28c840]" />
        <span
          className="ml-3 truncate rounded-md px-2 py-0.5 text-[9px]"
          style={{ background: `${t.muted}22`, color: t.muted }}
        >
          {project.slug.replace("-", "")}.demo
        </span>
      </div>
      <div className="aspect-[16/10] p-[5%]">
        <MiniNav project={project} />
        {project.slug === "sumac-kitchen" && <Restaurant t={t} />}
        {project.slug === "maison-lune" && <Fashion t={t} />}
        {project.slug === "haven-estates" && <Estate t={t} />}
        {project.slug === "velora-motors" && <Motors t={t} />}
        {project.slug === "quanta-labs" && <Startup t={t} />}
      </div>
    </div>
  );
}

type T = Project["theme"];

function MiniNav({ project }: { project: Project }) {
  const t = project.theme;
  return (
    <div className="mb-[5%] flex items-center justify-between text-[clamp(7px,1.1vw,10px)]">
      <span className="font-semibold tracking-wide">{project.name}</span>
      <span className="flex gap-3" style={{ color: t.muted }}>
        {project.pages.slice(1, 4).map((p) => (
          <span key={p} className="hidden sm:inline">
            {p}
          </span>
        ))}
        <span className="rounded-full px-2 py-0.5 font-medium" style={{ background: t.accent, color: t.bg }}>
          {project.pages[project.pages.length - 1]}
        </span>
      </span>
    </div>
  );
}

const h = "text-[clamp(14px,2.6vw,26px)] font-medium leading-[1] tracking-[-0.03em]";
const s = "text-[clamp(6px,0.9vw,9px)]";

function Restaurant({ t }: { t: T }) {
  return (
    <div className="grid h-[78%] grid-cols-[1.1fr_1fr] gap-[5%]">
      <div className="flex flex-col justify-center">
        <p className={s} style={{ color: t.accent }}>
          OPEN TONIGHT · 6 PM
        </p>
        <p className={`${h} mt-2`}>Fire, spice and a long table.</p>
        <div className="mt-3 flex gap-2">
          <span className={`${s} rounded-full px-2.5 py-1`} style={{ background: t.accent, color: t.bg }}>
            Book a table
          </span>
          <span className={`${s} rounded-full border px-2.5 py-1`} style={{ borderColor: `${t.muted}55` }}>
            View menu
          </span>
        </div>
      </div>
      <div className="relative">
        <div className="absolute inset-[6%] rounded-full" style={{ background: t.surface }} />
        <div className="absolute inset-[18%] rounded-full" style={{ background: `${t.accent}cc` }} />
        <div className="absolute inset-[32%] rounded-full" style={{ background: t.bg }} />
        <div className="absolute left-[40%] top-[30%] size-[14%] rounded-full" style={{ background: "#6b8f3a" }} />
        <div className="absolute left-[52%] top-[48%] size-[10%] rounded-full" style={{ background: "#c0392b" }} />
      </div>
    </div>
  );
}

function Fashion({ t }: { t: T }) {
  return (
    <div className="grid h-[78%] grid-cols-[1fr_1.3fr] gap-[5%]">
      <div className="flex flex-col justify-end">
        <p className={s} style={{ color: t.muted }}>
          AUTUMN COLLECTION
        </p>
        <p className={`${h} mt-1 font-serif italic`}>Quiet luxury.</p>
        <p className={`${s} mt-2 underline`}>Shop the collection</p>
      </div>
      <div className="grid grid-cols-3 gap-[4%]">
        {["#cbbfae", "#2b2b2b", "#a89276"].map((c, i) => (
          <div key={c} className="flex flex-col gap-1">
            <div className="flex-1 rounded-sm" style={{ background: c, marginTop: i === 1 ? "0" : "18%" }} />
            <div className={`${s}`} style={{ color: t.muted }}>
              Look 0{i + 1}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Estate({ t }: { t: T }) {
  return (
    <div className="flex h-[78%] flex-col">
      <p className={h}>Find your next home.</p>
      <div className="mt-[3%] flex gap-1.5 rounded-lg p-1.5" style={{ background: t.surface }}>
        {["Location", "Type", "Budget"].map((f) => (
          <span key={f} className={`${s} flex-1 rounded px-2 py-1`} style={{ background: t.bg, color: t.muted }}>
            {f}
          </span>
        ))}
        <span className={`${s} rounded px-2 py-1 font-medium`} style={{ background: t.accent, color: t.bg }}>
          Search
        </span>
      </div>
      <div className="mt-[4%] grid flex-1 grid-cols-3 gap-[3%]">
        {["Villa", "Apartment", "Townhouse"].map((p, i) => (
          <div key={p} className="flex flex-col overflow-hidden rounded-md" style={{ background: t.surface }}>
            <div
              className="flex-1"
              style={{
                background: `linear-gradient(160deg, ${t.accent}${["99", "55", "77"][i]}, ${t.surface})`,
              }}
            />
            <div className={`${s} px-1.5 py-1`}>
              {p} · {3 + i} bed
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Motors({ t }: { t: T }) {
  return (
    <div className="flex h-[78%] flex-col">
      <div className="flex items-start justify-between">
        <p className={`${h} uppercase`}>
          Drive
          <br />
          <span style={{ color: t.accent }}>the new.</span>
        </p>
        <span className={`${s} rounded-full px-2.5 py-1`} style={{ background: t.accent }}>
          Book a test drive
        </span>
      </div>
      <svg viewBox="0 0 300 90" className="mt-auto w-full" aria-hidden="true">
        <ellipse cx="150" cy="84" rx="130" ry="5" fill="#000" opacity="0.6" />
        <path
          d="M20 70 C22 56 40 52 70 50 L105 32 C120 25 175 24 200 30 L240 48 C266 51 282 58 282 70 Z"
          fill={t.surface}
          stroke={t.muted}
          strokeOpacity="0.4"
        />
        <path d="M112 35 L195 34 L228 48 L100 49 Z" fill={t.bg} opacity="0.9" />
        <path d="M24 66 L282 64" stroke={t.accent} strokeWidth="2" />
        <circle cx="80" cy="72" r="13" fill="#000" stroke={t.muted} strokeWidth="3" />
        <circle cx="230" cy="72" r="13" fill="#000" stroke={t.muted} strokeWidth="3" />
      </svg>
      <div className="mt-1 flex gap-1.5">
        {["Sedan", "SUV", "Coupe", "Electric"].map((c, i) => (
          <span
            key={c}
            className={`${s} rounded-full border px-2 py-0.5`}
            style={{ borderColor: i === 1 ? t.accent : `${t.muted}44`, color: i === 1 ? t.text : t.muted }}
          >
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

function Startup({ t }: { t: T }) {
  return (
    <div className="flex h-[78%] flex-col items-center text-center">
      <span className={`${s} rounded-full border px-2 py-0.5`} style={{ borderColor: `${t.accent}66`, color: t.accent }}>
        Now in private beta
      </span>
      <p className={`${h} mt-2`}>Your data, explained.</p>
      <div className="mt-[4%] grid w-[86%] flex-1 grid-cols-[1fr_2fr] gap-[3%] rounded-lg p-[2.5%]" style={{ background: t.surface }}>
        <div className="flex flex-col gap-1.5">
          {[70, 50, 85, 40].map((w, i) => (
            <span key={i} className="h-1.5 rounded-full" style={{ width: `${w}%`, background: `${t.muted}44` }} />
          ))}
        </div>
        <div className="flex items-end gap-[5%]">
          {[40, 65, 50, 80, 60, 95].map((v, i) => (
            <span
              key={i}
              className="flex-1 rounded-t-sm"
              style={{ height: `${v}%`, background: i === 5 ? t.accent : `${t.accent}55` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
