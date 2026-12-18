import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { FloatingContact } from "@/components/FloatingContact";
import { site } from "@/lib/site";

const font = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: "%s — NEXORA" },
  description: site.description,
  applicationName: "NEXORA",
  keywords: [
    "website design",
    "web development",
    "e-commerce",
    "landing pages",
    "AI websites",
    "web applications",
    "digital agency",
  ],
  openGraph: {
    type: "website",
    siteName: "NEXORA",
    title: site.title,
    description: site.description,
    url: "/",
    images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: "NEXORA — We Build What’s Next." }],
  },
  twitter: {
    card: "summary_large_image",
    title: site.title,
    description: site.description,
    images: ["/brand/og-image.png"],
  },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: "#080812",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: "NEXORA",
    slogan: site.tagline,
    description: site.description,
    email: site.email,
    url: site.url,
    logo: `${site.url}/brand/nexora-icon.svg`,
  };
  return (
    <html lang="en" className={font.variable}>
      <body className="min-h-dvh font-sans">
        <Header />
        <main id="main" className="page-enter overflow-x-clip">
          {children}
        </main>
        <Footer />
        <FloatingContact />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
