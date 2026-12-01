import { useColorScheme } from "react-native";
import { Text, TextInput, View, type TextInputProps } from "react-native";

import { useThemeColors } from '@/hooks/use-theme-colors';

export function FormField({
  label,
  error,
  multiline,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const colors = useThemeColors();
  const isDark = useColorScheme() === "dark";
  return (
    <View className="mb-4">
      <Text className="mb-2 font-medium text-xs text-muted dark:text-slate-400">{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor={isDark ? "#94A3B8" : colors.muted}
        textAlignVertical={multiline ? "top" : "center"}
        accessibilityLabel={props.accessibilityLabel ?? label}
        className={`rounded-2xl border bg-white dark:bg-slate-800 dark:text-slate-100 px-4 font-sans text-[15px] text-ink ${multiline ? "min-h-28 py-4" : "h-12"} ${error ? "border-brand dark:border-rose-400" : "border-line dark:border-slate-700"}`}
      />
      {Boolean(error) && (
        <Text className="mt-1.5 font-sans text-xs text-brand dark:text-rose-400">{error}</Text>
      )}
    </View>
  );
}
