import { bootstrap } from "../_lib/bootstrap";
import { getArticleBySlug, listPublished } from "../_lib/db";
import { EDGE_CACHE, edgeCached, html } from "../_lib/http";
import { renderArticleIndex, renderArticlePage, renderFeed, renderNotFound } from "../_lib/render";
import type { BoundEnv, Context } from "../_lib/types";

// Short-lived so browsers do not keep an old rename after a slug is reverted.
function redirect(origin: string, path: string) {
  return new Response(null, {
    status: 301,
    headers: { location: new URL(path, origin).toString(), "cache-control": "public, max-age=300" },
  });
}

async function respond(url: URL, env: BoundEnv) {
  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/articles" || path === "/articles/index.html") return html(renderArticleIndex(await listPublished(env)));
  if (path === "/articles/feed.xml") {
    return new Response(renderFeed(await listPublished(env)), {
      headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": EDGE_CACHE },
    });
  }

  let slug = "";
  try {
    slug = decodeURIComponent(path.slice("/articles/".length));
  } catch {
    return html(renderNotFound(), 404);
  }
  const article = await getArticleBySlug(env, slug);
  if (article?.status === "published") return html(renderArticlePage(article));

  const file = slug.endsWith(".html") ? slug : `${slug}.html`;
  if (file !== slug && (await getArticleBySlug(env, file))?.status === "published") {
    return redirect(url.origin, `/articles/${file}`);
  }
  const moved = await env.DB.prepare("SELECT to_path FROM redirects WHERE from_path = ?")
    .bind(`/articles/${file}`)
    .first<{ to_path: string }>();
  return moved ? redirect(url.origin, moved.to_path) : html(renderNotFound(), 404);
}

export const onRequest = async (context: Context) => {
  const { request, env } = context;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  }
  try {
    if (!(await bootstrap(env))) return env.ASSETS.fetch(request);
    return await edgeCached(context, () => respond(new URL(request.url), env as BoundEnv));
  } catch (error) {
    // The static copies may include articles that were since edited or deleted.
    console.error(error);
    return new Response("The articles are temporarily unavailable. Please try again shortly.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": "30" },
    });
  }
};
