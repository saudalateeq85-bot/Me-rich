import Link from "next/link";
import { Logo } from "./Logo";
import { nav, site, whatsappLink } from "@/lib/site";
import { services } from "@/lib/data";

export function Footer() {
  const wa = whatsappLink();
  return (
    <footer className="border-t border-line bg-ink-2">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-5 max-w-xs text-muted">
              Websites, online stores and digital products for ambitious businesses.
            </p>
            <p className="mt-6 text-lg heading text-white">{site.tagline}</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Pages</h2>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="transition hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Services</h2>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              {services.map((s) => (
                <li key={s.id}>
                  <Link href={`/services#${s.id}`} className="transition hover:text-white">
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Contact</h2>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li>
                <a href={`mailto:${site.email}`} className="break-all transition hover:text-white">
                  {site.email}
                </a>
              </li>
              {wa && (
                <li>
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
                    WhatsApp
                  </a>
                </li>
              )}
              <li>
                <Link href="/contact" className="transition hover:text-white">
                  Request a quote
                </Link>
              </li>
              <li>
                <Link href="/brand" className="transition hover:text-white">
                  Brand assets
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-t border-line pt-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} NEXORA. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/privacy" className="transition hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
