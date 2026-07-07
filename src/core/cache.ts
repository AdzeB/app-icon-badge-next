import fs from 'node:fs';
import path from 'node:path';

import { ensureDir } from './utils';

type CacheManifest = {
  version: string;
  entries: Record<string, string>;
};

const EMPTY: CacheManifest = { version: '1', entries: {} };

export function readCache(projectRoot: string): CacheManifest {
  const cachePath = path.join(projectRoot, '.expo', 'app-icon-badge', 'cache.json');
  try {
    return JSON.parse(fs.readFileSync(cachePath, 'utf8')) as CacheManifest;
  } catch {
    return EMPTY;
  }
}

export function writeCache(projectRoot: string, manifest: CacheManifest): void {
  const cachePath = path.join(projectRoot, '.expo', 'app-icon-badge', 'cache.json');
  ensureDir(path.dirname(cachePath));
  fs.writeFileSync(cachePath, JSON.stringify(manifest, null, 2));
}

export function isCacheHit(
  manifest: CacheManifest,
  destination: string,
  hash: string
): boolean {
  return manifest.entries[destination] === hash;
}

export function setCacheEntry(
  manifest: CacheManifest,
  destination: string,
  hash: string
): CacheManifest {
  return {
    ...manifest,
    entries: {
      ...manifest.entries,
      [destination]: hash,
    },
  };
}
