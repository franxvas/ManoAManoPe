import { useColorScheme } from 'react-native';

export const colors = {
  navy: '#1E293B',
  red: '#E11D48',
  background: '#FAFAFA',
  white: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  success: '#1FA66A',
  rating: '#F4B400',
} as const;

export const darkColors = {
  navy: '#93C5FD',
  red: '#F87171',
  background: '#0F172A',
  surface: '#1E293B',
  surfaceElevated: '#273549',
  white: '#FFFFFF',
  text: '#F8FAFC',
  muted: '#94A3B8',
  border: '#334155',
  success: '#34D399',
  rating: '#FBBF24',
} as const;

export type AppThemeTokens = {
  isDark: boolean;
  navy: string;
  red: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  muted: string;
  border: string;
  success: string;
  rating: string;
};

export function getThemeTokens(isDark: boolean): AppThemeTokens {
  if (isDark) {
    return {
      isDark: true,
      navy: darkColors.navy,
      red: darkColors.red,
      background: darkColors.background,
      surface: darkColors.surface,
      surfaceElevated: darkColors.surfaceElevated,
      text: darkColors.text,
      muted: darkColors.muted,
      border: darkColors.border,
      success: darkColors.success,
      rating: darkColors.rating,
    };
  }

  return {
    isDark: false,
    navy: colors.navy,
    red: colors.red,
    background: colors.background,
    surface: colors.white,
    surfaceElevated: colors.background,
    text: colors.text,
    muted: colors.muted,
    border: colors.border,
    success: colors.success,
    rating: colors.rating,
  };
}

export function useAppTheme(): AppThemeTokens {
  const scheme = useColorScheme();
  return getThemeTokens(scheme === 'dark');
}

export const listingLabels = {
  product: 'Producto',
  service: 'Servicio',
  promotion: 'Promoción',
  need: 'Necesidad',
} as const;

export const listingColors = {
  product: { foreground: '#234B70', background: '#EAF1F8' },
  service: { foreground: '#086B58', background: '#E7F5EF' },
  promotion: { foreground: '#B9152A', background: '#FFF0F2' },
  need: { foreground: '#895211', background: '#FFF4DB' },
} as const;