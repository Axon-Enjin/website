// Drives the real Pages Functions against in-memory SQLite and R2 stand-ins.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "vite";

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const origin = "https://axonenjin.com";
const password = "initial-shared-password";

function d1() {
  const db = new DatabaseSync(":memory:");
  const statement = (sql, values = []) => ({
    bind: (...next) => statement(sql, next),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => db.prepare(sql).run(...values),
    execute: () => db.prepare(sql).run(...values),
  });
  return {
    db,
    prepare: (sql) => statement(sql),
    async batch(statements) {
      db.exec("BEGIN");
      try {
        for (const item of statements) item.execute();
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

function r2() {
  const files = new Map();
  return {
    files,
    put: async (key, value) => void files.set(key, new Uint8Array(await new Response(value).arrayBuffer())),
    head: async (key) => (files.has(key) ? { size: files.get(key).length } : null),
    get: async (key, options) => {
      const bytes = files.get(key);
      if (!bytes) return null;
      const { offset, length } = options?.range ?? { offset: 0, length: bytes.length };
      return { body: new Response(bytes.slice(offset, offset + length)).body, size: bytes.length };
    },
    delete: async (key) => void files.delete(key),
  };
}

const newEnv = (extra = {}) => ({
  DB: d1(),
  MEDIA: r2(),
  ASSETS: { fetch: async () => new Response("STATIC COPY") },
  FOUNDER_PASSWORD: password,
  ...extra,
});

/** A fresh isolate: module state is gone, the database stays. */
async function start(env) {
  vite.moduleGraph.invalidateAll();
  const load = (path) => vite.ssrLoadModule(path);
  const [articles, admin, stories, media, sitemap] = await Promise.all([
    load("/functions/articles/[[path]].ts"),
    load("/functions/api/admin/[[path]].ts"),
    load("/functions/api/public/stories.ts"),
    load("/functions/media/[[path]].ts"),
    load("/functions/sitemap.xml.ts"),
  ]);
  const call = (handler) => (path, init) => handler({ request: new Request(origin + path, init), env });
  const site = {
    page: call(articles.onRequest),
    admin: call(admin.onRequest),
    stories: call(stories.onRequestGet),
    media: call(media.onRequest),
    sitemap: call(sitemap.onRequestGet),
  };
  site.login = async (email = "jerico@axonenjin.com", secret = password, ip = "1.1.1.1") => {
    const response = await site.admin("/api/admin/login", {
      method: "POST",
      headers: { "cf-connecting-ip": ip },
      body: JSON.stringify({ email, password: secret }),
    });
    if (response.status !== 200) return { status: response.status };
    const { csrf } = await response.json();
    const cookie = response.headers.get("set-cookie").split(";")[0];
    const api = async (method, path, body) => {
      const result = await site.admin(`/api/admin${path}`, {
        method,
        headers: { cookie, "x-csrf": csrf, "cf-connecting-ip": ip },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: result.status, ...(await result.json()) };
    };
    return { status: 200, api, cookie };
  };
  return site;
}

const tests = {
  async "seeded pages, feed, sitemap and 404"() {
    const site = await start(newEnv());
    const page = await site.page("/articles/axial.html");
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
    assert.match(await page.text(), /"@type":"Article"/);
    assert.equal((await site.page("/articles/axial")).headers.get("location"), `${origin}/articles/axial.html`);
    assert.equal(
      (await site.page("/articles/kpmg-academic-innovation.html")).headers.get("location"),
      `${origin}/articles/kpmg.html`,
    );
    const feed = await (await site.page("/articles/feed.xml")).text();
    assert.equal(feed.match(/<item>/g).length, 5);
    assert.match(await (await site.sitemap("/sitemap.xml")).text(), /ph100\.html<\/loc>\s*<lastmod>2026-11-07/);
    const missing = await site.page("/articles/nope.html");
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /Page not found/);
    assert.equal((await site.page("/articles/%E0%A4%A")).status, 404);
    const head = await site.page("/articles/", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
  },

  async "static copies are used only before the CMS is set up"() {
    const env = newEnv({ FOUNDER_PASSWORD: undefined });
    const site = await start(env);
    assert.equal(await (await site.page("/articles/axial.html")).text(), "STATIC COPY");
    assert.equal((await (await site.stories("/api/public/stories")).json()).stories, null);
    env.FOUNDER_PASSWORD = password;
    assert.match(await (await site.page("/articles/axial.html")).text(), /Stellar Mainnet/);
    env.DB.prepare = () => {
      throw new Error("D1 down");
    };
    assert.equal((await site.page("/articles/axial.html")).status, 503);
  },

  async "#21 deleted articles stay offline, even after emptying the CMS"() {
    const env = newEnv();
    let site = await start(env);
    const { api } = await site.login();
    const { articles } = await api("GET", "/articles");
    assert.equal(articles.length, 5);
    for (const { id } of articles) {
      assert.equal((await api("DELETE", `/articles/${id}`)).status, 409);
      assert.equal((await api("POST", `/articles/${id}/unpublish`)).status, 200);
    }
    assert.equal((await site.page("/articles/axial.html")).status, 404);
    for (const { id } of articles) assert.equal((await api("DELETE", `/articles/${id}`)).status, 200);
    for (const restart of [false, true]) {
      if (restart) site = await start(env);
      assert.equal((await site.page("/articles/axial.html")).status, 404);
      const index = await site.page("/articles/");
      assert.equal(index.status, 200);
      assert.doesNotMatch(await index.text(), /axial\.html|STATIC/);
      assert.deepEqual((await (await site.stories("/api/public/stories")).json()).stories, []);
    }
  },

  async "#21 databases from before the marker are not reseeded"() {
    const env = newEnv();
    await (await start(env)).page("/articles/");
    env.DB.db.exec("DROP TABLE meta; DELETE FROM articles;");
    const site = await start(env);
    assert.equal((await site.page("/articles/axial.html")).status, 404);
    assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM articles").get().n, 0);
    assert.equal((await site.login()).status, 200);
  },

  async "#22 renames, reversions and reused addresses"() {
    const site = await start(newEnv());
    const { api } = await site.login();
    let { article } = await api("GET", "/articles/seed-started");
    const rename = async (slug) => {
      const result = await api("PUT", "/articles/seed-started", { ...article, slug });
      assert.equal(result.status, 200, result.error);
      article = result.article;
    };
    const goesTo = async (from, to) => {
      const response = await site.page(`/articles/${from}`);
      assert.equal(response.status, 301, from);
      assert.equal(response.headers.get("location"), `${origin}/articles/${to}`);
      assert.match(response.headers.get("cache-control"), /max-age=300/);
    };
    await rename("second.html");
    await goesTo("started.html", "second.html");
    await rename("third.html");
    await goesTo("started.html", "third.html");
    await goesTo("second.html", "third.html");
    await goesTo("second", "third.html");
    await rename("started.html");
    assert.equal((await site.page("/articles/started.html")).status, 200);
    await goesTo("second.html", "started.html");
    await goesTo("third.html", "started.html");

    const reuse = await api("POST", "/articles", { ...article, slug: "second.html", title: "Reused" });
    assert.equal(reuse.status, 201);
    await goesTo("second.html", "started.html");
    assert.equal((await api("POST", `/articles/${reuse.article.id}/publish`)).status, 200);
    assert.match(await (await site.page("/articles/second.html")).text(), /Reused/);
  },

  async "#23 restores are validated like edits"() {
    const site = await start(newEnv());
    const { api } = await site.login();
    const { article: seed } = await api("GET", "/articles/seed-axial");
    const draft = (await api("POST", "/articles", { ...seed, slug: "new.html", dek: "" })).article;
    const full = (await api("PUT", `/articles/${draft.id}`, { ...draft, dek: "Summary" })).article;
    assert.equal((await api("POST", `/articles/${draft.id}/publish`)).status, 200);
    const { revisions } = await api("GET", `/articles/${draft.id}/revisions`);
    assert.equal(revisions.length, 2);
    const [valid, empty] = revisions;
    const refused = await api("POST", `/articles/${draft.id}/restore`, { revisionId: empty.id });
    assert.equal(refused.status, 422);
    assert.match(refused.error, /index summary/);
    assert.equal((await api("GET", `/articles/${draft.id}`)).article.dek, full.dek);

    const live = (await api("GET", `/articles/${draft.id}`)).article;
    await api("PUT", `/articles/${draft.id}`, { ...live, slug: "moved.html" });
    assert.equal((await api("POST", "/articles", { ...seed, slug: "taken.html" })).status, 201);
    const restored = await api("POST", `/articles/${draft.id}/restore`, { revisionId: valid.id });
    assert.equal(restored.status, 200);
    assert.equal(restored.article.slug, "new.html");
    assert.equal(restored.article.status, "published");
    assert.equal((await site.page("/articles/new.html")).status, 200);
    assert.equal((await api("POST", `/articles/${draft.id}/restore`, { revisionId: "nope" })).status, 404);
  },

  async "a stale editor cannot overwrite a newer save"() {
    const env = newEnv();
    const site = await start(env);
    const { api } = await site.login();
    const { article } = await api("GET", "/articles/seed-axial");
    assert.equal((await api("PUT", "/articles/seed-axial", { ...article, title: "First" })).status, 200);
    assert.equal((await api("PUT", "/articles/seed-axial", { ...article, title: "Second", authorIds: ["user-1"] })).status, 409);
    const now = (await api("GET", "/articles/seed-axial")).article;
    assert.equal(now.title, "First");
    assert.deepEqual(now.authorIds, article.authorIds);

    const status = await api("POST", "/articles/seed-axial/unpublish");
    assert.equal(status.replaced, now.updatedAt);
    assert.equal((await api("PUT", "/articles/seed-axial", { ...status.article, title: "Third" })).status, 200);

    // The same race inside updateArticle, after the route's own check has passed.
    const { updateArticle } = await vite.ssrLoadModule("/functions/_lib/db.ts");
    assert.equal(await updateArticle(env, article, { ...article, slug: "x.html", authorIds: [] }, "user-0"), null);
    const after = (await api("GET", "/articles/seed-axial")).article;
    assert.deepEqual([after.slug, after.authorIds], ["axial.html", article.authorIds]);
    assert.equal((await site.page("/articles/x.html")).status, 404);
  },

  async "a failed save leaves nothing half written"() {
    const env = newEnv();
    const site = await start(env);
    const { api } = await site.login();
    const { article } = await api("GET", "/articles/seed-axial");
    env.DB.db.exec("CREATE TRIGGER boom BEFORE INSERT ON article_authors BEGIN SELECT RAISE(ABORT, 'boom'); END");
    const silence = console.error;
    console.error = () => {};
    assert.equal((await api("PUT", "/articles/seed-axial", { ...article, title: "Broken", slug: "b.html" })).status, 500);
    console.error = silence;
    env.DB.db.exec("DROP TRIGGER boom");
    assert.deepEqual((await api("GET", "/articles/seed-axial")).article, article);
  },

  async "homepage picks only report real picks"() {
    const site = await start(newEnv());
    const { api } = await site.login();
    assert.equal((await api("GET", "/homepage")).selected.length, 3);
    assert.equal((await api("PUT", "/homepage", { articleIds: [] })).status, 200);
    assert.deepEqual((await api("GET", "/homepage")).selected, []);
    const { stories } = await (await site.stories("/api/public/stories")).json();
    assert.equal(stories[0].href, "/articles/ph100.html");
    const twice = await api("PUT", "/homepage", { articleIds: ["seed-axial", "seed-axial"] });
    assert.deepEqual(twice.selected, ["seed-axial"]);
  },

  async "sign-in limits, expired sessions and CSRF"() {
    const env = newEnv();
    const site = await start(env);
    for (let i = 0; i < 8; i += 1) assert.equal((await site.login(undefined, "wrong", "2.2.2.2")).status, 401);
    assert.equal((await site.login(undefined, password, "2.2.2.2")).status, 429);
    assert.equal((await site.login(undefined, password, "3.3.3.3")).status, 200);
    for (let i = 0; i < 30; i += 1) assert.equal((await site.login(`x${i}@example.com`, "wrong", "4.4.4.4")).status, 401);
    assert.equal((await site.login("other@example.com", "wrong", "4.4.4.4")).status, 429);

    env.DB.db.exec("UPDATE sessions SET expires_at = 1");
    const { cookie } = await site.login();
    assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM sessions").get().n, 1);
    const forged = await site.admin("/api/admin/homepage", { method: "PUT", headers: { cookie }, body: "{}" });
    assert.equal(forged.status, 403);
    assert.equal((await site.admin("/api/admin/articles")).status, 401);
  },

  async "changing a password signs out other devices"() {
    const site = await start(newEnv());
    const here = await site.login();
    const there = await site.login();
    const next = "a-much-better-secret";
    assert.equal((await here.api("POST", "/password", { current: "wrong", next })).status, 403);
    assert.equal((await here.api("POST", "/password", { current: password, next: "short" })).status, 422);
    assert.equal((await here.api("POST", "/password", { current: password, next })).status, 200);
    assert.equal((await here.api("GET", "/me")).status, 200);
    assert.equal((await there.api("GET", "/me")).status, 401);
    assert.equal((await site.login()).status, 401);
    assert.equal((await site.login(undefined, next)).status, 200);
    assert.equal((await site.login("aidan@axonenjin.com")).status, 200);
  },

  async "media ranges and in-use protection"() {
    const env = newEnv();
    const site = await start(env);
    const { api } = await site.login();
    env.MEDIA.files.set("media/clip/file", new Uint8Array(1000).map((_, i) => i % 256));
    env.DB.db.exec("INSERT INTO media (id, kind, mime, bytes, created_at) VALUES ('clip', 'video', 'video/mp4', 1000, '')");
    const get = async (range, method = "GET") => {
      const response = await site.media("/media/clip", { method, headers: range ? { range } : {} });
      const bytes = new Uint8Array(await response.arrayBuffer());
      return [response.status, response.headers.get("content-range"), response.headers.get("content-length"), bytes.length, bytes[0]];
    };
    assert.deepEqual(await get(), [200, null, "1000", 1000, 0]);
    assert.deepEqual(await get("bytes=0-1"), [206, "bytes 0-1/1000", "2", 2, 0]);
    assert.deepEqual(await get("bytes=990-"), [206, "bytes 990-999/1000", "10", 10, 990 % 256]);
    assert.deepEqual(await get("bytes=-5"), [206, "bytes 995-999/1000", "5", 5, 995 % 256]);
    assert.deepEqual(await get("bytes=900-5000"), [206, "bytes 900-999/1000", "100", 100, 900 % 256]);
    assert.deepEqual((await get("bytes=1000-")).slice(0, 2), [416, "bytes */1000"]);
    assert.equal((await get("bytes=-0"))[0], 416);
    for (const ignored of ["bytes=5-2", "bytes=0-1,4-5", "bytes=-", "items=0-1"]) assert.equal((await get(ignored))[0], 200, ignored);
    assert.deepEqual(await get("bytes=0-1", "HEAD"), [206, "bytes 0-1/1000", "2", 0, undefined]);
    env.DB.db.exec("UPDATE articles SET card_art = '/media/clip' WHERE id = 'seed-axial'");
    assert.equal((await api("DELETE", "/media/clip")).status, 409);
  },

  async "the edge cache holds only successful public pages"() {
    const env = newEnv();
    const site = await start(env);
    const { api, cookie } = await site.login();
    const stored = new Map();
    globalThis.caches = {
      default: {
        match: async (key) => stored.get(key.url)?.clone(),
        put: async (key, response) => void stored.set(key.url, response),
      },
    };
    try {
      await site.page("/articles/axial.html?a=1");
      await site.page("/articles/nope.html");
      await site.page("/articles/axial");
      await site.admin("/api/admin/articles/seed-axial/preview", { headers: { cookie } });
      assert.deepEqual([...stored.keys()], [`${origin}/articles/axial.html`]);
      await api("POST", "/articles/seed-axial/unpublish");
      assert.equal((await site.page("/articles/axial.html", { method: "HEAD" })).status, 200);
      stored.clear();
      assert.equal((await site.page("/articles/axial.html")).status, 404);
    } finally {
      delete globalThis.caches;
    }
  },
};

let failed = 0;
for (const [name, test] of Object.entries(tests)) {
  try {
    await test();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}\n${error.stack}`);
  }
}
await vite.close();
process.exitCode = failed ? 1 : 0;
