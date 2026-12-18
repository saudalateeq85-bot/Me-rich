import type { Metadata } from "next";
import Image from "next/image";
import { Download } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { Container, PageHero, SectionHeading } from "@/components/Sections";

export const metadata: Metadata = {
  title: "Brand",
  description: "NEXORA logo files, colors and social media assets.",
  alternates: { canonical: "/brand" },
};

const colors = [
  { name: "Main background", hex: "#080812" },
  { name: "Secondary background", hex: "#101020" },
  { name: "Primary accent", hex: "#8B5CF6" },
  { name: "Secondary accent", hex: "#6D5DFB" },
  { name: "White", hex: "#FFFFFF" },
  { name: "Muted text", hex: "#A1A1B5" },
  { name: "Borders", hex: "#24243A" },
];

const assets = [
  { name: "Main logo", note: "For dark backgrounds", file: "nexora-logo.svg", bg: "bg-ink", w: 220, h: 40 },
  { name: "Main logo, light", note: "For light backgrounds and documents", file: "nexora-logo-dark.svg", bg: "bg-white", w: 220, h: 40 },
  { name: "Logo, one color", note: "For print and single-color use", file: "nexora-logo-mono-dark.svg", bg: "bg-[#efeff4]", w: 220, h: 40 },
  { name: "Icon", note: "App icon and favicon", file: "nexora-icon.svg", bg: "bg-ink", w: 96, h: 96 },
  { name: "Icon, one color", note: "For light backgrounds", file: "nexora-icon-mono-dark.svg", bg: "bg-white", w: 96, h: 96 },
];

export default function BrandPage() {
  return (
    <>
      <PageHero
        pill="Brand"
        title="The NEXORA identity"
        text="Logo files, colors and social media assets. Minimal, geometric and built to work on dark and light backgrounds."
      />
      <section className="pb-20">
        <Container>
          <SectionHeading eyebrow="Logo" title="Logo files" text="The mark is a geometric N whose final stroke stops short of the top, leaving a dot: the next step." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((a) => (
              <Reveal key={a.file} className="card overflow-hidden rounded-[28px]">
                <div className={`grid h-48 place-items-center ${a.bg}`}>
                  <Image src={`/brand/${a.file}`} alt={`${a.name} preview`} width={a.w} height={a.h} unoptimized />
                </div>
                <div className="flex items-center justify-between gap-4 p-6">
                  <div>
                    <h3 className="font-medium">{a.name}</h3>
                    <p className="text-sm text-muted">{a.note}</p>
                  </div>
                  <a
                    href={`/brand/${a.file}`}
                    download
                    className="grid size-11 shrink-0 place-items-center rounded-full border border-line transition hover:border-violet/60"
                    aria-label={`Download ${a.name} (SVG)`}
                  >
                    <Download className="size-4" aria-hidden="true" />
                  </a>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading eyebrow="Color" title="Color palette" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
            {colors.map((c) => (
              <div key={c.hex} className="card overflow-hidden rounded-3xl">
                <div className="h-28 border-b border-line" style={{ background: c.hex }} />
                <div className="p-4">
                  <p className="text-sm font-medium">{c.name}</p>
                  <p className="mt-1 font-mono text-xs text-muted">{c.hex}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading eyebrow="Social" title="Social media assets" />
          <div className="grid gap-5 lg:grid-cols-[1fr_2.2fr]">
            {[
              { name: "Profile image", file: "social-profile.png", w: 1080, h: 1080, size: "1080 × 1080" },
              { name: "Cover image", file: "social-cover.png", w: 1500, h: 500, size: "1500 × 500" },
            ].map((a) => (
              <Reveal key={a.file} className="card overflow-hidden rounded-[28px] p-4">
                <Image src={`/brand/${a.file}`} alt={`NEXORA ${a.name.toLowerCase()}`} width={a.w} height={a.h} className="w-full rounded-2xl" sizes="(min-width: 1024px) 60vw, 100vw" />
                <div className="flex items-center justify-between px-2 pt-5 pb-1">
                  <div>
                    <h3 className="font-medium">{a.name}</h3>
                    <p className="text-sm text-muted">{a.size} PNG</p>
                  </div>
                  <a href={`/brand/${a.file}`} download className="grid size-11 place-items-center rounded-full border border-line transition hover:border-violet/60" aria-label={`Download ${a.name}`}>
                    <Download className="size-4" aria-hidden="true" />
                  </a>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
