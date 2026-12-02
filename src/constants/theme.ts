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

export const themeColors = {
  light: {
    ...colors,
    success: '#15803D',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    soft: '#F1F5F9',
    primary: '#1E293B',
    danger: '#B91C1C',
  },
  dark: {
    ...colors,
    navy: '#E2E8F0',
    background: '#0F172A',
    surface: '#1E293B',
    surfaceElevated: '#334155',
    soft: '#334155',
    primary: '#1E293B',
    text: '#F8FAFC',
    muted: '#94A3B8',
    border: '#475569',
    success: '#34D399',
    danger: '#FDA4AF',
  },
} as const;

export type ThemeColors = { [Key in keyof typeof themeColors.light]: string };

export function useAppTheme() {
  const isDark = useColorScheme() === 'dark';
  return { ...(isDark ? themeColors.dark : themeColors.light), isDark };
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