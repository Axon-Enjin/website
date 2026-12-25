import { timingSafeEqual } from "./auth";
import type { BoundEnv, Context } from "./types";

// Cloudflare injects its Web Analytics beacon on the live domain.
// Static files get the same policy from public headers written by tools/prerender.mjs.
export const CSP =
  "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://i.ytimg.com; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const HTML_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": CSP,
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

// Browsers revalidate; the edge may serve a copy for a minute.
export const EDGE_CACHE = "public, max-age=0, s-maxage=60";

export type SessionUser = { id: string; email: string; name: string; csrf: string };

export function json(data: unknown, status = 200, extra: HeadersInit = {}) {
  const headers = new Headers(extra);
  headers.set("content-type", "application/json; charset=utf-8");
  if (!headers.has("cache-control")) headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  return new Response(JSON.stringify(data), { status, headers });
}

export function html(body: string, status = 200, cacheControl = status === 200 ? EDGE_CACHE : "no-store") {
  return new Response(body, { status, headers: { ...HTML_HEADERS, "cache-control": cacheControl } });
}

/** Serves GET and HEAD through the edge cache. Only 200 responses are stored. */
export async function edgeCached(context: Context, render: () => Promise<Response>) {
  const { request } = context;
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const url = new URL(request.url);
  const key = new Request(url.origin + url.pathname);
  let response = await cache?.match(key);
  if (!response) {
    response = await render();
    if (cache && response.status === 200 && response.headers.get("cache-control") === EDGE_CACHE) {
      const stored = cache.put(key, response.clone()).catch((error) => console.error(error));
      if (context.waitUntil) context.waitUntil(stored);
      else await stored;
    }
  }
  return request.method === "HEAD" ? new Response(null, response) : response;
}

export function readCookie(request: Request, name: string) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function sessionCookie(id: string, request: Request, maxAge = 60 * 60 * 24 * 7) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `axon_session=${encodeURIComponent(id)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie(request: Request) {
  return sessionCookie("", request, 0);
}

export async function requireUser(request: Request, env: BoundEnv) {
  const id = readCookie(request, "axon_session");
  if (!id) return null;
  const row = await env.DB.prepare(
    `SELECT sessions.csrf, sessions.expires_at, users.id, users.email, users.name
     FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.id = ?`,
  )
    .bind(id)
    .first<{ csrf: string; expires_at: number; id: string; email: string; name: string }>();
  if (!row || row.expires_at < Date.now()) return null;
  return { id: row.id, email: row.email, name: row.name, csrf: row.csrf } satisfies SessionUser;
}

export function csrfOk(request: Request, user: SessionUser) {
  const header = request.headers.get("x-csrf") ?? "";
  return Boolean(header) && timingSafeEqual(header, user.csrf);
}
