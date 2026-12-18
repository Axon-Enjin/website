import cardManifest from "../assets/cards/manifest.json";

export const STORY_CARD_WIDTHS = [480, 800, 1200] as const;

const CARD_KEYS = new Set(Object.keys(cardManifest));

const SHARED_PICKS = new Set([
  "/assets/hero-network.png",
  "/assets/manifesto-network.png",
  "/assets/assembly-network.png",
]);

const FALLBACK_ART = "/assets/hero-network.png";

export function storyCardKey(slug: string) {
  return slug.replace(/\.html$/, "");
}

export function defaultStoryCardArt(slug: string) {
  const key = storyCardKey(slug);
  if (CARD_KEYS.has(key)) return `/assets/cards/${key}.webp`;
  return FALLBACK_ART;
}

/** Blank and the old shared picks use the story image. Any other path is kept. */
export function resolveStoryCardArt(
  cardArt: string | null | undefined,
  slug: string,
) {
  const value = cardArt?.trim() ?? "";
  if (value && (!CARD_KEYS.has(storyCardKey(slug)) || !SHARED_PICKS.has(value)))
    return value;
  return defaultStoryCardArt(slug);
}

export function storyCardSrcSet(artPath: string) {
  const match = artPath.match(/^\/assets\/cards\/([a-z0-9-]+)\.webp$/);
  if (!match || !CARD_KEYS.has(match[1])) return "";
  const key = match[1];
  return STORY_CARD_WIDTHS.map(
    (width) => `/assets/cards/${key}-${width}.webp ${width}w`,
  ).join(", ");
}

export function storyCardSizes() {
  return "(min-width: 1001px) 25rem, (min-width: 761px) 32vw, calc(100vw - 40px)";
}

export function toHomeStoryFields(
  slug: string,
  cardArt: string | null | undefined,
) {
  const art = resolveStoryCardArt(cardArt, slug);
  const artSrcSet = storyCardSrcSet(art);
  return {
    art,
    artSrcSet,
    artSizes: artSrcSet ? storyCardSizes() : "",
  };
}
