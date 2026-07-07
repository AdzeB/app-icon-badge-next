import fs from 'node:fs';
import path from 'node:path';

import colorConvert from 'color-convert';
import DeltaE from 'delta-e';
import Jimp from 'jimp';

import { getFontPath } from './fonts';
import { withLetterSpacing } from './utils';
import type { ResolvedBadge } from './validation';

/** Recolor near-`from` pixels (ΔE00 <= 2.3) to `to`, preserving alpha. */
function replaceColor(image: Jimp, from: string, to: string): void {
  const fromColor = colorConvert.hex.lab(from);
  const toColor = colorConvert.hex.rgb(to);
  image.scan(0, 0, image.bitmap.width, image.bitmap.height, (_x, _y, idx) => {
    if (image.bitmap.data[idx + 3] === 0) return;
    const currentLABColor = colorConvert.rgb.lab([
      image.bitmap.data[idx],
      image.bitmap.data[idx + 1],
      image.bitmap.data[idx + 2],
    ]);
    const delta = DeltaE.getDeltaE00(
      { L: currentLABColor[0], A: currentLABColor[1], B: currentLABColor[2] },
      { L: fromColor[0], A: fromColor[1], B: fromColor[2] }
    );
    if (delta <= 2.3) {
      image.bitmap.data[idx] = toColor[0];
      image.bitmap.data[idx + 1] = toColor[1];
      image.bitmap.data[idx + 2] = toColor[2];
    }
  });
}

async function loadOverlay(overlayPath: string, background?: string): Promise<Jimp> {
  const overlay = await Jimp.read(overlayPath);
  if (background) {
    replaceColor(overlay, '#000000', background);
  }
  return overlay;
}

export async function createBadgeImage(badge: ResolvedBadge, isAdaptiveIcon: boolean): Promise<Jimp> {
  const variant = isAdaptiveIcon ? '-adaptive' : '';
  const overlayPath = path.resolve(__dirname, `./assets/${badge.type}-overlay${variant}.png`);
  if (!fs.existsSync(overlayPath)) {
    throw new Error(`Overlay not found: ${overlayPath}`);
  }

  const overlay = await loadOverlay(overlayPath, badge.background);
  const font = await Jimp.loadFont(
    getFontPath(isAdaptiveIcon, badge.color === 'black', badge.fontScale)
  );

  const text = withLetterSpacing(
    badge.type === 'banner' ? badge.text.toUpperCase() : badge.text,
    badge.letterSpacing
  );
  const padding = badge.padding;

  const base = overlay.clone();
  if (badge.opacity < 1) {
    base.opacity(badge.opacity);
  }

  if (badge.type === 'banner') {
    const bannerHeight = isAdaptiveIcon ? 310 : 180;
    const textContainer = new Jimp(overlay.bitmap.width, bannerHeight, 'transparent');
    const alignY = isAdaptiveIcon
      ? badge.position === 'top'
        ? Jimp.VERTICAL_ALIGN_BOTTOM
        : Jimp.VERTICAL_ALIGN_TOP
      : Jimp.VERTICAL_ALIGN_MIDDLE;

    textContainer.print(
      font,
      padding,
      0,
      { text, alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: alignY },
      overlay.bitmap.width - padding * 2,
      bannerHeight
    );

    const top = badge.position === 'top';
    base.flip(false, top);
    base.composite(textContainer, 0, top ? 0 : base.bitmap.height - bannerHeight);
    return base;
  }

  const ribbonHeight = isAdaptiveIcon ? 100 : 180;
  const translateBy = (isAdaptiveIcon ? 80 : 270) - padding;
  const textContainer = new Jimp(overlay.bitmap.width, ribbonHeight, 'transparent');
  textContainer.print(
    font,
    0,
    0,
    { text, alignmentX: Jimp.HORIZONTAL_ALIGN_CENTER, alignmentY: Jimp.VERTICAL_ALIGN_MIDDLE },
    overlay.bitmap.width,
    ribbonHeight
  );

  const left = badge.position === 'left';
  textContainer.rotate(left ? 45 : -45);

  const translateX = left ? -translateBy : translateBy;
  const textX = left ? translateX : overlay.bitmap.width - textContainer.bitmap.width + translateX;
  const textY = left ? translateX : -translateX;

  base.flip(left, false);
  base.composite(textContainer, textX, textY);
  return base;
}

export function applyAdaptiveSafeZone(badge: Jimp, safeZoneScale: number): Jimp {
  const canvas = new Jimp(badge.bitmap.width, badge.bitmap.height, 'transparent');
  const scaled = badge.resize(
    Math.round(badge.bitmap.width * safeZoneScale),
    Math.round(badge.bitmap.height * safeZoneScale)
  );
  const x = Math.round((canvas.bitmap.width - scaled.bitmap.width) / 2);
  const y = Math.round((canvas.bitmap.height - scaled.bitmap.height) / 2);
  canvas.composite(scaled, x, y);
  return canvas;
}
