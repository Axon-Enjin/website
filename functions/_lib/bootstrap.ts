import { hashPassword } from "./auth";
import { SCHEMA, SCHEMA_VERSION } from "./schema";
import seedArticles from "./seed-articles.json";
import { DEFAULT_FOUNDERS, type BoundEnv, type D1Prepared, type Env, type Founder } from "./types";

type SeedArticle = (typeof seedArticles)[number];

let ready: Promise<boolean> | null = null;

function founders(env: BoundEnv): Founder[] {
  if (!env.FOUNDER_ACCOUNTS) return DEFAULT_FOUNDERS;
  try {
    const parsed = JSON.parse(env.FOUNDER_ACCOUNTS) as Founder[];
    if (Array.isArray(parsed) && parsed.every((item) => item.email && item.name)) return parsed;
  } catch {
    console.error("FOUNDER_ACCOUNTS is not valid JSON. Using the default founder list.");
  }
  return DEFAULT_FOUNDERS;
}

async function seed(env: BoundEnv, password: string) {
  const now = new Date().toISOString();
  const statements: D1Prepared[] = [];
  const people = founders(env);
  for (const [position, founder] of people.entries()) {
    statements.push(
      env.DB.prepare(
        "INSERT OR IGNORE INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(`user-${position}`, founder.email.toLowerCase(), founder.name, await hashPassword(password), now),
    );
  }
  for (const article of seedArticles as SeedArticle[]) {
    const id = `seed-${article.slug.replace(/\.html$/, "")}`;
    statements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO articles (
          id, slug, title, list_title, dek, card, result, card_art, type, status, byline,
          body, hero, links, seo_title, seo_description, published_at, created_at, updated_at, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, NULL, ?, ?, ?, ?, ?, ?, 'user-0', 'user-0')`,
      ).bind(
        id,
        article.slug,
        article.title,
        article.listTitle,
        article.dek,
        article.card,
        article.result,
        article.cardArt,
        article.type,
        article.byline,
        JSON.stringify(article.body),
        JSON.stringify(article.links),
        article.seoTitle,
        article.seoDescription,
        article.publishedAt,
        article.publishedAt,
        article.publishedAt,
      ),
    );
    for (const position of people.keys()) {
      statements.push(
        env.DB.prepare(
          "INSERT OR IGNORE INTO article_authors (article_id, user_id, position) VALUES (?, ?, ?)",
        ).bind(id, `user-${position}`, position),
      );
    }
  }
  for (const [position, id] of ["seed-started", "seed-axial", "seed-kpmg"].entries()) {
    statements.push(
      env.DB.prepare("INSERT OR IGNORE INTO homepage_picks (position, article_id) VALUES (?, ?)").bind(position, id),
    );
  }
  statements.push(setMeta(env, "seeded", now));
  await env.DB.batch(statements);
}

function setMeta(env: BoundEnv, key: string, value: string) {
  return env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").bind(key, value);
}

async function readMeta(env: BoundEnv) {
  try {
    const rows = await env.DB.prepare("SELECT key, value FROM meta").all<{ key: string; value: string }>();
    return new Map((rows.results ?? []).map((row) => [row.key, row.value]));
  } catch (error) {
    // Databases created before the meta table existed.
    if (String(error).includes("no such table")) return new Map<string, string>();
    throw error;
  }
}

async function migrate(env: BoundEnv) {
  const meta = await readMeta(env);
  if (meta.get("schema") !== SCHEMA_VERSION) {
    const statements = SCHEMA.split(";")
      .map((statement) => statement.trim())
      .filter(Boolean)
      .map((statement) => env.DB.prepare(statement));
    await env.DB.batch([
      ...statements,
      env.DB.prepare("INSERT OR IGNORE INTO redirects (from_path, to_path) VALUES (?, ?)").bind(
        "/articles/kpmg-academic-innovation.html",
        "/articles/kpmg.html",
      ),
      setMeta(env, "schema", SCHEMA_VERSION),
    ]);
  }
  if (meta.has("seeded")) return true;
  // Accounts were only ever created together with the seed articles.
  const existing = await env.DB.prepare(
    "SELECT (SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM articles) AS count",
  ).first<{ count: number }>();
  if (existing?.count) {
    await setMeta(env, "seeded", new Date().toISOString()).run();
    return true;
  }
  if (!env.FOUNDER_PASSWORD) return false;
  await seed(env, env.FOUNDER_PASSWORD);
  return true;
}

/** Resolves to false until the CMS owns the articles, so callers can use the static pages. */
export async function bootstrap(env: Env) {
  if (!env.DB) return false;
  ready ??= migrate(env as BoundEnv);
  try {
    const seeded = await ready;
    if (!seeded) ready = null;
    return seeded;
  } catch (error) {
    ready = null;
    throw error;
  }
}
