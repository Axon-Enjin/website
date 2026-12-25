import { bootstrap } from "./_lib/bootstrap";
import { listPublished } from "./_lib/db";
import { EDGE_CACHE, edgeCached } from "./_lib/http";
import { renderSitemap } from "./_lib/render";
import type { BoundEnv, Context } from "./_lib/types";

export const onRequestGet = async (context: Context) => {
  if (!context.env.DB) return context.env.ASSETS.fetch(context.request);
  try {
    if (!(await bootstrap(context.env))) return context.env.ASSETS.fetch(context.request);
    return await edgeCached(
      context,
      async () =>
        new Response(renderSitemap(await listPublished(context.env as BoundEnv)), {
          headers: { "content-type": "application/xml; charset=utf-8", "cache-control": EDGE_CACHE },
        }),
    );
  } catch (error) {
    console.error(error);
    return new Response("Temporarily unavailable", { status: 503, headers: { "retry-after": "30" } });
  }
};
