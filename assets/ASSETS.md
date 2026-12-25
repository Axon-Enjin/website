# Asset provenance

- `assembly-network.png`: text-free, window-free background extracted from `docs/design-concepts/living-network/02-assembly.png` using the built-in image editor. The full-bleed incoming and outgoing nerve strands are independent from the live product window. Exact prompt: `assets/prompts/assembly-network.txt`, also embedded in the PNG.

- `hero-network.png`: text-free background extracted from `docs/design-concepts/living-network/01-hero.png` using the built-in image generation editor. The source composition is retained; all text, branding and controls are live HTML. The exact extraction prompt is embedded in the PNG metadata and recorded in `assets/prompts/hero-network.txt`.

- `axon-mark.svg`: hand-reconstructed two-path geometric symbol based on the user's selected `docs/design-concepts/identity-v2/01-geometric-exploration.png`. Lettering in the website is DM Sans 800, an approximation of the generated wordmark rather than an exact custom font master.
- `fonts/dm-sans.woff2`: Google Fonts DM Sans variable, downloaded from `https://raw.githubusercontent.com/google/fonts/main/ofl/dmsans/DMSans%5Bopsz,wght%5D.ttf`; OFL license included.
- `fonts/instrument-serif-italic.woff2`: Google Fonts Instrument Serif italic, downloaded from `https://fonts.gstatic.com/s/instrumentserif/v5/jizHRFtNs2ka5fXjeivQ4LroWlx-6zATiw.ttf`; OFL license included.
- `working-session.png`: generated with the built-in `image_gen.imagegen` tool. Illustrative anonymous hands, not real team documentation. Copied from `C:/Users/User/AppData/Roaming/orca/codex-runtime-home/home/generated_images/01a16ed1-77c8-7201-9481-d697750eee60/exec-466d665e-3ce8-4237-bf08-5400908827b2.png`.
- `cards/*.webp` uses supplied event photos from `tools/card-sources` for Why we started, Axial and KPMG, plus existing site artwork for Full Cup and the approved PH100 photo.
- `home/*.webp` contains responsive versions of the originals in `home-images.json`. Run `npm run images:build` to regenerate both sets.

Exact working-session prompt:

> Create a standalone photorealistic editorial website photograph, horizontal 3:2. Close overhead oblique view of anonymous hands collaborating at a practical worktable: one hand with a pen sketching a few simple branching workflow boxes on white paper, another near a dark laptop keyboard, a closed plain notebook in the back. NO faces, no identifiable people, no logos, no legible words or extra text, no watermarks. Dark almost-black room, controlled cool navy and cobalt-blue side lighting, realistic skin and materials, quiet grain-free photographic texture. Human, candid, precise, premium software studio atmosphere. Focus on hands, pen and paper; laptop screen outside crop. Avoid corporate-stock-photo staging, holograms, neon, cyberpunk, gradients, visible UI screenshots. Strong dark corners allow the image to blend into a near-black website, with detailed readable center. This is illustrative working-session photography, not a portrait of actual founders.
