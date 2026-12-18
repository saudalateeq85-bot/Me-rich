export type ServiceId = "websites" | "ecommerce" | "landing" | "ai" | "apps";

export const services: {
  id: ServiceId;
  number: string;
  name: string;
  short: string;
  summary: string;
  includes: string[];
  idealFor: string;
}[] = [
  {
    id: "websites",
    number: "01",
    name: "Business Websites",
    short: "A company website that earns trust in the first few seconds.",
    summary:
      "A professional website built around your business: who you serve, what you offer and why a visitor should contact you. Every page is designed to be clear on a phone and confident on a large screen.",
    includes: [
      "Professional company website, designed for your brand",
      "Responsive layouts for phones, tablets and desktops",
      "Modern, easy-to-navigate user experience",
      "Contact forms that deliver inquiries to your inbox",
      "SEO-friendly foundations: clean markup, metadata and sitemap",
    ],
    idealFor: "Service businesses, consultancies, clinics and established companies.",
  },
  {
    id: "ecommerce",
    number: "02",
    name: "E-commerce",
    short: "Online stores designed to make buying feel effortless.",
    summary:
      "A shopping experience that shows your products at their best and keeps the path to checkout short. We set up the store so you can manage products yourself after launch.",
    includes: [
      "Online store design and build",
      "Product pages with galleries, variants and details",
      "Shopping cart",
      "Checkout integration with your chosen payment provider, once configured",
      "Product management you can run yourself",
      "Responsive shopping experience across devices",
    ],
    idealFor: "Clothing brands, retailers and businesses moving their sales online.",
  },
  {
    id: "landing",
    number: "03",
    name: "Landing Pages",
    short: "Focused pages built to turn a campaign’s traffic into leads.",
    summary:
      "One page, one goal. We write the structure around a single action, so visitors from your ads or social posts know exactly what to do next.",
    includes: [
      "Conversion-focused design",
      "Strong, specific calls to action",
      "Lead generation forms",
      "Product launch pages",
      "Campaign pages for ads and promotions",
    ],
    idealFor: "Product launches, ad campaigns, events and offers.",
  },
  {
    id: "ai",
    number: "04",
    name: "AI-Powered Websites",
    short: "Websites that answer questions and guide customers around the clock.",
    summary:
      "We add practical AI to your website: an assistant that answers common questions, helps visitors find the right product or service, and hands serious inquiries to you.",
    includes: [
      "AI-powered customer support on your website",
      "AI assistants trained on your business information",
      "Intelligent experiences such as guided product finders",
      "Integrations with external AI APIs, with keys kept securely on the server",
    ],
    idealFor: "Businesses that answer the same questions every day.",
  },
  {
    id: "apps",
    number: "05",
    name: "Web Applications",
    short: "Custom tools and dashboards that fit the way you work.",
    summary:
      "When a website is not enough, we build web applications: internal dashboards, booking tools, client portals and interactive products.",
    includes: [
      "Custom dashboards",
      "Interactive applications",
      "User accounts and sign-in where required",
      "Database integrations where configured",
    ],
    idealFor: "Startups and teams that have outgrown spreadsheets.",
  },
];

export const process = [
  {
    number: "01",
    name: "Discovery",
    text: "We learn your business, your customers and what the website has to achieve.",
  },
  {
    number: "02",
    name: "Strategy",
    text: "We plan the pages, the content and the one action each visitor should take.",
  },
  {
    number: "03",
    name: "Design",
    text: "We design the look and every screen, and refine it with you before any code is written.",
  },
  {
    number: "04",
    name: "Development",
    text: "We build it fast, responsive and accessible, and test it on real devices.",
  },
  {
    number: "05",
    name: "Launch",
    text: "We put it live, connect your domain and forms, and make sure everything works.",
  },
];

export const reasons = [
  {
    title: "Custom design, never a template",
    text: "Your site is designed for your brand and your customers, so it does not look like everyone else’s.",
  },
  {
    title: "Built to bring you inquiries",
    text: "Every page is planned around a clear next step: a call, a message, a quote request or a sale.",
  },
  {
    title: "Fast on every device",
    text: "Most of your visitors arrive on a phone. We design for that first and keep pages light and quick.",
  },
  {
    title: "Modern technology, explained simply",
    text: "We use current tools, including AI where it helps, and explain every decision in plain language.",
  },
];

export type Project = {
  slug: string;
  name: string;
  category: string;
  industry: string;
  description: string;
  features: string[];
  pages: string[];
  approach: string;
  theme: { bg: string; surface: string; accent: string; text: string; muted: string };
};

export const projects: Project[] = [
  {
    slug: "sumac-kitchen",
    name: "Sumac Kitchen",
    category: "Restaurant Website",
    industry: "Restaurants",
    description:
      "A warm, appetite-first website for a modern restaurant, built so guests can see the menu and book a table in under a minute.",
    features: ["Digital menu with categories", "Table reservation flow", "Location and opening hours", "Photo gallery"],
    pages: ["Home", "Menu", "Reservations", "Gallery", "Contact"],
    approach:
      "Restaurant visitors want three things: the menu, the location and a way to book. This concept puts all three within one tap of the home screen.",
    theme: { bg: "#1c120d", surface: "#2a1a12", accent: "#e8833a", text: "#fbeee3", muted: "#c9a58c" },
  },
  {
    slug: "maison-lune",
    name: "Maison Lune",
    category: "Luxury Clothing Store",
    industry: "Fashion",
    description:
      "An editorial online store for a luxury fashion label, with quiet typography and large imagery that lets the collection speak.",
    features: ["Collection lookbooks", "Product pages with size guides", "Shopping cart and checkout flow", "Wishlist"],
    pages: ["Home", "Collections", "Product", "Cart", "About the House"],
    approach:
      "Luxury shoppers browse before they buy. The concept reads like a magazine first and a store second, while keeping the cart one tap away.",
    theme: { bg: "#f3efe8", surface: "#e7e0d4", accent: "#1a1a1a", text: "#141414", muted: "#6d665c" },
  },
  {
    slug: "haven-estates",
    name: "Haven Estates",
    category: "Real Estate Website",
    industry: "Real Estate",
    description:
      "A property search experience for a real estate agency, with filters that match how buyers actually search.",
    features: ["Property search and filters", "Listing pages with galleries", "Viewing request form", "Area guides"],
    pages: ["Home", "Properties", "Listing", "Areas", "Contact an Agent"],
    approach:
      "Buyers compare many listings quickly. The concept keeps price, size and location visible on every card so comparisons take seconds.",
    theme: { bg: "#0d1a1a", surface: "#132626", accent: "#5fd3b0", text: "#e9f7f3", muted: "#8fb5ab" },
  },
  {
    slug: "velora-motors",
    name: "Velora Motors",
    category: "Automotive Business",
    industry: "Car Dealerships",
    description:
      "A bold showroom website for a car dealership, with an inventory browser and test-drive booking.",
    features: ["Vehicle inventory with filters", "Detailed model pages", "Test drive booking", "Finance inquiry form"],
    pages: ["Home", "Inventory", "Vehicle", "Book a Test Drive", "Contact"],
    approach:
      "Car buyers want to see the exact vehicle on the lot. The concept leads with real inventory and makes the test drive the main action.",
    theme: { bg: "#0b0b0f", surface: "#17171e", accent: "#e23b3b", text: "#f4f4f6", muted: "#9a9aa6" },
  },
  {
    slug: "quanta-labs",
    name: "Quanta Labs",
    category: "Technology Startup",
    industry: "Startups",
    description:
      "A crisp launch site for a technology startup, explaining a complex product in simple steps and collecting early sign-ups.",
    features: ["Product explainer sections", "Waitlist sign-up", "Pricing preview", "Product screenshots"],
    pages: ["Home", "Product", "Pricing", "Changelog", "Sign Up"],
    approach:
      "Startup visitors decide fast. The concept explains the product in three steps before asking for anything, then offers one clear sign-up.",
    theme: { bg: "#0a0e1f", surface: "#121a36", accent: "#7c9cff", text: "#eef2ff", muted: "#98a3cc" },
  },
];

export const industries = [
  "Small businesses",
  "Startups",
  "Restaurants",
  "Clothing brands",
  "Real estate",
  "Car dealerships",
  "E-commerce",
  "Established companies",
];

export const packages = [
  {
    name: "Starter",
    text: "A clean, professional presence for businesses getting online.",
    features: ["Basic business website", "Responsive design", "Essential pages", "Contact form"],
    highlight: false,
  },
  {
    name: "Pro",
    text: "A stronger website for businesses ready to grow their inquiries.",
    features: ["Advanced business website", "Custom design", "Additional functionality", "SEO foundations"],
    highlight: true,
  },
  {
    name: "Premium",
    text: "A fully tailored build for brands with bigger ambitions.",
    features: ["Fully customized website", "Advanced functionality", "Integrations", "Priority support"],
    highlight: false,
  },
];

export const comparison: { feature: string; values: [boolean | string, boolean | string, boolean | string] }[] = [
  { feature: "Responsive design", values: [true, true, true] },
  { feature: "Contact form", values: [true, true, true] },
  { feature: "Design", values: ["Professional", "Custom", "Fully custom"] },
  { feature: "Pages", values: ["Essential", "Extended", "As needed"] },
  { feature: "SEO foundations", values: ["Basic", true, true] },
  { feature: "Additional functionality", values: [false, true, true] },
  { feature: "Advanced functionality", values: [false, false, true] },
  { feature: "Third-party integrations", values: [false, false, true] },
  { feature: "Priority support", values: [false, false, true] },
];
