import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import images from "../assets/home-images.json" with { type: "json" };

const assets = new URL("../assets/", import.meta.url);
await mkdir(new URL("home/", assets), { recursive: true });
for (const [name, widths] of Object.entries(images)) {
  const source = sharp(fileURLToPath(new URL(name, assets)));
  for (const width of widths) {
    const path = new URL(`home/${name.split(".")[0]}-${width}.webp`, assets);
    await source
      .clone()
      .resize(width)
      .webp({ quality: 83, effort: 5 })
      .toFile(fileURLToPath(path));
  }
}
