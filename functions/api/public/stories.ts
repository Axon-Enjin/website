import { bootstrap } from "../../_lib/bootstrap";
import { homepageArticles } from "../../_lib/db";
import { EDGE_CACHE, edgeCached, json } from "../../_lib/http";
import { toPublicStory } from "../../_lib/render";
import type { BoundEnv, Context } from "../../_lib/types";

// null keeps the built-in stories. An empty list means nothing is published.
export const onRequestGet = async (context: Context) => {
  try {
    if (!(await bootstrap(context.env))) return json({ stories: null });
    return await edgeCached(context, async () => {
      const articles = await homepageArticles(context.env as BoundEnv);
      return json({ stories: articles.map(toPublicStory) }, 200, { "cache-control": EDGE_CACHE });
    });
  } catch (error) {
    console.error(error);
    return json({ stories: null });
  }
};
