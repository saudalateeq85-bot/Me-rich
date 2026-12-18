"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert, CircleCheck, LoaderCircle, Send } from "lucide-react";
import { budgetOptions, serviceOptions, validateContact, type ContactInput, type FieldErrors } from "@/lib/contact";
import { site } from "@/lib/site";

const empty: ContactInput = {
  name: "",
  business: "",
  email: "",
  phone: "",
  service: "",
  budget: "",
  message: "",
};

const serviceFromQuery: Record<string, string> = {
  websites: "Business Website",
  ecommerce: "E-commerce Store",
  landing: "Landing Page",
  ai: "AI-Powered Website",
  apps: "Web Application",
};

export function ContactForm() {
  const params = useSearchParams();
  const [values, setValues] = useState<ContactInput>(() => ({
    ...empty,
    service: serviceFromQuery[params.get("service") || ""] || "",
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const set = (k: keyof ContactInput) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validateContact(values);
    setErrors(found);
    if (Object.keys(found).length) {
      setStatus("error");
      setMessage("Please fix the highlighted fields.");
      const first = Object.keys(found)[0];
      document.getElementById(`f-${first}`)?.focus();
      return;
    }
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, website: honeypot }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; errors?: FieldErrors };
      if (res.ok && data.ok) {
        setStatus("sent");
        setValues(empty);
        return;
      }
      if (data.errors) setErrors(data.errors);
      setStatus("error");
      setMessage(data.error || `Something went wrong. Please email us at ${site.email}.`);
    } catch {
      setStatus("error");
      setMessage(`We couldn’t reach the server. Check your connection, or email us at ${site.email}.`);
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="card flex flex-col items-start gap-4 rounded-[28px] p-8 sm:p-10">
        <span className="grid size-12 place-items-center rounded-full bg-violet/15 text-violet">
          <CircleCheck className="size-6" aria-hidden="true" />
        </span>
        <h2 className="text-3xl heading">Thank you. Your inquiry was sent.</h2>
        <p className="text-muted">
          We received your project details and will reply to the email you gave us. If it’s urgent, write to{" "}
          <a className="text-white underline underline-offset-4" href={`mailto:${site.email}`}>
            {site.email}
          </a>
          .
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-2 rounded-full border border-line px-5 py-2.5 text-sm transition hover:border-violet/60"
        >
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card relative rounded-[28px] p-6 sm:p-10" aria-describedby="form-status">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Full name" error={errors.name} required>
          <input id="f-name" autoComplete="name" value={values.name} onChange={set("name")} {...a(errors.name, "name")} />
        </Field>
        <Field id="business" label="Business name" error={errors.business} required>
          <input
            id="f-business"
            autoComplete="organization"
            value={values.business}
            onChange={set("business")}
            {...a(errors.business, "business")}
          />
        </Field>
        <Field id="email" label="Email address" error={errors.email} required>
          <input
            id="f-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            onChange={set("email")}
            {...a(errors.email, "email")}
          />
        </Field>
        <Field id="phone" label="Phone number" hint="Optional" error={errors.phone}>
          <input
            id="f-phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={values.phone}
            onChange={set("phone")}
            {...a(errors.phone, "phone")}
          />
        </Field>
        <Field id="service" label="Service required" error={errors.service} required>
          <select id="f-service" value={values.service} onChange={set("service")} {...a(errors.service, "service")}>
            <option value="" disabled>
              Choose a service
            </option>
            {serviceOptions.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
        <Field id="budget" label="Project budget" error={errors.budget} required>
          <select id="f-budget" value={values.budget} onChange={set("budget")} {...a(errors.budget, "budget")}>
            <option value="" disabled>
              Choose a range
            </option>
            {budgetOptions.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field id="message" label="Project description" error={errors.message} required>
            <textarea
              id="f-message"
              rows={6}
              value={values.message}
              onChange={set("message")}
              placeholder="What are you building, who is it for, and when would you like to launch?"
              {...a(errors.message, "message")}
            />
          </Field>
        </div>
      </div>

      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="f-website">Leave this field empty</label>
        <input id="f-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>

      <div id="form-status" aria-live="polite" className="mt-6 min-h-6">
        {status === "error" && message && (
          <p className="flex items-start gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {message}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">We reply by email, usually within one business day.</p>
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-br from-violet to-indigo px-7 py-3.5 font-medium shadow-[0_10px_40px_-10px_rgb(139_92_246/0.7)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-70"
        >
          {status === "sending" ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Sending…
            </>
          ) : (
            <>
              Send inquiry <Send className="size-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}

const inputCls =
  "w-full rounded-2xl border bg-ink/60 px-4 py-3.5 text-white placeholder:text-muted/60 outline-none transition focus:border-violet focus:ring-4 focus:ring-violet/15";

function a(error: string | undefined, id: string) {
  return {
    className: `${inputCls} ${error ? "border-red-400/70" : "border-line"}`,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `e-${id}` : undefined,
  };
}

function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={`f-${id}`} className="mb-2 flex items-baseline justify-between text-sm font-medium text-white/90">
        <span>
          {label}
          {required && (
            <span className="text-violet" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </span>
        {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`e-${id}`} className="mt-1.5 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
