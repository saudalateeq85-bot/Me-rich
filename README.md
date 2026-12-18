# NEXORA — We Build What’s Next.

The website and brand identity for **NEXORA**, a digital agency that designs and builds websites, online stores, landing pages, AI-powered websites and web applications.

Built with **Next.js 15**, **TypeScript**, **Tailwind CSS 4** and **Lucide** icons.

## Pages

| Page | Path |
| --- | --- |
| Home | `/` |
| Services | `/services` |
| Work (portfolio) | `/work` and `/work/[project]` |
| About | `/about` |
| Pricing | `/pricing` |
| Contact | `/contact` |
| Brand assets | `/brand` |
| Privacy Policy | `/privacy` |
| Terms of Service | `/terms` |
| Custom 404 | any unknown URL |

The five portfolio projects (Sumac Kitchen, Maison Lune, Haven Estates, Velora Motors, Quanta Labs) are **demonstration concepts**. They are labeled as demo projects everywhere they appear.

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values (see below)
npm run dev                  # http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

## Configuration

All settings live in environment variables. `.env.example` lists them with placeholder values only. Never commit `.env.local`.

| Variable | Where it’s used | Required |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, sitemap, Open Graph | Yes, in production |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp buttons (digits only, international format, e.g. `9665XXXXXXXX`). Leave empty to hide them. | No |
| `RESEND_API_KEY` | Sends contact form emails (server only) | Yes, for the form |
| `CONTACT_FROM_EMAIL` | Sender address on your verified Resend domain | Yes, for the form |
| `CONTACT_TO_EMAIL` | Inbox for inquiries. Defaults to `saud.sites.sa@gmail.com` | No |

### Connecting the contact form

The form posts to `/api/contact`, a server route that validates the input, blocks spam (hidden honeypot field and a per-IP rate limit) and sends the inquiry by email through [Resend](https://resend.com). The API key stays on the server and is never sent to the browser.

1. Create a free Resend account.
2. Add and verify a domain you own (Resend shows the DNS records to add).
3. Create an API key.
4. Set `RESEND_API_KEY`, and set `CONTACT_FROM_EMAIL` to an address on that domain, e.g. `NEXORA <hello@yourdomain.com>`.
5. Restart the server and send a test inquiry.

Until these are set, the form **does not pretend to send**: it shows a clear message asking the visitor to email `saud.sites.sa@gmail.com` directly.

Replies go straight to the visitor: each email sets `Reply-To` to the address they entered.

## Deploy

The easiest option is [Vercel](https://vercel.com):

1. Push this repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository. The defaults for Next.js work as-is.
3. Under **Settings → Environment Variables**, add the variables from the table above.
4. Deploy, then add your custom domain under **Settings → Domains**.
5. Set `NEXT_PUBLIC_SITE_URL` to the final domain and redeploy, so the sitemap and social previews use it.

Any host that runs Node.js works too (`npm run build && npm start`, port 3000 by default).

## Brand assets

Everything is in `public/brand/` and shown on the `/brand` page:

| File | Use |
| --- | --- |
| `nexora-logo.svg` | Main logo for dark backgrounds |
| `nexora-logo-dark.svg` | Main logo for light backgrounds and documents |
| `nexora-logo-mono-dark.svg` | One-color logo for print |
| `nexora-logo@4x.png` | Main logo as a high-resolution PNG |
| `nexora-icon.svg` | Icon-only logo |
| `nexora-icon-mono-dark.svg` | One-color icon |
| `social-profile.png` / `.svg` | Social media profile image (1080 × 1080) |
| `social-cover.png` / `.svg` | Social media cover (1500 × 500) |
| `og-image.png` / `.svg` | Link preview image (1200 × 630) |

The favicon is `src/app/icon.svg` and the Apple touch icon is `src/app/apple-icon.png`.
Logo text is converted to outlines, so the SVGs look the same on any computer without the font installed.

**Colors:** background `#080812`, secondary background `#101020`, primary accent `#8B5CF6`, secondary accent `#6D5DFB`, white `#FFFFFF`, muted text `#A1A1B5`, borders `#24243A`.
**Typeface:** Inter Tight (Google Fonts).

## Project structure

```
src/
  app/                 Pages (App Router), API route, sitemap, robots, icons
    api/contact/       Contact form endpoint (server only)
  components/          Header, footer, form, hero visual, project previews, shared sections
  lib/
    site.ts            Name, email, URLs, navigation
    data.ts            Services, process, portfolio projects, pricing packages
    contact.ts         Form options and validation (shared by browser and server)
public/brand/          Logo and social media files
```

To change text such as services, projects or pricing features, edit `src/lib/data.ts`.

## What’s included

- Fully responsive layouts, tested at phone (390px), tablet (820px) and desktop (1280px) widths
- Mobile menu, skip link, visible keyboard focus, labeled form fields and `aria` states
- Animations that respect the visitor’s “reduce motion” setting
- Unique title and description on every page, Open Graph and Twitter cards, `sitemap.xml`, `robots.txt` and structured data
- Security headers, no secrets in frontend code, server-side validation and spam protection on the form

## Before going live

- Connect the contact form (see above) and send yourself a test inquiry.
- Add your WhatsApp number if you want the WhatsApp buttons.
- The budget options in the contact form are in SAR; edit `budgetOptions` in `src/lib/contact.ts` to change them.
- The Privacy Policy and Terms of Service are general starting points. Have them reviewed for your country and business before launch.
