import { cp, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { CSP, render, renderNotFound } from "../.vite-ssr/render.js";

const root = new URL("../", import.meta.url);
const entry = new URL("dist/index.html", root);
const html = await readFile(entry, "utf8");
if (!html.includes("<!--app-html-->"))
  throw new Error("Missing prerender insertion point");
await writeFile(entry, html.replace("<!--app-html-->", render()));
await writeFile(new URL("dist/404.html", root), renderNotFound());

const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  ([, code]) =>
    `'sha256-${createHash("sha256").update(code).digest("base64")}'`,
);
const headers = await readFile(new URL("_headers", root), "utf8");
await writeFile(
  new URL("dist/_headers", root),
  headers.replace(
    "{{CSP}}",
    CSP.replace(
      "script-src 'self'",
      ["script-src 'self'", ...inline].join(" "),
    ),
  ),
);
// Preserve existing public URLs for artwork, references and article pages.
for (const path of [
  "assets",
  "articles",
  "preview",
  ".nojekyll",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
]) {
  const source = new URL(path, root);
  if (existsSync(source))
    await cp(source, new URL(`dist/${path}`, root), { recursive: true });
}
console.log("Prerendered homepage and copied static public routes.");
