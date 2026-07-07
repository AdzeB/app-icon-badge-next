#!/usr/bin/env node

import { Command } from 'commander';
import { ZodError } from 'zod';

import { version } from '../package.json';
import { badgeSchema } from './core/validation';
import { addBadge } from './index';

const program = new Command();

program
  .name('app-icon-badge-next')
  .description('Generate app icons with badges')
  .version(version);

program
  .command('add-badge')
  .argument('<iconPath>')
  .requiredOption('--text <text>', 'badge text')
  .requiredOption('--type <type>', 'badge type: banner | ribbon')
  .option('--position <position>', 'banner: top | bottom, ribbon: left | right')
  .option('--background <background>', 'badge background as #rrggbb')
  .option('--color <color>', 'badge text color: white | black', 'white')
  .option('--platform <platform>', 'target platform: ios | android | all', 'all')
  .option('--preview', 'write result to preview path', false)
  .option('--safe-zone', 'enable adaptive safe zone', false)
  .option('--scale <scale>', 'safe zone scale (0.4-1)', '0.72')
  .option('--dry-run', 'no file write', false)
  .option('--debug', 'debug logs', false)
  .action(async (iconPath: string, options) => {
    const badge = badgeSchema.parse({
      type: options.type,
      text: options.text,
      position: options.position,
      background: options.background,
      color: options.color,
    });
    const platform = options.platform as 'ios' | 'android' | 'all';

    if (platform === 'android' || platform === 'all') {
      await addBadge({
        icon: iconPath,
        dstPath: options.preview
          ? iconPath.replace(/\.(png|jpg|jpeg)$/i, '.android.preview.png')
          : undefined,
        badges: [badge],
        isAdaptiveIcon: true,
        adaptiveSafeMode: options.safeZone,
        safeZoneScale: Number(options.scale),
        dryRun: options.dryRun,
        debug: options.debug,
      });
    }

    if (platform === 'ios' || platform === 'all') {
      await addBadge({
        icon: iconPath,
        dstPath: options.preview
          ? iconPath.replace(/\.(png|jpg|jpeg)$/i, '.ios.preview.png')
          : undefined,
        badges: [badge],
        isAdaptiveIcon: false,
        dryRun: options.dryRun,
        debug: options.debug,
      });
    }
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  if (error instanceof ZodError) {
    for (const issue of error.issues) {
      console.error(`Invalid option ${issue.path.join('.') || 'value'}: ${issue.message}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exit(1);
});
