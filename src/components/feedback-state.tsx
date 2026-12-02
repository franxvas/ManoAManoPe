import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColors } from '@/hooks/use-theme-colors';

export function LoadingState({ label = 'Cargando publicaciones…' }: { label?: string }) {
  const colors = useThemeColors();
  return <View accessibilityRole="progressbar" accessibilityLabel={label} className="items-center gap-3 py-10"><ActivityIndicator color={colors.red} /><Text className="font-sans text-sm text-muted">{label}</Text></View>;
}

export function OfflineNotice({ onRetry }: { onRetry?: () => void }) {
  const colors = useThemeColors();
  return <View accessibilityRole="alert" className="mx-4 my-3 flex-row items-center gap-3 rounded-2xl bg-amber-50 dark:bg-amber-950 p-3"><Ionicons name="cloud-offline-outline" size={21} color={colors.navy} /><Text className="flex-1 font-sans text-xs leading-5 text-ink">Sin conexión. Estás viendo publicaciones guardadas.</Text>{onRetry && <Pressable accessibilityRole="button" onPress={onRetry} className="min-h-11 justify-center px-2"><Text className="font-medium text-xs text-brand dark:text-rose-300">Reintentar</Text></Pressable>}</View>;
}
