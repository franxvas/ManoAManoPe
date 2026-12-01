import { Text, TextInput, View, type TextInputProps } from "react-native";

import { useAppTheme } from "@/constants/theme";

export function FormField({
  label,
  error,
  multiline,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const theme = useAppTheme();

  return (
    <View className="mb-4">
      <Text
        style={{ color: theme.muted }}
        className="mb-2 font-medium text-xs"
      >
        {label}
      </Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor={theme.muted}
        textAlignVertical={multiline ? "top" : "center"}
        accessibilityLabel={props.accessibilityLabel ?? label}
        style={{
          borderRadius: 16,
          borderWidth: 1,
          backgroundColor: theme.surface,
          borderColor: error ? theme.red : theme.border,
          color: theme.text,
          paddingHorizontal: 16,
          fontSize: 15,
          minHeight: multiline ? 112 : 48,
          paddingVertical: multiline ? 16 : 0,
        }}
      />
      {Boolean(error) && (
        <Text
          style={{ color: theme.red }}
          className="mt-1.5 font-sans text-xs"
        >
          {error}
        </Text>
      )}
    </View>
  );
}