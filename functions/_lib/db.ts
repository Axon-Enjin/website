import { newId } from "./auth";
import type { ArticleInput, ArticleRecord, ArticleStatus, Block, BoundEnv, D1Prepared, Hero, MediaRecord } from "./types";

type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  list_title: string;
  dek: string;
  card: string;
  result: string;
  card_art: string;
  type: string;
  status: ArticleStatus;
  byline: string;
  body: string;
  hero: string | null;
  links: string;
  seo_title: string;
  seo_description: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  author_ids: string | null;
};

const ARTICLE_COLUMNS = `articles.*, (
  SELECT json_group_array(user_id) FROM (
    SELECT user_id FROM article_authors WHERE article_id = articles.id ORDER BY position
  )
) AS author_ids`;

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function toArticle(row: ArticleRow): ArticleRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    listTitle: row.list_title,
    dek: row.dek,
    card: row.card,
    result: row.result,
    cardArt: row.card_art,
    type: row.type,
    status: row.status,
    byline: row.byline,
    body: parseJson<Block[]>(row.body, []),
    hero: parseJson<Hero | null>(row.hero, null),
    links: parseJson(row.links, []),
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    authorIds: parseJson<string[]>(row.author_ids, []),
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
  };
}

export async function getArticle(env: BoundEnv, id: string) {
  const row = await env.DB.prepare(`SELECT ${ARTICLE_COLUMNS} FROM articles WHERE id = ?`).bind(id).first<ArticleRow>();
  return row ? toArticle(row) : null;
}

export async function getArticleBySlug(env: BoundEnv, slug: string) {
  const row = await env.DB.prepare(`SELECT ${ARTICLE_COLUMNS} FROM articles WHERE slug = ?`).bind(slug).first<ArticleRow>();
  return row ? toArticle(row) : null;
}

export async function listArticles(env: BoundEnv, filter: { status?: string; type?: string; q?: string }) {
  const clauses: string[] = [];
  const values: unknown[] = [];
  if (filter.status) {
    clauses.push("status = ?");
    values.push(filter.status);
  }
  if (filter.type) {
    clauses.push("type = ?");
    values.push(filter.type);
  }
  if (filter.q) {
    clauses.push("(title LIKE ? OR list_title LIKE ? OR dek LIKE ?)");
    const like = `%${filter.q.replaceAll("%", "")}%`;
    values.push(like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await env.DB.prepare(
    `SELECT ${ARTICLE_COLUMNS} FROM articles ${where} ORDER BY updated_at DESC`,
  )
    .bind(...values)
    .all<ArticleRow>();
  return (rows.results ?? []).map(toArticle);
}

export async function listPublished(env: BoundEnv) {
  const rows = await env.DB.prepare(
    `SELECT ${ARTICLE_COLUMNS} FROM articles WHERE status = 'published' ORDER BY published_at DESC, updated_at DESC`,
  ).all<ArticleRow>();
  return (rows.results ?? []).map(toArticle);
}

function trimRevisions(env: BoundEnv, articleId: string) {
  return env.DB.prepare(
    `DELETE FROM revisions WHERE article_id = ?1 AND id NOT IN (
      SELECT id FROM revisions WHERE article_id = ?1 ORDER BY created_at DESC LIMIT 30
    )`,
  ).bind(articleId);
}

export async function insertArticle(env: BoundEnv, input: ArticleInput, editorId: string) {
  const now = new Date().toISOString();
  const id = newId();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO articles (
        id, slug, title, list_title, dek, card, result, card_art, type, status, byline,
        body, hero, links, seo_title, seo_description, published_at, created_at, updated_at, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
    ).bind(
      id,
      input.slug,
      input.title,
      input.listTitle,
      input.dek,
      input.card,
      input.result,
      input.cardArt,
      input.type,
      input.byline,
      JSON.stringify(input.body),
      input.hero ? JSON.stringify(input.hero) : null,
      JSON.stringify(input.links),
      input.seoTitle,
      input.seoDescription,
      now,
      now,
      editorId,
      editorId,
    ),
    ...input.authorIds.map((userId, position) =>
      env.DB.prepare(
        "INSERT OR IGNORE INTO article_authors (article_id, user_id, position) VALUES (?, ?, ?)",
      ).bind(id, userId, position),
    ),
    env.DB.prepare(
      "INSERT INTO revisions (id, article_id, editor_id, snapshot, created_at) VALUES (?, ?, ?, ?, ?)",
    ).bind(newId(), id, editorId, JSON.stringify(input), now),
  ]);
  return getArticle(env, id);
}

/** Returns null, without writing, when someone else saved after `current` was read. */
export async function updateArticle(env: BoundEnv, current: ArticleRecord, input: ArticleInput, editorId: string) {
  const now = new Date().toISOString();
  const revisionId = newId();
  const oldPath = `/articles/${current.slug}`;
  const newPath = `/articles/${input.slug}`;
  // The revision only lands if the article is unchanged; every later write depends on it.
  const saved = "EXISTS (SELECT 1 FROM revisions WHERE id = ?)";
  const statements: D1Prepared[] = [
    env.DB.prepare(
      `INSERT INTO revisions (id, article_id, editor_id, snapshot, created_at)
       SELECT ?, id, ?, ?, ? FROM articles WHERE id = ? AND updated_at = ?`,
    ).bind(revisionId, editorId, JSON.stringify(input), now, current.id, current.updatedAt),
    env.DB.prepare(
      `UPDATE articles SET slug = ?, title = ?, list_title = ?, dek = ?, card = ?, result = ?, card_art = ?,
        type = ?, byline = ?, body = ?, hero = ?, links = ?, seo_title = ?, seo_description = ?, updated_at = ?, updated_by = ?
       WHERE id = ? AND ${saved}`,
    ).bind(
      input.slug,
      input.title,
      input.listTitle,
      input.dek,
      input.card,
      input.result,
      input.cardArt,
      input.type,
      input.byline,
      JSON.stringify(input.body),
      input.hero ? JSON.stringify(input.hero) : null,
      JSON.stringify(input.links),
      input.seoTitle,
      input.seoDescription,
      now,
      editorId,
      current.id,
      revisionId,
    ),
    env.DB.prepare(`DELETE FROM article_authors WHERE article_id = ? AND ${saved}`).bind(current.id, revisionId),
    ...input.authorIds.map((userId, position) =>
      env.DB.prepare(
        `INSERT OR IGNORE INTO article_authors (article_id, user_id, position) SELECT ?, ?, ? WHERE ${saved}`,
      ).bind(current.id, userId, position, revisionId),
    ),
    trimRevisions(env, current.id),
  ];
  if (oldPath !== newPath) {
    statements.push(
      env.DB.prepare(`UPDATE redirects SET to_path = ? WHERE to_path = ? AND ${saved}`).bind(newPath, oldPath, revisionId),
      env.DB.prepare(`DELETE FROM redirects WHERE from_path = ? AND ${saved}`).bind(newPath, revisionId),
    );
    if (current.status === "published") {
      statements.push(
        env.DB.prepare(`INSERT OR REPLACE INTO redirects (from_path, to_path) SELECT ?, ? WHERE ${saved}`).bind(
          oldPath,
          newPath,
          revisionId,
        ),
      );
    }
  }
  await env.DB.batch(statements);
  const written = await env.DB.prepare("SELECT 1 AS ok FROM revisions WHERE id = ?").bind(revisionId).first<{ ok: number }>();
  return written ? getArticle(env, current.id) : null;
}

export async function setStatus(env: BoundEnv, article: ArticleRecord, status: ArticleStatus, editorId: string) {
  const now = new Date().toISOString();
  const publishedAt = status === "published" ? article.publishedAt || now : article.publishedAt;
  const statements = [
    env.DB.prepare(
      "UPDATE articles SET status = ?, published_at = ?, updated_at = ?, updated_by = ? WHERE id = ?",
    ).bind(status, publishedAt, now, editorId, article.id),
  ];
  if (status !== "published") {
    statements.push(env.DB.prepare("DELETE FROM homepage_picks WHERE article_id = ?").bind(article.id));
  }
  await env.DB.batch(statements);
  return getArticle(env, article.id);
}

export async function deleteArticle(env: BoundEnv, id: string) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM article_authors WHERE article_id = ?").bind(id),
    env.DB.prepare("DELETE FROM revisions WHERE article_id = ?").bind(id),
    env.DB.prepare("DELETE FROM homepage_picks WHERE article_id = ?").bind(id),
    env.DB.prepare("DELETE FROM articles WHERE id = ?").bind(id),
  ]);
}

export async function listRevisions(env: BoundEnv, articleId: string) {
  const rows = await env.DB.prepare(
    `SELECT revisions.id, revisions.created_at, users.name AS editor
     FROM revisions LEFT JOIN users ON users.id = revisions.editor_id
     WHERE revisions.article_id = ? ORDER BY revisions.created_at DESC LIMIT 30`,
  )
    .bind(articleId)
    .all<{ id: string; created_at: string; editor: string | null }>();
  return (rows.results ?? []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    editor: row.editor,
  }));
}

export async function getRevision(env: BoundEnv, articleId: string, revisionId: string) {
  const row = await env.DB.prepare("SELECT snapshot FROM revisions WHERE id = ? AND article_id = ?")
    .bind(revisionId, articleId)
    .first<{ snapshot: string }>();
  return row ? parseJson<unknown>(row.snapshot, null) : null;
}

export async function listMedia(env: BoundEnv) {
  const rows = await env.DB.prepare(
    "SELECT * FROM media ORDER BY created_at DESC",
  ).all<{
    id: string;
    kind: "image" | "video";
    mime: string;
    bytes: number;
    width: number | null;
    height: number | null;
    alt: string;
    original_name: string;
    created_at: string;
  }>();
  return (rows.results ?? []).map(
    (row): MediaRecord => ({
      id: row.id,
      kind: row.kind,
      mime: row.mime,
      bytes: row.bytes,
      width: row.width,
      height: row.height,
      alt: row.alt,
      originalName: row.original_name,
      createdAt: row.created_at,
    }),
  );
}

export async function mediaInUse(env: BoundEnv, mediaId: string) {
  const rows = await env.DB.prepare("SELECT body, hero, card_art FROM articles").all<{
    body: string;
    hero: string | null;
    card_art: string;
  }>();
  return (rows.results ?? []).some((row) => `${row.body} ${row.hero ?? ""} ${row.card_art}`.includes(mediaId));
}

export async function homepagePicks(env: BoundEnv) {
  const picks = await env.DB.prepare(
    `SELECT ${ARTICLE_COLUMNS} FROM homepage_picks
     JOIN articles ON articles.id = homepage_picks.article_id
     WHERE articles.status = 'published'
     ORDER BY homepage_picks.position ASC`,
  ).all<ArticleRow>();
  return (picks.results ?? []).map(toArticle);
}

export async function homepageArticles(env: BoundEnv) {
  const picked = await homepagePicks(env);
  return picked.length ? picked : (await listPublished(env)).slice(0, 3);
}
