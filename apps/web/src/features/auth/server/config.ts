const DEVELOPMENT_API_BASE_URL = "http://127.0.0.1:4000";

export const AUTH_COOKIE_NAMES = {
  access: "barangay_web_access",
  refresh: "barangay_web_refresh",
  passwordChangeRequired: "barangay_web_password_change_required",
  mfaVerified: "barangay_web_mfa_verified",
} as const;

export const DEFAULT_ACCESS_MAX_AGE_SECONDS = 15 * 60;
export const REFRESH_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function getBackendUrl(path: string, search = ""): URL {
  const configuredBaseUrl = process.env.API_BASE_URL;
  if (!configuredBaseUrl && process.env.NODE_ENV === "production") {
    throw new Error("API_BASE_URL is required in production.");
  }

  const baseUrl = new URL(configuredBaseUrl ?? DEVELOPMENT_API_BASE_URL);
  if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
    throw new Error("API_BASE_URL must use HTTP or HTTPS.");
  }
  if (baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
    throw new Error("API_BASE_URL cannot contain credentials, a query, or a fragment.");
  }

  if (!baseUrl.pathname.endsWith("/")) {
    baseUrl.pathname += "/";
  }

  const normalizedPath = normalizeBackendPath(path);
  const url = new URL(baseUrl);
  url.pathname = `${baseUrl.pathname}${normalizedPath}`;
  if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
    throw new Error("The backend path cannot leave API_BASE_URL.");
  }
  url.search = search;
  return url;
}

export function secureCookies(): boolean {
  return process.env.NODE_ENV === "production";
}

function normalizeBackendPath(path: string): string {
  const normalizedPath = path.replace(/^\/+/, "");
  if (!normalizedPath) throw new Error("A backend path is required.");

  for (const segment of normalizedPath.split("/")) {
    let decodedSegment: string;
    try {
      decodedSegment = decodeURIComponent(segment);
    } catch {
      throw new Error("The backend path is not valid URL encoding.");
    }
    if (
      !segment
      || decodedSegment === "."
      || decodedSegment === ".."
      || decodedSegment.includes("/")
      || decodedSegment.includes("\\")
    ) {
      throw new Error("The backend path contains an unsafe segment.");
    }
  }
  return normalizedPath;
}
