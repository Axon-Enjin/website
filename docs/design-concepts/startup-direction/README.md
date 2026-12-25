# Axon Enjin: startup direction concepts

> **Archived.** A record of earlier design work, kept for reference. Current rules: [DESIGN.md](../../../DESIGN.md) and [docs/grounding](../../../docs/grounding/).

Exploratory images generated with the built-in image generation tool. These are proposed visual directions, not implemented website screens or a complete homepage. Product UI, sample data, geometric mark, and working-session photography are illustrative. Replace with verified product screens, approved brand assets, and real team imagery before publication.

## Images and prompt direction

- `01-hero.png`: Warm-white, charcoal, and cobalt desktop hero. Sentence-case headline, "One system for every branch." Product preview with separate branch panels converging into one dashboard. Simple Product / Company / Contact navigation.
- `02-product.png`: Same visual system. A front-facing inventory interface occupies two-thirds of the section, alongside a workflow selector for inventory, people, and reports. Headline: "Your branches. A shared view."
- `03-team.png`: Editorial working-session photo with no identifiable founder portraits, paired with names and responsibilities. Headline: "Work directly with the builders."
- `04-contact.png`: A cobalt contact surface inside warm-white margins, white form panel, and headline: "What's getting harder to manage?"

## Proposed transition and morphing behavior

1. Hero to product: Branch panels move together, lose their slight rotation, and merge into the main dashboard. The dashboard scales into the walkthrough position. Limit this sequence to a short scroll distance; keep text readable and scrolling available.
2. Product workflows: Preserve the dashboard shell while the active indicator slides between choices. Animate compatible panel bounds and crossfade the contents between inventory, people, and reports. Clicking must work independently of scrolling.
3. Team: Reveal the photograph with a restrained clipping transition. Keep text stable and legible.
4. Contact: A cobalt accent expands into the contact surface as it enters view; reveal the form after the surface settles. Keep form controls stable during interaction.
5. Mobile and reduced motion: Use short fades or direct state changes in place of large transformations. Keep all information accessible without animation.

These still images show proposed resting states. An interactive prototype is needed to evaluate timing, continuity, scrolling, and actual morphing effects. The existing website has not been redesigned or replaced by this concept work.
