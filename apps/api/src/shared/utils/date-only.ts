export function dateOnlyExpiryCutoff(now = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function isDateOnlyExpired(value: Date, now = new Date()): boolean {
  return value < dateOnlyExpiryCutoff(now);
}
