import { bootstrap } from "../_lib/bootstrap";
import { parseRange } from "../_lib/media";
import type { BoundEnv, Context } from "../_lib/types";

export const onRequest = async (context: Context) => {
  const { request } = context;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  }
  const notFound = () => new Response("Not found", { status: 404 });
  if (!context.env.DB || !context.env.MEDIA) return notFound();
  const env = context.env as BoundEnv;
  await bootstrap(env);
  const parts = new URL(request.url).pathname.split("/").filter(Boolean);
  const id = parts[1] ?? "";
  if (!id || !/^[\w-]+$/.test(id)) return notFound();
  const row = await env.DB.prepare("SELECT kind, mime FROM media WHERE id = ?")
    .bind(id)
    .first<{ kind: "image" | "video"; mime: string }>();
  if (!row) return notFound();

  let key = row.kind === "video" ? `media/${id}/file` : `media/${id}/${parts[2] === "thumb" ? "thumb" : "display"}`;
  let info = await env.MEDIA.head(key);
  if (!info && key.endsWith("/thumb")) {
    key = `media/${id}/display`;
    info = await env.MEDIA.head(key);
  }
  if (!info) return notFound();

  const headers = new Headers({
    "content-type": row.mime,
    "cache-control": "public, max-age=3600",
    "x-content-type-options": "nosniff",
    "accept-ranges": "bytes",
  });
  // Seeking, and video on Apple devices, rely on byte ranges.
  const range = parseRange(request.headers.get("range"), info.size);
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${info.size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("content-length", String(range ? range.length : info.size));
  if (range) headers.set("content-range", `bytes ${range.offset}-${range.offset + range.length - 1}/${info.size}`);
  const status = range ? 206 : 200;
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const object = await env.MEDIA.get(key, range ? { range } : undefined);
  if (!object) return notFound();
  headers.set("content-type", object.httpMetadata?.contentType || row.mime);
  return new Response(object.body, { status, headers });
};
