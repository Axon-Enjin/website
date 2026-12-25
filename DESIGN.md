# Living network

The current design of `axonenjin.com`. Mockups and earlier versions are archived in `docs/design-concepts/`; where they differ from this file, this file wins.

## Tokens
- Background `#04060d`; surface `#0a1424`; primary `#2e6fff`; button fill `#245bd7`, with `#1e65ff` in the header and hero; signal `#56c8ff`; text `#cfe3ff`; muted `#9bafca`; rules `#223247`; headings white.
- Self-hosted WOFF2 fonts: DM Sans variable for text and the wordmark, Instrument Serif italic for emphasis.
- Content is at most 80rem wide, with 20px side margins on phones. Buttons are pills.

## Identity
Use the angular cobalt mark in `assets/axon-mark.svg` with DM Sans 800 uppercase AXON ENJIN. Do not bring back Anton, the JamjanNP fallback or the organic nerve logo. Nerve imagery belongs in the page artwork. Do not list people or job titles on the homepage.

## Sections
- **Hero:** a nerve bundle branches across the full screen. A short intro traces it (2.8 seconds on desktop, 2 on phones) on every load at the top of the page. Skip, scrolling or keyboard navigation ends it. Links to a section, Motion off and reduced motion bypass it. If anything fails, the normal hero shows.
- **Purpose (manifesto):** pins to the screen while scrolling reveals its words and traces the artwork. Scrolling back reverses it. It has no motion of its own. Keep it to text and artwork: no labels, numbers or captions.
- **Business model, Ventures, Articles:** quiet sections. Each story appears once on the homepage.
- **Company:** leaves space below for the contact artwork, at least 80px clear.
- **Contact:** nerve artwork reaches up into the company section, behind the content, and never blocks taps.
- **Background:** faint lines and dots in the outer gutters only (`assets/surfaces.css`). Keep the center clear.
- No section numbers or breadcrumbs anywhere.

## Motion
- One shared scheduler in `src/runtime/site.js` drives the hero, manifesto and contact scenes. It sleeps when they are offscreen or the tab is hidden. Do not add another animation loop or library.
- The hero sway uses a small WebGL pass (`src/runtime/hero-motion.js`). Without WebGL the still image shows.
- The Motion button saves its setting. Motion off and reduced motion show every section complete and still, and turn off smooth scrolling.
- Smooth scrolling starts only after a click. During page load it makes iPhone Safari overshoot linked sections.

## Phones
- The header, headline and buttons share the same 20px margin, and must fit at 320px.
- The Motion button sits at the bottom of the hero and scrolls away. It must not float over text.
- Main links and buttons are at least 44px tall. No text is under 12px.

## Accessibility
Content is readable without JavaScript. Every control works by keyboard with visible focus. Closing a dialog returns focus to where it was opened.

## Content
No invented metrics, clients or prices. Label illustrative images. Ventures stays secondary.
