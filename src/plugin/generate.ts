// Internal worker for the config plugin. Expo evaluates config plugins
// synchronously, but image generation is async — the plugin spawns this
// script with execFileSync to bridge the two. Not part of the public API.
import fs from 'node:fs';

import { addBadge } from '../index';
import { readCache, writeCache, setCacheEntry } from '../core/cache';
import type { GeneratePayload } from './payload';

async function main(): Promise<void> {
  const payload = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) as GeneratePayload;
  let manifest = readCache(payload.projectRoot);

  for (const job of payload.jobs) {
    await addBadge({
      icon: job.icon,
      dstPath: job.dstPath,
      badges: job.badges,
      isAdaptiveIcon: job.isAdaptiveIcon,
      adaptiveSafeMode: payload.adaptiveSafeMode,
      safeZoneScale: payload.safeZoneScale,
      debug: payload.debug,
    });
    manifest = setCacheEntry(manifest, job.destination, job.hash);
  }

  if (payload.cache) {
    writeCache(payload.projectRoot, manifest);
  }
}

main().catch((error: unknown) => {
  console.error(
    `[app-icon-badge-next] ${error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
});
