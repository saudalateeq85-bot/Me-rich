import type { Metadata } from "next";
import { Suspense } from "react";
import { Mail, MessageCircle } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { Container, PageHero } from "@/components/Sections";
import { site, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Tell NEXORA about your project and request a custom quote for your website, online store or web app.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const wa = whatsappLink();
  return (
    <>
      <PageHero
        pill="Contact"
        title="Let’s build what’s next"
        text="Tell us about your business and what you want to build. We’ll reply with questions, ideas and a custom quote."
      />
      <section className="pb-28">
        <Container className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <Suspense>
            <ContactForm />
          </Suspense>
          <aside className="space-y-5">
            <a
              href={`mailto:${site.email}`}
              className="group card flex items-start gap-5 rounded-[28px] p-7 transition hover:border-violet/50"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-violet/15 text-violet">
                <Mail className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm text-muted">Email us</span>
                <span className="mt-1 block break-all text-lg font-medium group-hover:text-violet">{site.email}</span>
              </span>
            </a>
            {wa && (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className="group card flex items-start gap-5 rounded-[28px] p-7 transition hover:border-violet/50"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#25d366]/15 text-[#25d366]">
                  <MessageCircle className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm text-muted">Prefer to chat?</span>
                  <span className="mt-1 block text-lg font-medium group-hover:text-violet">Message us on WhatsApp</span>
                </span>
              </a>
            )}
            <div className="card rounded-[28px] p-7">
              <p className="text-sm font-semibold">What happens next</p>
              <ol className="mt-4 space-y-3 text-muted">
                <li>1. We read your project details.</li>
                <li>2. We reply by email with questions or a call time.</li>
                <li>3. You receive a custom quote and plan.</li>
              </ol>
            </div>
          </aside>
        </Container>
      </section>
    </>
  );
}
