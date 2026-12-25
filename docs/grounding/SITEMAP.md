---
title: Website Sitemap
type: strategy
status: active
authority: level-2
owner: Rhandie
created: 2026-08-08
updated: 2026-12-25
review_cycle: 90-days
source_of_truth: 11_MARKETING/SITEMAP.md
supersedes:
superseded_by:
---

# Axon Enjin — Site map

What is live on `axonenjin.com`. The site is one homepage plus articles. It does not sell.

## Routes

| Path | What it is |
| ----- | ----- |
| `/` | Homepage |
| `/articles/` | All published articles |
| `/articles/<name>.html` | One article. The address without `.html` redirects here. |
| `/articles/feed.xml` | RSS feed of published articles |
| `/sitemap.xml` | Homepage, article list and published articles |
| `/llms.txt` | Short summary for AI tools |
| `/admin/` | Founder sign-in, articles, media, homepage picks and password |
| `/preview/` | Archived motion concept. Not linked. |

Anything else returns a 404 page. `docs/` is not published.

## Homepage sections, in order

| Section | Link | In navigation |
| ----- | ----- | ----- |
| Hero | `#home` | Logo |
| Purpose | `#purpose` | About |
| Business model | `#business-model` | How we build (phone menu, quick navigation) |
| Ventures | `#ventures` | Ventures (quick navigation) |
| Articles | `#articles` | Articles |
| Company | `#company` | Team (phone menu, quick navigation, footer) |
| Contact | `#contact` | Collaborate |

`#proof` is an old link that now leads to Articles.

## Rules

- Ventures stays out of the header and never gets a call to action equal to Collaborate.
- Do not add pricing, module or service pages here.

## Not built

- **Legal pages.** There is no privacy or terms page. The site uses Cloudflare Web Analytics and has no contact form.
- **Axlefield site.** Planned at `axlefield.axonenjin.com`. Do not link to it until it is live.
