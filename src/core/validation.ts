import { z } from 'zod';

import type { AddBadgeParams, AppIconBadgeConfig, Badge } from '../../types';

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

// Defaults for every badge/option live in these schemas — nowhere else.
const baseBadge = {
  text: z.string().min(1),
  color: z.enum(['white', 'black']).default('white'),
  background: hexColor.optional(),
  fontScale: z.number().min(0.5).max(2).default(1),
  letterSpacing: z.number().min(0).max(10).default(0),
  padding: z.number().min(0).max(120).default(0),
  opacity: z.number().min(0).max(1).default(1),
};

const banner = z.object({
  type: z.literal('banner'),
  position: z.enum(['top', 'bottom']).default('bottom'),
  ...baseBadge,
});

const ribbon = z.object({
  type: z.literal('ribbon'),
  position: z.enum(['left', 'right']).default('right'),
  ...baseBadge,
});

export const badgeSchema = z.discriminatedUnion('type', [banner, ribbon]);

export const addBadgeParamsSchema = z.object({
  icon: z.string().min(1),
  dstPath: z.string().optional(),
  badges: z.array(badgeSchema).min(1),
  isAdaptiveIcon: z.boolean().default(false),
  adaptiveSafeMode: z.boolean().default(true),
  safeZoneScale: z.number().min(0.4).max(1).default(0.72),
  debug: z.boolean().default(false),
  dryRun: z.boolean().default(false),
});

export const pluginOptionsSchema = z.object({
  enabled: z.boolean().default(true),
  badges: z.array(badgeSchema).optional(),
  ios: z.object({ badges: z.array(badgeSchema).optional() }).default({}),
  android: z
    .object({
      badges: z.array(badgeSchema).optional(),
      safeZoneScale: z.number().min(0.4).max(1).default(0.72),
    })
    .default({}),
  adaptiveSafeMode: z.boolean().default(true),
  cache: z.boolean().default(true),
  debug: z.boolean().default(false),
  dryRun: z.boolean().default(false),
});

/** Badge with all defaults applied — what the render pipeline consumes. */
export type ResolvedBadge = z.output<typeof badgeSchema>;
export type ResolvedAddBadgeParams = z.output<typeof addBadgeParamsSchema>;
export type ResolvedPluginOptions = z.output<typeof pluginOptionsSchema>;

// Compile-time proof that the schema *inputs* match the hand-written public
// types in /types.ts (shipped dependency-free). Drift here is a build error.
type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
type _BadgeInMatches = Equal<z.input<typeof badgeSchema>, Badge>;
type _ParamsInMatches = Equal<z.input<typeof addBadgeParamsSchema>, AddBadgeParams>;
type _PluginInMatches = Equal<z.input<typeof pluginOptionsSchema>, AppIconBadgeConfig>;
const _typeChecks: [_BadgeInMatches, _ParamsInMatches, _PluginInMatches] = [true, true, true];
void _typeChecks;
