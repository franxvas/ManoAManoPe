import type { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import { useColorScheme } from 'react-native';

export type SectionKey = 'donaciones' | 'adopciones' | 'eventos' | 'talleres';

export type SectionConfig = {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  darkColor: string;
  soft: string;
  softDarkBg: string;
  text: string;
  href: Href;
};

// Cada sección tiene su color para reconocerla rápido en toda la app.
export const sections: Record<SectionKey, SectionConfig> = {
  donaciones: {
    title: 'Donaciones',
    description: 'Regala lo que ya no usas o pide algo que te sirva.',
    icon: 'gift',
    color: '#D7192D',
    darkColor: '#FB7185',
    soft: 'bg-red-50',
    softDarkBg: '#3B141C',
    text: 'text-brand',
    href: '/comunidad/donaciones',
  },
  adopciones: {
    title: 'Adopciones',
    description: 'Animales que buscan un hogar responsable.',
    icon: 'paw',
    color: '#D97706',
    darkColor: '#FBBF24',
    soft: 'bg-amber-50',
    softDarkBg: '#3B280D',
    text: 'text-amber-700',
    href: '/comunidad/adopciones',
  },
  eventos: {
    title: 'Eventos y campañas',
    description: 'Ferias, limpiezas, campañas de salud y más.',
    icon: 'calendar',
    color: '#0B2D5D',
    darkColor: '#60A5FA',
    soft: 'bg-blue-50',
    softDarkBg: '#132746',
    text: 'text-navy',
    href: '/comunidad/eventos',
  },
  talleres: {
    title: 'Talleres',
    description: 'Aprende algo nuevo e inscríbete con tu cupo.',
    icon: 'school',
    color: '#1FA66A',
    darkColor: '#34D399',
    soft: 'bg-green-50',
    softDarkBg: '#113226',
    text: 'text-success',
    href: '/comunidad/talleres',
  },
};

export function getSectionAccentColor(section: SectionKey, isDark: boolean): string {
  return isDark ? sections[section].darkColor : sections[section].color;
}

export function useComunidadDark(): boolean {
  const scheme = useColorScheme();
  return scheme === 'dark';
}