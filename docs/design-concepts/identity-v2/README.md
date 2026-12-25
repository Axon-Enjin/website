# Axon Enjin: logo and wordmark rework

> **Archived.** A record of earlier design work, kept for reference. Current rules: [DESIGN.md](../../../DESIGN.md) and [docs/grounding](../../../docs/grounding/).

Image concepts created with the built-in image generation tool using the brandkit skill. The user selected **01-geometric-exploration.png**: the angular cobalt A/junction symbol with the bold uppercase AXON ENJIN wordmark. The homepage now implements this direction using a reconstructed SVG mark and bold DM Sans lettering. Existing generated section images retain the older wordmark for provenance; they do not override the user's later selection.

- [Selected geometric identity](01-geometric-exploration.png): user-confirmed direction. Bold, natural-width uppercase wordmark with an angular A/junction symbol; cobalt/white primary lockup, monochrome and reverse applications. Preserve its geometry, proportions and lettering character when developing production assets.
- [Lighter alternative](02-refined-wordmark.png): unselected exploration with lighter natural-width uppercase lettering and a much smaller flat branching-path symbol, with light and dark header applications.
- [Axon nerve refinement](03-axon-nerve-wordmark.png): latest iteration following the user's request for a glimpse of nerve anatomy. The same refined lettering is paired with a slender curved stem and three reduced terminal branches. This evolves the geometric fork into a more organic axon reference while retaining monochrome scalability. Generated using the previous refinement as the edit target; exact edit instructions are in [the edit prompt](03-axon-nerve-prompt.txt).

The existing implementation references JamjanNP but lacks its font file, falling back to Anton. The selected direction replaces that tall condensed appearance with bold, natural-width neo-grotesk lettering. Generated lettering is a visual study, not an exact licensed font or a production vector master. A later implementation should source an appropriate font or develop custom outlines and verify small-size legibility; do not substitute a guessed font while claiming an exact match.

Retain the black/navy, cobalt and ice palette from Living network. Keep sculpture and atmospheric motion in website artwork rather than inside the logo. The selected geometric symbol must remain clear in monochrome; final stroke weight and spacing need vector-level refinement. The existing eight section mockups still show the previous wordmark and have not been regenerated in this pass. The organic nerve variant is not the selected logo; nerve imagery can continue in website artwork.

Exact prompts are saved in [prompts.json](prompts.json).
