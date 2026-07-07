import path from 'node:path';

export function getFontPath(isAdaptiveIcon: boolean, isBlack: boolean, scale = 1): string {
  const useLarge = scale >= 1 && !isAdaptiveIcon;
  const fontPrefix = useLarge ? '128' : '64';
  const color = isBlack ? 'black' : 'white';
  return path.resolve(__dirname, `./assets/fonts/open-sans-${fontPrefix}-${color}.fnt`);
}
