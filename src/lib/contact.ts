export const serviceOptions = [
  "Business Website",
  "E-commerce Store",
  "Landing Page",
  "AI-Powered Website",
  "Web Application",
  "Not sure yet",
] as const;

export const budgetOptions = [
  "Not sure yet",
  "Under 5,000 SAR",
  "5,000 – 15,000 SAR",
  "15,000 – 40,000 SAR",
  "40,000 SAR+",
] as const;

export type ContactInput = {
  name: string;
  business: string;
  email: string;
  phone: string;
  service: string;
  budget: string;
  message: string;
};

export type FieldErrors = Partial<Record<keyof ContactInput, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s()-]{6,19}$/;

export function validateContact(input: ContactInput): FieldErrors {
  const e: FieldErrors = {};
  if (input.name.trim().length < 2) e.name = "Please enter your full name.";
  else if (input.name.length > 100) e.name = "Name is too long.";
  if (input.business.trim().length < 2) e.business = "Please enter your business name.";
  else if (input.business.length > 120) e.business = "Business name is too long.";
  if (!EMAIL_RE.test(input.email.trim())) e.email = "Please enter a valid email address.";
  if (input.phone.trim() && !PHONE_RE.test(input.phone.trim())) e.phone = "Please enter a valid phone number.";
  if (!serviceOptions.includes(input.service as (typeof serviceOptions)[number]))
    e.service = "Please choose a service.";
  if (!budgetOptions.includes(input.budget as (typeof budgetOptions)[number])) e.budget = "Please choose a budget.";
  if (input.message.trim().length < 20) e.message = "Please tell us a little more (at least 20 characters).";
  else if (input.message.length > 5000) e.message = "Please keep the description under 5,000 characters.";
  return e;
}
