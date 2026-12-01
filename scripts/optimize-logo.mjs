// Re-encode the DGMK brand assets: lossless-looking WebP + AVIF at 2x display size.
import sharp from "sharp";
import { statSync } from "node:fs";

const SRC = process.argv[2];
const OUT = "public/brand";
const crops = {
  // [left, top, width, height] in the 1962x802 source
  emblem: { box: { left: 0, top: 0, width: 735, height: 802 }, w: 360 },
  dgmk: { box: { left: 835, top: 30, width: 1127, height: 740 }, w: 720 },
  lockup: { box: null, w: 960 },
};
for (const [name, { box, w }] of Object.entries(crops)) {
  let img = sharp(SRC);
  if (box) img = img.extract(box);
  img = img.resize({ width: w, withoutEnlargement: true });
  await img.clone().webp({ quality: 92, effort: 6, smartSubsample: false, alphaQuality: 100 }).toFile(`${OUT}/${name}.webp`);
  await img.clone().avif({ quality: 70, effort: 6, chromaSubsampling: "4:4:4" }).toFile(`${OUT}/${name}.avif`);
  console.log(name, statSync(`${OUT}/${name}.webp`).size, "B webp", statSync(`${OUT}/${name}.avif`).size, "B avif");
}
// sample palette
const { data, info } = await sharp(SRC).flatten({ background: "#fff" }).raw().toBuffer({ resolveWithObject: true });
const px = (x, y) => { const i = (y * info.width + x) * info.channels; return "#" + [0,1,2].map(k => data[i+k].toString(16).padStart(2,"0")).join(""); };
console.log({ flagBlue: px(758, 120), flagYellow: px(758, 400), flagRed: px(758, 640), navy: px(1300, 540), green: px(1300, 440), basket: px(1100, 470), gold: px(380, 240) });
