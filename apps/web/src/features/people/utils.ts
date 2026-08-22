import type { Address, PersonName } from "./types";

export function personDisplayName(person: PersonName): string {
  if (person.unstructuredName) return person.unstructuredName;
  return [person.legalFirstName, person.legalMiddleName, person.legalLastName, person.legalSuffix]
    .filter(Boolean)
    .join(" ") || "Unnamed person";
}

export function formatDate(value?: string | null): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  }).format(date);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  }).format(date);
}

export function formatAddress(address?: Address | null): string {
  if (!address) return "No address recorded";
  const locality = [address.purok && `Purok ${address.purok}`, address.sitio, address.street]
    .filter(Boolean)
    .join(", ");
  const premise = [address.unitOrHouseNumber, address.buildingName].filter(Boolean).join(" ");
  return [premise, locality, address.postalCode].filter(Boolean).join(", ") || "Address details unavailable";
}

export function todayDateInput(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

export function optionalText(form: FormData, key: string): string | undefined {
  const value = String(form.get(key) ?? "").trim();
  return value || undefined;
}

export function humanize(value: string): string {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
