import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../dist/", import.meta.url);
const pages = JSON.parse(
  readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"),
);
assert.equal(pages.name, "axon");
assert.equal(pages.pages_build_output_dir, "./dist");
assert.match(pages.compatibility_date, /^\d{4}-\d{2}-\d{2}$/);
const html = readFileSync(new URL("index.html", root), "utf8");
assert.match(html, /<main id="main">/);
assert.equal(
  (html.match(/<section /g) || []).length,
  7,
  "All seven sections must be pre-rendered",
);
assert.ok(
  html.includes("The one") &&
    html.includes("Technical engineering") &&
    html.includes("Service agencies") &&
    html.includes("Axlefield") &&
    html.includes("Email us on Gmail") &&
    html.includes("to=axonenjin%40gmail.com"),
);
assert.ok(
  !html.includes('href="#modules"') && !html.includes('href="#offers"'),
  "Navigation must use company sections",
);
assert.ok(
  !html.includes("<!--app-html-->"),
  "The static insertion point must be replaced",
);
assert.ok(
  !html.includes("cdn.tailwindcss.com"),
  "No runtime Tailwind dependency",
);
assert.match(html, /<script type="module"[^>]*src="\/assets\/[^\"]+\.js"/);
for (const path of [
  "assets/axon-mark.svg",
  "assets/hero-network.png",
  "assets/assembly-network.png",
  "articles/index.html",
  "preview/index.html",
  "404.html",
  "_headers",
  "assets/embed.js",
]) {
  assert.ok(existsSync(new URL(path, root)), `Missing public route: ${path}`);
}
for (const [path] of html.matchAll(/assets\/home\/[a-z0-9-]+\.webp/g)) {
  assert.ok(
    existsSync(new URL(path, root)),
    `Missing responsive image: ${path}`,
  );
}
for (const card of ["started", "axial", "kpmg", "full-cup", "ph100"]) {
  for (const suffix of ["", "-480", "-800", "-1200"]) {
    const path = `assets/cards/${card}${suffix}.webp`;
    assert.ok(existsSync(new URL(path, root)), `Missing public route: ${path}`);
  }
}
assert.ok(!existsSync(new URL("docs", root)), "Design docs must not ship");
const headers = readFileSync(new URL("_headers", root), "utf8");
assert.match(headers, /script-src 'self' 'sha256-[^']+'/);
assert.match(
  headers,
  /script-src [^;]*https:\/\/static\.cloudflareinsights\.com/,
);
assert.ok(!headers.includes("{{"), "The CSP placeholder must be replaced");
assert.ok(!/ on[a-z]+="/.test(html), "The CSP blocks inline handlers");
const origin = "https://axonenjin.com";
const articles = [
  "axial.html",
  "full-cup.html",
  "kpmg.html",
  "ph100.html",
  "started.html",
];

function jsonLd(pageHtml, label) {
  const blocks = [
    ...pageHtml.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ];
  assert.ok(blocks.length > 0, `JSON-LD missing on ${label}`);
  return blocks.map((match) => JSON.parse(match[1]));
}

function assertCanonical(pageHtml, label) {
  assert.match(
    pageHtml,
    /<link rel="canonical" href="https:\/\/axonenjin\.com\/[^"]*">/,
    `canonical missing on ${label}`,
  );
}

assertCanonical(html, "homepage");
assert.ok(
  jsonLd(html, "homepage").some(
    (block) => block["@type"] === "Organization" && block.name === "Axon Enjin",
  ),
  "homepage Organization JSON-LD",
);

const articleIndex = readFileSync(new URL("articles/index.html", root), "utf8");
assertCanonical(articleIndex, "articles index");

for (const name of [...articles, "_template.html"]) {
  const page = readFileSync(new URL(`articles/${name}`, root), "utf8");
  assertCanonical(page, name);
  const articleLd = jsonLd(page, name).find(
    (block) => block["@type"] === "Article",
  );
  assert.ok(articleLd, `Article JSON-LD missing on ${name}`);
  for (const key of [
    "headline",
    "description",
    "author",
    "publisher",
    "mainEntityOfPage",
    "image",
  ]) {
    assert.ok(articleLd[key], `${name} JSON-LD missing ${key}`);
  }
  assert.equal(articleLd.author["@type"], "Organization");
  assert.equal(articleLd.author.name, "Axon Enjin");
  assert.equal(articleLd.publisher["@type"], "Organization");
  assert.equal(articleLd.publisher.name, "Axon Enjin");
}

const feed = readFileSync(new URL("articles/feed.xml", root), "utf8");
assert.match(feed, /<rss[^>]*version="2.0"/);
for (const name of articles) {
  assert.ok(
    feed.includes(`<link>${origin}/articles/${name}</link>`),
    `feed missing ${name}`,
  );
}

const sitemap = readFileSync(new URL("sitemap.xml", root), "utf8");
assert.ok(sitemap.includes(`<loc>${origin}/</loc>`));
assert.ok(sitemap.includes(`<loc>${origin}/articles/</loc>`));
for (const name of articles) {
  assert.ok(
    sitemap.includes(`<loc>${origin}/articles/${name}</loc>`),
    `sitemap missing ${name}`,
  );
}

console.log(
  "PASS: pre-rendered page content, seven sections, compiled entry, preserved public routes, canonical URLs, JSON-LD, article feed, and sitemap.",
);
