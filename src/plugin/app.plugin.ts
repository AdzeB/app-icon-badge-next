import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { ConfigPlugin } from '@expo/config-plugins';
import { z } from 'zod';

import type { AppIconBadgeConfig } from '../../types';
import {
  pluginOptionsSchema,
  type ResolvedBadge,
  type ResolvedPluginOptions,
} from '../core/validation';
import { readCache, isCacheHit } from '../core/cache';
import { resolveFile, sha256 } from '../core/utils';
import type { GenerateJob, GeneratePayload } from './payload';

const DST_DIR = '.expo/app-icon-badge';

type ExpoConfigLike = Parameters<ConfigPlugin>[0];

/**
 * One badgeable icon slot in the Expo config: where to read the source path
 * and where to write the rewritten path. Adding a new slot (e.g. Android
 * monochrome) is one more entry.
 */
type IconTarget = {
  destination: string;
  badges: ResolvedBadge[];
  adaptive?: boolean;
  get: (config: ExpoConfigLike) => string | undefined;
  set: (config: ExpoConfigLike, destination: string) => void;
};

// `ios.icon` may be a string or a per-appearance object ({ light, dark,
// tinted }); @expo/config-types still types it as `string`. The object shape
// comes from user config (external input), so it is validated with zod.
const iosIconObjectSchema = z
  .object({
    light: z.string().optional(),
    dark: z.string().optional(),
    tinted: z.string().optional(),
  })
  .catchall(z.unknown());

type IosIconObject = z.infer<typeof iosIconObjectSchema>;

function iosIconObject(config: ExpoConfigLike): IosIconObject | undefined {
  const icon: unknown = config.ios?.icon;
  if (!icon || typeof icon !== 'object') return undefined;
  const parsed = iosIconObjectSchema.safeParse(icon);
  return parsed.success ? parsed.data : undefined;
}

function setIosIcon(config: ExpoConfigLike, icon: string | IosIconObject): void {
  // @expo/config-types lags the runtime contract: object icons are valid on
  // SDK 52+, so the assignment needs one widening cast at this boundary.
  const iosWithIcon = { ...config.ios, icon } as ExpoConfigLike['ios'];
  config.ios = iosWithIcon;
}

function debugLog(enabled: boolean, payload: Record<string, unknown>): void {
  if (!enabled) return;
  process.stdout.write(`[app-icon-badge-next:plugin] ${JSON.stringify(payload)}\n`);
}

function iconTargets(options: ResolvedPluginOptions): IconTarget[] {
  const shared = options.badges ?? [];
  const ios = options.ios.badges ?? shared;
  const android = options.android.badges ?? shared;

  // Setters replace nested objects instead of mutating them: the evaluated
  // config shares `android`/`ios` object references with the raw app.json
  // config, and Expo CLI serializes the raw config back to disk when it
  // persists modifications (e.g. a derived bundleIdentifier). In-place
  // mutation would leak generated paths into the user's app.json.
  return [
    {
      destination: `${DST_DIR}/icon.png`,
      badges: shared,
      get: (c) => (typeof c.icon === 'string' ? c.icon : undefined),
      set: (c, destination) => {
        c.icon = destination;
      },
    },
    {
      destination: `${DST_DIR}/android-icon.png`,
      badges: android,
      get: (c) => (typeof c.android?.icon === 'string' ? c.android.icon : undefined),
      set: (c, destination) => {
        c.android = { ...c.android, icon: destination };
      },
    },
    {
      destination: `${DST_DIR}/android-adaptive-foreground.png`,
      badges: android,
      adaptive: true,
      get: (c) =>
        typeof c.android?.adaptiveIcon?.foregroundImage === 'string'
          ? c.android.adaptiveIcon.foregroundImage
          : undefined,
      set: (c, destination) => {
        c.android = {
          ...c.android,
          adaptiveIcon: { ...c.android?.adaptiveIcon, foregroundImage: destination },
        };
      },
    },
    {
      destination: `${DST_DIR}/ios-icon.png`,
      badges: ios,
      get: (c) => (typeof c.ios?.icon === 'string' ? c.ios.icon : undefined),
      set: (c, destination) => {
        setIosIcon(c, destination);
      },
    },
    ...(['light', 'dark', 'tinted'] as const).map(
      (variant): IconTarget => ({
        destination: `${DST_DIR}/ios-icon-${variant}.png`,
        badges: ios,
        get: (c) => iosIconObject(c)?.[variant],
        set: (c, destination) => {
          setIosIcon(c, { ...iosIconObject(c), [variant]: destination });
        },
      })
    ),
  ];
}

/**
 * Runs the async image generation behind a synchronous boundary. Expo
 * evaluates config plugins synchronously and its own icon mods consume the
 * rewritten paths during prebuild, so the files must exist by the time this
 * function returns. Only reached on cache miss.
 */
function runGeneration(payload: GeneratePayload): void {
  const payloadPath = path.join(
    os.tmpdir(),
    `app-icon-badge-next-${process.pid}-${Date.now()}.json`
  );
  fs.writeFileSync(payloadPath, JSON.stringify(payload));
  try {
    execFileSync(process.execPath, [require.resolve('./generate.js'), payloadPath], {
      stdio: ['ignore', 'inherit', 'inherit'],
    });
  } finally {
    fs.rmSync(payloadPath, { force: true });
  }
}

/**
 * Synchronous config plugin. For each configured icon: rewrite the config
 * path to a fixed destination under `.expo/app-icon-badge`, and generate the
 * badged image immediately (before Expo's own icon mods read it).
 *
 * Idempotent by construction: Expo may re-apply plugins to an already
 * rewritten config, so sources already under the destination dir are skipped.
 */
const withIconBadge: ConfigPlugin<AppIconBadgeConfig> = (config, options = {}) => {
  const parsed = pluginOptionsSchema.parse(options);
  if (!parsed.enabled) return config;

  const projectRoot = config._internal?.projectRoot ?? process.cwd();
  const manifest = readCache(projectRoot);
  const jobs: GenerateJob[] = [];

  for (const target of iconTargets(parsed)) {
    if (target.badges.length === 0) continue;
    const source = target.get(config);
    if (!source) continue;
    if (source.startsWith(DST_DIR)) continue; // already rewritten by a previous application

    const sourceAbsolute = resolveFile(projectRoot, source);
    if (!fs.existsSync(sourceAbsolute)) {
      debugLog(parsed.debug, { event: 'missing-source', source });
      continue;
    }

    target.set(config, target.destination);

    const cachePayload = {
      badges: target.badges,
      isAdaptiveIcon: target.adaptive ?? false,
      adaptiveSafeMode: parsed.adaptiveSafeMode,
      safeZoneScale: parsed.android.safeZoneScale,
      source: sourceAbsolute,
    };
    const hash = sha256(
      Buffer.concat([fs.readFileSync(sourceAbsolute), Buffer.from(JSON.stringify(cachePayload))])
    );
    const destinationAbsolute = path.join(projectRoot, target.destination);

    if (
      parsed.cache &&
      isCacheHit(manifest, target.destination, hash) &&
      fs.existsSync(destinationAbsolute)
    ) {
      debugLog(parsed.debug, { event: 'cache-hit', destination: target.destination });
      continue;
    }

    jobs.push({
      icon: sourceAbsolute,
      dstPath: destinationAbsolute,
      destination: target.destination,
      hash,
      badges: target.badges,
      isAdaptiveIcon: target.adaptive ?? false,
    });
  }

  if (jobs.length > 0 && !parsed.dryRun) {
    runGeneration({
      projectRoot,
      cache: parsed.cache,
      debug: parsed.debug,
      adaptiveSafeMode: parsed.adaptiveSafeMode,
      safeZoneScale: parsed.android.safeZoneScale,
      jobs,
    });
  }

  debugLog(parsed.debug, {
    event: 'config-updated',
    generated: jobs.map((job) => job.destination),
    adaptiveSafeMode: parsed.adaptiveSafeMode,
    safeZoneScale: parsed.android.safeZoneScale,
    cache: parsed.cache,
    dryRun: parsed.dryRun,
  });

  return config;
};

export default withIconBadge;
