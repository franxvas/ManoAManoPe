import { useThemeColors } from '@/hooks/use-theme-colors';
import { Pressable, Text, TextInput, View } from 'react-native';

export function TaskEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const theme = useThemeColors();
  const rows = value
    ? value.split('\n').map((line) => {
        const [title, amount] = line.split('|');
        return {
          title: title ?? '',
          amount: amount?.trim().replace(/^S\/\s*/i, '') ?? '',
        };
      })
    : [{ title: '', amount: '' }];
  function update(index: number, field: 'title' | 'amount', text: string) {
    onChange(
      rows
        .map((row, i) => {
          const next =
            i === index ? { ...row, [field]: text.replace(/[\n|]/g, '') } : row;
          return `${next.title}|${next.amount}`;
        })
        .join('\n'),
    );
  }
  return (
    <View style={{ marginVertical: 12 }}>
      <Text className="text-ink" style={{ fontWeight: '700', color: theme.navy }}>
        Tareas del proyecto
      </Text>
      <Text className="text-ink" style={{ color: theme.muted, marginVertical: 6 }}>
        Cada tarea tendrá sus propias propuestas y una persona seleccionada.
      </Text>
      {rows.map((row, i) => (
        <View
          key={i}
          style={{
            padding: 12,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: 12,
            marginBottom: 10,
          }}
        >
          <Text className="text-ink">Tarea {i + 1}</Text>
          <TextInput placeholderTextColor={theme.muted} className="text-ink"
            accessibilityLabel={`Nombre de tarea ${i + 1}`}
            value={row.title}
            onChangeText={(text) => update(i, 'title', text)}
            placeholder="Ej. Fotografía"
            style={{ padding: 10, borderBottomWidth: 1, borderColor: theme.border }}
          />
          <TextInput placeholderTextColor={theme.muted} className="text-ink"
            accessibilityLabel={`Presupuesto de tarea ${i + 1}`}
            value={row.amount}
            onChangeText={(text) => update(i, 'amount', text)}
            placeholder="Presupuesto S/ (vacío: por cotizar)"
            keyboardType="decimal-pad"
            style={{ padding: 10 }}
          />
          {rows.length > 1 && (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                onChange(
                  rows
                    .filter((_, j) => j !== i)
                    .map((r) => `${r.title}|${r.amount}`)
                    .join('\n'),
                )
              }
            >
              <Text className="text-ink" style={{ color: theme.danger, padding: 8 }}>Quitar tarea</Text>
            </Pressable>
          )}
        </View>
      ))}
      {rows.length < 30 && (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            onChange(
              rows
                .map((r) => `${r.title}|${r.amount}`)
                .concat('|')
                .join('\n'),
            )
          }
        >
          <Text className="text-ink" style={{ color: theme.navy, fontWeight: '700', padding: 10 }}>
            + Añadir tarea
          </Text>
        </Pressable>
      )}
    </View>
  );
}
