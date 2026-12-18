import images from "../assets/home-images.json";

export function homeImage(name: keyof typeof images, sizes: string) {
  const widths = images[name];
  const path = (width: number) =>
    `/assets/home/${name.split(".")[0]}-${width}.webp`;
  const variants = widths.map((width) => `${path(width)} ${width}w`);
  const original = `/assets/${name}`;
  if (name.endsWith(".webp")) {
    variants.push(
      `${original} ${name === "business-signal.webp" ? 2172 : 1536}w`,
    );
  }
  return {
    src: name.endsWith(".webp") ? original : path(widths[widths.length - 1]),
    srcSet: variants.join(", "),
    sizes,
  };
}
