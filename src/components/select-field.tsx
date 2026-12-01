import { useState } from "react";
import {
  Modal,
  Pressable,
  FlatList,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAppTheme } from "@/constants/theme";

export function SelectField({
  label,
  value,
  options,
  onChange,
  disabled = false,
  error,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
}) {
  const theme = useAppTheme();
  const [open, O] = useState(false),
    [search, S] = useState("");
  const filtered = options.filter((o) =>
    o.label
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .includes(
        search
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase(),
      ),
  );
  return (
    <View className="mb-4">
      <Text
        style={{ color: theme.text }}
        className="mb-2 font-medium text-sm"
      >
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${options.find((o) => o.value === value)?.label || value || "Seleccionar"}`}
        disabled={disabled}
        onPress={() => {
          S("");
          O(true);
        }}
        style={{
          borderRadius: 16,
          borderWidth: 1,
          borderColor: error ? theme.red : theme.border,
          backgroundColor: theme.surface,
          padding: 16,
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <Text style={{ color: theme.navy }}>
          {options.find((o) => o.value === value)?.label ||
            value ||
            "Seleccionar"}{" "}
          ▾
        </Text>
      </Pressable>
      {!!error && (
        <Text style={{ color: theme.red }} className="mt-1 text-xs">
          {error}
        </Text>
      )}
      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => O(false)}
      >
        <SafeAreaView
          style={{ flex: 1, backgroundColor: theme.background }}
        >
          <View className="flex-row items-center justify-between p-5">
            <Text
              style={{ color: theme.navy }}
              className="flex-1 font-display text-xl"
            >
              {label}
            </Text>
            <Pressable onPress={() => O(false)} accessibilityRole="button">
              <Text style={{ color: theme.red }} className="p-2">
                Cerrar
              </Text>
            </Pressable>
          </View>
          <TextInput
            accessibilityLabel={`Buscar ${label}`}
            value={search}
            onChangeText={S}
            placeholder="Buscar…"
            placeholderTextColor={theme.muted}
            style={{
              marginHorizontal: 20,
              marginBottom: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.border,
              backgroundColor: theme.surface,
              color: theme.text,
              padding: 16,
            }}
          />
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={filtered}
            keyExtractor={(o) => o.value}
            ListEmptyComponent={
              <Text style={{ color: theme.muted }} className="p-5">
                No hay opciones que coincidan.
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.value === value }}
                onPress={() => {
                  onChange(item.value);
                  O(false);
                }}
                style={{
                  marginHorizontal: 20,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.border,
                  padding: 16,
                }}
              >
                <Text
                  style={{
                    color: item.value === value ? theme.red : theme.navy,
                    fontWeight: item.value === value ? "500" : "400",
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}