import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(
  readFileSync(new URL("assets/cards/manifest.json", root), "utf8"),
);
const outDir = new URL("assets/cards/", root);
const aspect = 3 / 2;
const widths = [480, 800, 1200];
const variantMax = 140_000;
const masterMax = 200_000;

mkdirSync(outDir, { recursive: true });

import sharp from "sharp";

function cropBox(width, height, focusX, focusY, zoom) {
  const scale = Math.max(1, zoom || 1);
  let cropW;
  let cropH;
  if (width / height > aspect) {
    cropH = height / scale;
    cropW = cropH * aspect;
  } else {
    cropW = width / scale;
    cropH = cropW / aspect;
  }
  cropW = Math.max(1, Math.min(width, Math.round(cropW)));
  cropH = Math.max(1, Math.min(height, Math.round(cropH)));
  const left = Math.max(
    0,
    Math.min(width - cropW, Math.round(focusX * width - cropW / 2)),
  );
  const top = Math.max(
    0,
    Math.min(height - cropH, Math.round(focusY * height - cropH / 2)),
  );
  return { left, top, width: cropW, height: cropH };
}

async function webpUnder(pipeline, width, height, maxBytes, quality) {
  let q = quality;
  let buffer = await pipeline
    .clone()
    .resize(width, height, { fit: "fill" })
    .webp({ quality: q, effort: 5 })
    .toBuffer();
  while (buffer.length > maxBytes && q > 50) {
    q -= 5;
    buffer = await pipeline
      .clone()
      .resize(width, height, { fit: "fill" })
      .webp({ quality: q, effort: 5 })
      .toBuffer();
  }
  if (buffer.length > maxBytes)
    throw new Error(`${width}px WebP is ${buffer.length} bytes`);
  return { buffer, quality: q };
}

for (const [key, entry] of Object.entries(manifest)) {
  const source = fileURLToPath(new URL(entry.source, root));
  const image = sharp(source);
  const meta = await image.metadata();
  if (!meta.width || !meta.height)
    throw new Error(`Could not read ${entry.source}`);
  const box = cropBox(
    meta.width,
    meta.height,
    entry.focus?.[0] ?? 0.5,
    entry.focus?.[1] ?? 0.5,
    entry.zoom,
  );
  const cropped = image.extract(box);

  for (const width of widths) {
    const height = Math.round(width / aspect);
    const encoded = await webpUnder(cropped, width, height, variantMax, 76);
    writeFileSync(new URL(`${key}-${width}.webp`, outDir), encoded.buffer);
    console.log(
      `${key}-${width}.webp ${encoded.buffer.length} bytes q${encoded.quality}`,
    );
  }

  const master = await webpUnder(
    cropped,
    1200,
    Math.round(1200 / aspect),
    masterMax,
    82,
  );
  writeFileSync(new URL(`${key}.webp`, outDir), master.buffer);
  console.log(
    `${key}.webp ${master.buffer.length} bytes q${master.quality} crop ${box.width}x${box.height}`,
  );
}

console.log(
  `Built ${Object.keys(manifest).length} story card sets (${widths.join(", ")}w).`,
);
