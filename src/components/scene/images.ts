/**
 * The scene's responsive images, shared by <Scene> (shows them) and
 * <ScenePreload> (preloads them), so the preloaded URL is the one the
 * browser actually picks.
 *
 * There are two pictures of the same scene: a wide one, and a tall one for
 * phones and portrait tablets (aspect ≤ 4:5).
 */
import { getImage } from "astro:assets";
import sharp from "sharp";
import art from "../../assets/desktop_version.png";
import artTall from "../../assets/mobile_version.png";

/** `sizes`: a picture covers the screen, so it is as wide as the screen, or wider when the height decides. */
const SIZES = { wide: "(min-aspect-ratio: 16/9) 100vw, 178vh", tall: "(min-aspect-ratio: 9/20) 100vw, 45vh" };

async function sources(src: typeof art, widths: number[], sizes: string) {
  const usable = widths.filter((w) => w <= src.width);
  if (!usable.includes(src.width)) usable.push(src.width);
  const [avif, webp] = await Promise.all([
    getImage({ src, widths: usable, format: "avif", quality: 55 }),
    getImage({ src, widths: usable, format: "webp", quality: 72 }),
  ]);
  return { avif: avif.srcSet.attribute, webp: webp.srcSet.attribute, sizes };
}

/** A tiny blurry copy of a picture, as a data URL inside the page: it stands in until the real one arrives. */
async function tiny(file: string) {
  const small = await sharp(`src/assets/${file}`).resize({ width: 48 }).webp({ quality: 45 }).toBuffer();
  return `data:image/webp;base64,${small.toString("base64")}`;
}

let cached: ReturnType<typeof build> | undefined;
async function build() {
  // the JPGs are for browsers without AVIF and WebP
  const jpg = (src: typeof art, width: number) => getImage({ src, width: Math.min(src.width, width), format: "jpg", quality: 78 });
  const [wide, tall, wideJpg, tallJpg, wideTiny, tallTiny] = await Promise.all([
    sources(art, [960, 1280, 1672, 2560, 3840], SIZES.wide),
    sources(artTall, [480, 720, 960, 1200, 1440], SIZES.tall),
    jpg(art, 1280),
    jpg(artTall, 960),
    tiny("desktop_version.png"),
    tiny("mobile_version.png"),
  ]);
  return { wide: { ...wide, jpg: wideJpg.src, tiny: wideTiny }, tall: { ...tall, jpg: tallJpg.src, tiny: tallTiny }, width: art.width, height: art.height };
}
export const getSceneImages = () => (cached ??= build());
