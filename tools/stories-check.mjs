import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createServer } from "vite";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(
  readFileSync(new URL("assets/cards/manifest.json", root), "utf8"),
);
const widths = [480, 800, 1200];
const maxVariantBytes = 140_000;
const maxMasterBytes = 200_000;

for (const key of Object.keys(manifest)) {
  const master = new URL(`assets/cards/${key}.webp`, root);
  assert.ok(
    statSync(master).size <= maxMasterBytes,
    `${key}.webp exceeds ${maxMasterBytes} bytes`,
  );
  for (const width of widths) {
    const file = new URL(`assets/cards/${key}-${width}.webp`, root);
    assert.ok(
      statSync(file).size <= maxVariantBytes,
      `${key}-${width}.webp exceeds ${maxVariantBytes} bytes`,
    );
    if (width < 1200) {
      assert.ok(
        statSync(file).size < statSync(master).size,
        `${key}-${width}.webp should be smaller than the master`,
      );
    }
  }
}

const homeKeys = ["started", "axial", "kpmg"];
const desktopBytes = homeKeys.reduce(
  (sum, key) =>
    sum + statSync(new URL(`assets/cards/${key}-800.webp`, root)).size,
  0,
);
const mobileBytes = homeKeys.reduce(
  (sum, key) =>
    sum + statSync(new URL(`assets/cards/${key}-1200.webp`, root)).size,
  0,
);
assert.ok(desktopBytes <= 300_000, `desktop cold cache ${desktopBytes} bytes`);
assert.ok(mobileBytes <= 420_000, `mobile cold cache ${mobileBytes} bytes`);

const vite = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});
const { toPublicStory } = await vite.ssrLoadModule("/functions/_lib/render.ts");
const seed = JSON.parse(
  readFileSync(new URL("functions/_lib/seed-articles.json", root), "utf8"),
);

function record(article, index) {
  return {
    ...article,
    id: `seed-${index}`,
    cardArt: article.cardArt,
    status: "published",
    hero: null,
    authorIds: [],
    createdAt: article.publishedAt,
    updatedAt: article.publishedAt,
    createdBy: null,
    updatedBy: null,
  };
}

const arts = new Set();
for (const [index, article] of seed.entries()) {
  const story = toPublicStory(record(article, index), index);
  assert.equal(
    story.art,
    `/assets/cards/${article.slug.replace(/\.html$/, "")}.webp`,
  );
  assert.match(
    story.artSrcSet,
    /480w, \/assets\/cards\/[a-z0-9-]+-800\.webp 800w, \/assets\/cards\/[a-z0-9-]+-1200\.webp 1200w/,
  );
  assert.match(story.artSizes, /25rem/);
  arts.add(story.art);
}
assert.equal(
  arts.size,
  seed.length,
  "Seed articles should each have distinct card art paths",
);
for (const key of Object.keys(manifest)) {
  assert.ok(
    arts.has(`/assets/cards/${key}.webp`),
    `manifest card ${key} is not used by a seed story`,
  );
}

const started = seed.find((item) => item.slug === "started.html");
const legacy = toPublicStory(
  { ...record(started, 0), cardArt: "/assets/hero-network.png" },
  0,
);
assert.equal(legacy.art, "/assets/cards/started.webp");
const blank = toPublicStory({ ...record(started, 0), cardArt: "  " }, 0);
assert.equal(blank.art, "/assets/cards/started.webp");
const custom = toPublicStory(
  { ...record(started, 0), cardArt: "/media/custom-card.jpg" },
  0,
);
assert.equal(custom.art, "/media/custom-card.jpg");
assert.equal(custom.artSrcSet, "");
const explicit = toPublicStory(
  { ...record(started, 0), cardArt: "/assets/working-session.png" },
  0,
);
assert.equal(explicit.art, "/assets/working-session.png");
const unknown = toPublicStory(
  { ...record(started, 0), slug: "new-story.html", cardArt: "" },
  4,
);
assert.equal(unknown.art, "/assets/hero-network.png");
assert.equal(unknown.artSrcSet, "");

const homepageSlugs = ["started.html", "axial.html", "kpmg.html"];
const homeArts = homepageSlugs.map((slug, index) => {
  const article = seed.find((item) => item.slug === slug);
  return toPublicStory(record(article, index), index).art;
});
assert.equal(
  new Set(homeArts).size,
  3,
  "Homepage picks must use three different artworks",
);

const distIndex = new URL("dist/index.html", root);
try {
  const html = readFileSync(distIndex, "utf8");
  assert.match(html, /srcset="[^"]+-480\.webp 480w/i);
  assert.match(html, /sizes="\(min-width: 1001px\) 25rem/);
  assert.doesNotMatch(html, /object-position: 72%/);
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
  console.warn(
    "WARN: dist/index.html missing — run npm run build before stories-check for prerender assertions.",
  );
}

await vite.close();
console.log(
  `PASS: story card assets, distinct seed art, and homepage story mapping. Card totals ${desktopBytes} bytes (800w), ${mobileBytes} bytes (1200w).`,
);
