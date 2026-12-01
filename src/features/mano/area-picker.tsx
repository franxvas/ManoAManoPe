import { useThemeColors } from '@/hooks/use-theme-colors';
import { Pressable, Text, View } from 'react-native';
import { useDeviceLocation } from '@/features/location/location-provider';
import { approximateArea, type ApproximateArea } from './area';
export function AreaPicker({
  value,
  onChange,
}: {
  value: ApproximateArea | null;
  onChange: (area: ApproximateArea | null) => void;
}) {
  const theme = useThemeColors();
  const { requestLocation, isLocating, error } = useDeviceLocation();
  return (
    <View style={{ marginVertical: 12 }}>
      <Text className="text-ink" style={{ color: theme.muted }}>
        Comparte una zona aproximada para encontrar solicitudes cercanas. No se
        publica tu dirección exacta.
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={isLocating}
        onPress={() => {
          void requestLocation().then((area) => {
            if (area) onChange(approximateArea(area));
          });
        }}
        style={{
          padding: 12,
          backgroundColor: theme.soft,
          borderRadius: 10,
          marginTop: 8,
        }}
      >
        <Text className="text-ink" style={{ color: theme.navy }}>
          {isLocating
            ? 'Obteniendo zona…'
            : value
              ? 'Actualizar zona aproximada'
              : 'Usar mi zona aproximada'}
        </Text>
      </Pressable>
      {value && (
        <Pressable accessibilityRole="button" onPress={() => onChange(null)}>
          <Text className="text-ink" style={{ padding: 8, color: theme.danger }}>
            Quitar ubicación compartida
          </Text>
        </Pressable>
      )}
      {!!error && (
        <Text className="text-ink" accessibilityRole="alert" style={{ color: theme.danger }}>
          {error} Puedes seguir buscando por ciudad.
        </Text>
      )}
    </View>
  );
}
export function NearbyFilter({
  origin,
  onOrigin,
  radius,
  onRadius,
}: {
  origin: ApproximateArea | null;
  onOrigin: (v: ApproximateArea | null) => void;
  radius: number | null;
  onRadius: (v: number | null) => void;
}) {
  const theme = useThemeColors();
  return (
    <View>
      <AreaPicker
        value={origin}
        onChange={(v) => {
          onOrigin(v);
          if (!v) onRadius(null);
        }}
      />
      {origin && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[null, 5, 10, 25, 50].map((km) => (
            <Pressable
              key={String(km)}
              accessibilityRole="button"
              onPress={() => onRadius(km)}
              style={{
                padding: 10,
                borderRadius: 10,
                backgroundColor: radius === km ? '#0b2d5d' : theme.soft,
              }}
            >
              <Text className="text-ink" style={{ color: radius === km ? 'white' : theme.navy }}>
                {km == null ? 'Todas las zonas' : `${km} km aprox.`}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
