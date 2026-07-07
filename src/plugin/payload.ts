import type { ResolvedBadge } from '../core/validation';

/** One icon to generate: absolute paths plus the precomputed cache hash. */
export type GenerateJob = {
  icon: string;
  dstPath: string;
  /** Project-relative destination — the cache manifest key. */
  destination: string;
  hash: string;
  badges: ResolvedBadge[];
  isAdaptiveIcon: boolean;
};

/** JSON contract between the plugin and the generate.js worker. */
export type GeneratePayload = {
  projectRoot: string;
  cache: boolean;
  debug: boolean;
  adaptiveSafeMode: boolean;
  safeZoneScale: number;
  jobs: GenerateJob[];
};
