import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function sha256(value: Buffer | string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

export function resolveFile(projectRoot: string, maybeRelative: string): string {
  return path.isAbsolute(maybeRelative)
    ? maybeRelative
    : path.join(projectRoot, maybeRelative);
}

export function withLetterSpacing(input: string, spacing = 0): string {
  if (spacing <= 0) return input;
  const gap = ' '.repeat(Math.max(1, Math.round(spacing)));
  return input.split('').join(gap);
}
