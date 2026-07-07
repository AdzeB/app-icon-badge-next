export type BadgeTextColor = 'white' | 'black';

export type BannerBadge = {
  type: 'banner';
  text: string;
  position?: 'top' | 'bottom';
  color?: BadgeTextColor;
  background?: string;
  fontScale?: number;
  letterSpacing?: number;
  padding?: number;
  opacity?: number;
};

export type RibbonBadge = {
  type: 'ribbon';
  text: string;
  position?: 'left' | 'right';
  color?: BadgeTextColor;
  background?: string;
  fontScale?: number;
  letterSpacing?: number;
  padding?: number;
  opacity?: number;
};

export type Badge = BannerBadge | RibbonBadge;

export type PlatformBadgeConfig = {
  badges?: Badge[];
};

export type AppIconBadgeConfig = {
  enabled?: boolean;
  badges?: Badge[];
  ios?: PlatformBadgeConfig;
  android?: PlatformBadgeConfig & {
    safeZoneScale?: number;
  };
  adaptiveSafeMode?: boolean;
  cache?: boolean;
  debug?: boolean;
  dryRun?: boolean;
};

export type AddBadgeParams = {
  icon: string;
  dstPath?: string;
  badges: Badge[];
  isAdaptiveIcon?: boolean;
  adaptiveSafeMode?: boolean;
  safeZoneScale?: number;
  debug?: boolean;
  dryRun?: boolean;
};
