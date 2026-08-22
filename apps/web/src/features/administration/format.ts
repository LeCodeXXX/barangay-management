import type { PersonSummary } from "./types";

const dateTimeFormatter = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});

const dateFormatter = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "Asia/Manila",
});

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "Open-ended";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

export function personName(person: PersonSummary | null | undefined): string {
  if (!person) return "Unlinked account";
  const legalName = [person.legalFirstName, person.legalLastName].filter(Boolean).join(" ").trim();
  return legalName || person.unstructuredName || "Name unavailable";
}

export function titleFromCode(value: string): string {
  return value.toLowerCase().replaceAll("_", " ").replace(/(^|\s)\S/gu, (letter) => letter.toUpperCase());
}

export function shortId(value: string): string {
  return value.length > 12 ? `${value.slice(0, 8)}…` : value;
}

export function toIso(localDateTime: string): string {
  return new Date(localDateTime).toISOString();
}

