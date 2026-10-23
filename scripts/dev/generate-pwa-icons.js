#!/usr/bin/env node
/**
 * Generates the PWA icons in public/icons/ from public/favicon.png (the round "C" logo).
 *
 * Usage: node scripts/dev/generate-pwa-icons.js
 *
 * Output:
 *   icon-192.png, icon-512.png            purpose "any"       (logo on transparent background)
 *   icon-maskable-512.png                 purpose "maskable"  (full-bleed brand colour, logo inside the safe zone)
 *   apple-touch-icon.png (180x180)        iOS home screen     (opaque, iOS rounds the corners itself)
 */
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "public", "favicon.png");
const OUT = path.join(ROOT, "public", "icons");

async function main() {
  fs.mkdirSync(OUT, { recursive: true });

  // Crop the empty margin around the round logo.
  const trimmed = await sharp(SRC).trim().png().toBuffer();
  const { width, height } = await sharp(trimmed).metadata();
  const side = Math.min(width, height);

  // Brand colour = a pixel well inside the circle, to the left of the letter.
  const probe = await sharp(trimmed)
    .extract({ left: Math.round(side * 0.1), top: Math.round(side * 0.5), width: 1, height: 1 })
    .raw()
    .toBuffer();
  const brand = { r: probe[0], g: probe[1], b: probe[2], alpha: 1 };

  const logoAt = (size) => sharp(trimmed).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();

  // purpose "any": logo fills ~92% of the canvas, transparent corners.
  for (const size of [192, 512]) {
    const inner = Math.round(size * 0.92);
    const pad = Math.floor((size - inner) / 2);
    await sharp(await logoAt(inner))
      .extend({ top: pad, bottom: size - inner - pad, left: pad, right: size - inner - pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(OUT, `icon-${size}.png`));
  }

  // purpose "maskable" / apple: opaque brand-colour square, logo within the central 70% (safe zone is the inner 80% circle).
  async function opaque(size, logoRatio, file) {
    const inner = Math.round(size * logoRatio);
    const pad = Math.floor((size - inner) / 2);
    await sharp({ create: { width: size, height: size, channels: 4, background: brand } })
      .composite([{ input: await logoAt(inner), left: pad, top: pad }])
      .png()
      .toFile(path.join(OUT, file));
  }
  await opaque(512, 0.7, "icon-maskable-512.png");
  await opaque(180, 0.78, "apple-touch-icon.png");

  console.log(`PWA icons written to ${path.relative(ROOT, OUT)} (brand colour rgb(${brand.r}, ${brand.g}, ${brand.b}))`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
