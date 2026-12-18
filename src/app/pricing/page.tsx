import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { Button } from "@/components/Button";
import { Reveal } from "@/components/Reveal";
import { Container, CTA, PageHero, SectionHeading } from "@/components/Sections";
import { comparison, packages } from "@/lib/data";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Starter, Pro and Premium website packages from NEXORA. Every project is quoted to fit your needs.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <>
      <PageHero
        pill="Pricing"
        title="Packages that grow with your business"
        text="Every business is different, so every project is quoted individually. Choose the package closest to what you need, and we’ll send a custom quote."
      />

      <section className="pb-24">
        <Container className="grid gap-6 lg:grid-cols-3">
          {packages.map((p, i) => (
            <Reveal
              key={p.name}
              delay={i * 100}
              className={`relative flex flex-col rounded-[32px] p-8 sm:p-10 ${
                p.highlight
                  ? "border border-violet/50 bg-gradient-to-b from-[#2a1f5c] to-ink-2 shadow-[0_30px_100px_-40px_rgb(139_92_246/0.7)]"
                  : "card"
              }`}
            >
              {p.highlight && (
                <span className="absolute right-6 top-6 rounded-full bg-violet px-3 py-1 text-xs font-semibold tracking-wide">
                  Most popular
                </span>
              )}
              <h2 className="text-3xl heading">{p.name}</h2>
              <p className="mt-3 text-muted">{p.text}</p>
              <p className="mt-8 text-2xl heading">Request a custom quote.</p>
              <ul className="mt-8 space-y-3.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-3">
                    <span className="grid size-6 place-items-center rounded-full bg-violet/20 text-violet">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-10">
                <Button href="/contact" variant={p.highlight ? "primary" : "secondary"} className="w-full">
                  Request a quote
                </Button>
              </div>
            </Reveal>
          ))}
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <SectionHeading eyebrow="Compare" title="Compare packages" />
          <Reveal className="card overflow-x-auto rounded-[28px]">
            <table className="w-full min-w-[640px] text-left">
              <caption className="sr-only">Comparison of Starter, Pro and Premium packages</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="p-6 text-sm font-medium text-muted">
                    Feature
                  </th>
                  {packages.map((p) => (
                    <th key={p.name} scope="col" className={`p-6 text-lg heading ${p.highlight ? "text-violet" : ""}`}>
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {comparison.map((row) => (
                  <tr key={row.feature}>
                    <th scope="row" className="p-6 font-normal text-white/85">
                      {row.feature}
                    </th>
                    {row.values.map((v, i) => (
                      <td key={i} className="p-6">
                        {v === true ? (
                          <>
                            <Check className="size-5 text-violet" aria-hidden="true" />
                            <span className="sr-only">Included</span>
                          </>
                        ) : v === false ? (
                          <>
                            <Minus className="size-5 text-white/25" aria-hidden="true" />
                            <span className="sr-only">Not included</span>
                          </>
                        ) : (
                          <span className="text-white/85">{v}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
          <p className="mt-6 text-sm text-muted">
            Prices depend on the number of pages, features and integrations. Tell us about your project to receive a
            custom quote.
          </p>
        </Container>
      </section>
      <CTA />
    </>
  );
}
