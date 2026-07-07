import fs from 'node:fs';
import path from 'node:path';

import Jimp from 'jimp';

import type { AddBadgeParams } from '../types';
import { addBadgeParamsSchema } from './core/validation';
import { createBadgeImage, applyAdaptiveSafeZone } from './core/render';

function getResultPath(icon: string): string {
  const parts = icon.split('.');
  parts.splice(parts.length - 1, 0, 'result');
  return parts.join('.');
}

function logDebug(debug: boolean, payload: Record<string, unknown>): void {
  if (!debug) return;
  process.stdout.write(`[app-icon-badge-next] ${JSON.stringify(payload)}\n`);
}

export async function addBadge(input: AddBadgeParams): Promise<string> {
  const parsed = addBadgeParamsSchema.parse(input);
  const sourcePath = path.resolve(parsed.icon);
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Icon does not exist: ${sourcePath}`);
  }

  const destination = path.resolve(parsed.dstPath ?? getResultPath(parsed.icon));

  logDebug(parsed.debug, {
    icon: sourcePath,
    dstPath: destination,
    isAdaptiveIcon: parsed.isAdaptiveIcon,
    adaptiveSafeMode: parsed.adaptiveSafeMode,
    safeZoneScale: parsed.safeZoneScale,
    badgeCount: parsed.badges.length,
  });

  if (parsed.dryRun) {
    return destination;
  }

  const image = await Jimp.read(sourcePath);
  for (const badge of parsed.badges) {
    const badgeImage = await createBadgeImage(badge, parsed.isAdaptiveIcon);
    const finalBadge =
      parsed.isAdaptiveIcon && parsed.adaptiveSafeMode
        ? applyAdaptiveSafeZone(badgeImage, parsed.safeZoneScale)
        : badgeImage;
    image.composite(finalBadge, 0, 0);
  }

  fs.mkdirSync(path.dirname(destination), { recursive: true });
  await image.writeAsync(destination);
  return destination;
}

export type {
  AddBadgeParams,
  AppIconBadgeConfig,
  Badge,
  BannerBadge,
  RibbonBadge,
} from '../types';
