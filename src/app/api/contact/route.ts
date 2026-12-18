import { NextResponse } from "next/server";
import { validateContact, type ContactInput } from "@/lib/contact";
import { site } from "@/lib/site";

export const runtime = "nodejs";

// Simple in-memory rate limit: 5 submissions per IP per 10 minutes (per server instance).
const hits = new Map<string, number[]>();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 5;

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: real visitors never fill this hidden field.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const str = (k: string) => (typeof body[k] === "string" ? (body[k] as string) : "");
  const input: ContactInput = {
    name: str("name"),
    business: str("business"),
    email: str("email"),
    phone: str("phone"),
    service: str("service"),
    budget: str("budget"),
    message: str("message"),
  };

  const errors = validateContact(input);
  if (Object.keys(errors).length) {
    return NextResponse.json({ ok: false, error: "Please fix the highlighted fields.", errors }, { status: 422 });
  }

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { ok: false, error: "Too many submissions. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  const to = process.env.CONTACT_TO_EMAIL || site.email;

  if (!apiKey || !from) {
    console.error("[contact] Email delivery is not configured (RESEND_API_KEY / CONTACT_FROM_EMAIL missing).");
    return NextResponse.json(
      {
        ok: false,
        error: `Our form is not connected yet, so your message was not sent. Please email us directly at ${site.email}.`,
      },
      { status: 503 }
    );
  }

  const rows: [string, string][] = [
    ["Full name", input.name],
    ["Business", input.business],
    ["Email", input.email],
    ["Phone", input.phone || "Not provided"],
    ["Service", input.service],
    ["Budget", input.budget],
  ];

  const html = `
    <h2 style="font-family:sans-serif">New project inquiry</h2>
    <table style="font-family:sans-serif;border-collapse:collapse">
      ${rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:6px 16px 6px 0;color:#666">${k}</td><td style="padding:6px 0"><strong>${esc(v)}</strong></td></tr>`
        )
        .join("")}
    </table>
    <h3 style="font-family:sans-serif">Project description</h3>
    <p style="font-family:sans-serif;white-space:pre-wrap">${esc(input.message)}</p>`;

  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nProject description:\n${input.message}`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: input.email.trim(),
        subject: `New inquiry: ${input.service} — ${input.business}`.slice(0, 200),
        html,
        text,
      }),
    });
    if (!res.ok) {
      console.error("[contact] Resend error", res.status, await res.text());
      throw new Error("send failed");
    }
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: `We couldn’t send your message right now. Please try again, or email us at ${site.email}.`,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
