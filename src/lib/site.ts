export const site = {
  name: "NEXORA",
  tagline: "We Build What’s Next.",
  title: "NEXORA — Professional Website Design & Digital Solutions",
  description:
    "NEXORA designs and builds premium websites, online stores, landing pages, AI-powered experiences and web applications for ambitious businesses.",
  email: "saud.sites.sa@gmail.com",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, ""),
};

export const nav = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/work", label: "Work" },
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

export function whatsappLink(message = "Hi NEXORA, I’d like to talk about a project.") {
  if (!site.whatsapp) return null;
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
}
