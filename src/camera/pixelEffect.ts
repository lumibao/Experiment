/**
 * Real pixel processing for the Pixel Camera (no CSS blur or overlays).
 *
 * 8-BIT: downsample to 160 px wide, reduce each channel to 4 levels (64 colours),
 *        ordered 4x4 Bayer dither, then scale up with nearest-neighbour (crisp blocks).
 * 16-BIT: downsample to 320 px wide, reduce each channel to 8 levels (512 colours),
 *        no dither, softer detail.
 * CLEAN: no pixelation, just a mirror-correct copy.
 */

export type CameraMode = "8bit" | "16bit" | "clean";

interface Preset {
  width: number;
  levels: number;
  dither: boolean;
  /** Output is scaled to this many pixels per source block. */
  scale: number;
}

export const PRESETS: Record<Exclude<CameraMode, "clean">, Preset> = {
  "8bit": { width: 160, levels: 4, dither: true, scale: 4 },
  "16bit": { width: 320, levels: 8, dither: false, scale: 2 },
};

const BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Quantizes RGB values in place. Exported for tests. */
export function posterize(data: Uint8ClampedArray, width: number, levels: number, dither: boolean) {
  const step = 255 / (levels - 1);
  for (let y = 0, i = 0; y < height(data, width); y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const t = dither ? (BAYER_4X4[((y & 3) << 2) | (x & 3)] / 16 - 0.5) * step : 0;
      data[i] = clamp255(Math.round((data[i] + t) / step) * step);
      data[i + 1] = clamp255(Math.round((data[i + 1] + t) / step) * step);
      data[i + 2] = clamp255(Math.round((data[i + 2] + t) / step) * step);
    }
  }
}

function height(data: Uint8ClampedArray, width: number) {
  return data.length / 4 / width;
}

function clamp255(v: number) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export interface RenderInput {
  source: CanvasImageSource;
  sourceWidth: number;
  sourceHeight: number;
  /** Mirror horizontally (front camera preview and saved image match). */
  mirror: boolean;
}

/**
 * Renders the chosen effect into `out`. `out` is resized to fit the result.
 * `maxOutputWidth` caps the output width for the live preview.
 */
export function renderCameraEffect(
  input: RenderInput,
  mode: CameraMode,
  out: HTMLCanvasElement,
  maxOutputWidth: number
) {
  const { source, sourceWidth: sw, sourceHeight: sh, mirror } = input;
  if (sw <= 0 || sh <= 0) return;
  const aspect = sh / sw;

  if (mode === "clean") {
    const w = Math.min(sw, maxOutputWidth);
    const h = Math.round(w * aspect);
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    ctx.save();
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, w, h);
    ctx.restore();
    return;
  }

  const preset = PRESETS[mode];
  const smallW = preset.width;
  const smallH = Math.max(1, Math.round(smallW * aspect));

  // 1. Downsample into a small canvas (the averaging of the smoothing does the pixel reduction).
  const small = document.createElement("canvas");
  small.width = smallW;
  small.height = smallH;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  if (!sctx) return;
  sctx.save();
  if (mirror) {
    sctx.translate(smallW, 0);
    sctx.scale(-1, 1);
  }
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = "medium";
  sctx.drawImage(source, 0, 0, smallW, smallH);
  sctx.restore();

  // 2. Quantize the colours (with ordered dither for 8-bit).
  const image = sctx.getImageData(0, 0, smallW, smallH);
  posterize(image.data, smallW, preset.levels, preset.dither);
  sctx.putImageData(image, 0, 0);

  // 3. Scale up with nearest-neighbour so every block stays crisp.
  const outScale = Math.max(1, Math.min(preset.scale, Math.floor(maxOutputWidth / smallW)));
  out.width = smallW * outScale;
  out.height = smallH * outScale;
  const octx = out.getContext("2d");
  if (!octx) return;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(small, 0, 0, out.width, out.height);
}
