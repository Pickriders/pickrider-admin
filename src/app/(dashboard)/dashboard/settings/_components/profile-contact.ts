import type { ContactKind } from "@/lib/admin/api";

/**
 * Settings, Profile: the small rules behind editing your own name, email and phone, kept apart from
 * the components so they can be tested on their own. The server checks everything again.
 */

/** "2348031234567" as "+234 803 123 4567"; any other stored number gets a "+" and stays as it is. */
export function displayPhone(phone: string | null | undefined): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 13 && digits.startsWith("234")) {
    return `+234 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  }
  return `+${digits}`;
}

const NAME = /^[\p{L}][\p{L}\p{M}' .-]*$/u;

/** Why a first or last name can't be saved, or null. Same rule as the server. */
export function nameError(value: string, which: "first" | "last"): string | null {
  const clean = value.trim();
  if (!clean) return `Enter your ${which} name.`;
  if (clean.length > 50) return "Keep it under 50 characters.";
  if (!NAME.test(clean)) return "Use letters, spaces, apostrophes or hyphens.";
  return null;
}

/** Why a new email or phone can't be sent a code yet, or null. A first check only. */
export function contactError(kind: ContactKind, value: string, current: string | null | undefined): string | null {
  const clean = value.trim();
  if (kind === "email") {
    if (!clean) return "Enter the new email address.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return "That doesn't look like an email address.";
    if (current && clean.toLowerCase() === current.trim().toLowerCase()) return "That is already your email.";
    return null;
  }
  const digits = clean.replace(/\D/g, "");
  if (!digits) return "Enter the new phone number.";
  if (digits.length < 10 || digits.length > 15) return "That doesn't look like a phone number.";
  const asStored = digits.length === 11 && digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
  if (current && asStored === String(current).replace(/\D/g, "")) return "That is already your number.";
  return null;
}

export const CONTACT_COPY: Record<
  ContactKind,
  { label: string; title: string; field: string; placeholder: string; sentTo: string; changed: string }
> = {
  email: {
    label: "Email",
    title: "Change your email",
    field: "New email address",
    placeholder: "you@pickriders.com",
    sentTo: "We emailed a code to",
    changed: "Email changed. Sign in with the new one from now on.",
  },
  phone: {
    label: "Phone",
    title: "Change your phone number",
    field: "New phone number",
    placeholder: "0803 123 4567",
    sentTo: "We texted a code to",
    changed: "Phone number changed.",
  },
};
