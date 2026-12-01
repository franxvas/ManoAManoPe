import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Platform, Pressable, TextInput, useColorScheme, View } from "react-native";

import { darkColors } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';

export function SearchBar({
  value,
  onChangeText,
  placeholder = "Buscar…",
  autoFocus = false,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);
  const isDark = useColorScheme() === "dark";
  return (
    <View
      className="h-14 flex-row items-center rounded-2xl border px-3"
      style={{
        backgroundColor: focused ? (isDark ? darkColors.surface : "#FFFFFF") : (isDark ? "#1E293B" : "#F1F2F5"),
        borderColor: focused ? colors.red : (isDark ? darkColors.border : "#E5E7EC"),
      }}
    >
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-white dark:bg-slate-700">
        <Ionicons name="search-outline" size={21} color={focused ? colors.red : (isDark ? darkColors.navy : colors.navy)} />
      </View>
      <TextInput
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="ml-2 flex-1 font-sans text-[15px] text-ink dark:text-slate-100"
        style={Platform.OS === "web" ? ({ outlineStyle: "none", outlineWidth: 0 } as never) : undefined}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={isDark ? darkColors.muted : colors.muted}
        returnKeyType="search"
        accessibilityLabel="Buscar publicaciones"
      />
      {value.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Limpiar búsqueda"
          onPress={() => onChangeText("")}
          className="h-10 w-10 items-center justify-center"
        >
          <Ionicons name="close-circle" size={20} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}
