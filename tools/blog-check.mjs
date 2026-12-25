import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const validate = await vite.ssrLoadModule("/functions/_lib/validate.ts");
const render = await vite.ssrLoadModule("/functions/_lib/render.ts");
const schema = await vite.ssrLoadModule("/functions/_lib/schema.ts");
const seed = JSON.parse(readFileSync(new URL("../functions/_lib/seed-articles.json", import.meta.url), "utf8"));

assert.equal(schema.SCHEMA.trim(), readFileSync(new URL("../schema.sql", import.meta.url), "utf8").trim());
assert.equal(validate.containsCurrency("about $200 a month"), true);
assert.equal(validate.containsCurrency("PHP 50000"), true);
assert.equal(validate.containsCurrency("PHP/USD exchange rate"), false);
assert.equal(validate.containsCurrency("USDC liquidity"), false);
assert.equal(render.renderInline('<script>alert(1)</script>').includes("<script>"), false);
assert.match(render.renderInline("**IslaGrid**"), /<strong>IslaGrid<\/strong>/);
assert.match(render.renderInline("[Axial](https://axial.axonenjin.com)"), /href="https:\/\/axial\.axonenjin\.com"/);
assert.equal(validate.parseEmbedUrl("https://youtu.be/abcdefghijk")?.provider, "youtube");
assert.equal(validate.parseEmbedUrl("javascript:alert(1)"), null);

for (const article of seed) {
  const input = {
    ...article,
    hero: null,
    authorIds: ["user-0"],
    cardArt: article.cardArt,
  };
  const errors = validate.validateArticle(input, "publish");
  assert.deepEqual(errors, [], `${article.slug}: ${errors.join("; ")}`);
  const html = render.renderArticlePage(
    {
      ...input,
      id: "seed",
      status: "published",
      publishedAt: article.publishedAt,
      createdAt: article.publishedAt,
      updatedAt: article.publishedAt,
      createdBy: null,
      updatedBy: null,
    },
  );
  assert.match(html, new RegExp(article.title));
  assert.doesNotMatch(html, /\$\d|₱|PHP\s*\d/i);
}
const shareBase = {
  ...seed[0],
  hero: null,
  authorIds: [],
  cardArt: "/assets/manifesto-network.png",
  id: "share",
  status: "published",
  publishedAt: null,
  createdAt: "",
  updatedAt: "",
  createdBy: null,
  updatedBy: null,
};
const ogImage = (article) => render.renderArticlePage(article).match(/og:image" content="([^"]+)"/)[1];
assert.equal(ogImage(shareBase), "https://axonenjin.com/assets/manifesto-network.png");
const photo = { id: "b1", type: "image", mediaId: "photo-1", alt: "x", caption: "", width: "wide" };
assert.equal(ogImage({ ...shareBase, body: [...shareBase.body, photo] }), "https://axonenjin.com/media/photo-1");
assert.equal(
  ogImage({ ...shareBase, body: [photo], hero: { kind: "image", mediaId: "hero-1", alt: "x", caption: "" } }),
  "https://axonenjin.com/media/hero-1",
);
const photo2 = { ...photo, id: "b2", mediaId: "photo-2" };
assert.equal(ogImage({ ...shareBase, body: [photo, photo2] }), "https://axonenjin.com/media/photo-1");
assert.equal(
  ogImage({ ...shareBase, body: [photo], hero: { kind: "video", mediaId: "v-1", posterId: "poster-1", caption: "" } }),
  "https://axonenjin.com/media/poster-1",
);
assert.equal(ogImage({ ...shareBase, cardArt: "" }), "https://axonenjin.com/assets/og-axon-enjin-v1.jpg");
assert.match(render.renderArticlePage(shareBase), /twitter:card" content="summary_large_image"/);
assert.match(render.renderArticleIndex([]), /The work/);
const page = render.renderArticlePage({ ...shareBase, title: "</script><b>x", publishedAt: "2026-02-01T00:00:00.000Z" });
const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.equal(ld["@type"], "Article");
assert.equal(ld.headline, "</script><b>x");
assert.match(page, /rel="alternate" type="application\/rss\+xml"/);
assert.match(render.renderFeed([{ ...shareBase, publishedAt: "2026-02-01T00:00:00.000Z" }]), /<pubDate>Sun, 01 Feb 2026/);
assert.match(render.renderNotFound(), /noindex/);
console.log("PASS: article validation, rendering, embeds, and schema.");
await vite.close();
