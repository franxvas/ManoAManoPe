import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

/**
 * Muestra 5 estrellas con relleno proporcional exacto según el promedio (ej. 2.5 = 2.5 estrellas, 4.2 = 4.2 estrellas).
 */
export function StarRating({
  rating,
  size = 16,
  showValue = false,
  count,
  single = false,
}: {
  rating: number;
  size?: number;
  showValue?: boolean;
  count?: number;
  single?: boolean;
}) {
  const colors = useThemeColors();
  const clamped = Math.max(0, Math.min(5, Number.isFinite(rating) ? rating : 0));
  const stars = single ? [clamped / 5] : [1, 2, 3, 4, 5].map((i) => Math.max(0, Math.min(1, clamped - (i - 1))));

  return (
    <View className="flex-row items-center">
      <View className="flex-row items-center gap-0.5" accessibilityLabel={`Calificación ${clamped.toFixed(1)} de 5`}>
        {stars.map((fill, index) => (
          <View key={index} style={{ width: size, height: size, position: 'relative' }}>
            <Ionicons name="star" size={size} color="#CBD5E1" />
            {fill > 0 && (
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: size * fill,
                  height: size,
                  overflow: 'hidden',
                }}
              >
                <Ionicons name="star" size={size} color={colors.rating} />
              </View>
            )}
          </View>
        ))}
      </View>
      {showValue && (
        <Text className="ml-1.5 font-medium text-xs text-ink dark:text-slate-200">
          {clamped > 0 ? clamped.toFixed(1) : '0.0'}
          {count != null ? ` (${count})` : ''}
        </Text>
      )}
    </View>
  );
}
