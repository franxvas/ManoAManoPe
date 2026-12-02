import { useColorScheme } from 'react-native';
import { themeColors } from '@/constants/theme';

export function useThemeColors() {
  return themeColors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
