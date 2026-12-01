import { useColorScheme } from "react-native";
import {
  ActivityIndicator,
  Pressable,
  Text,
  type PressableProps,
} from "react-native";

import { useThemeColors } from '@/hooks/use-theme-colors';

interface Props extends PressableProps {
  label: string;
  loading?: boolean;
  variant?: "primary" | "secondary" | "outline";
}

export function PrimaryButton({
  label,
  loading,
  variant = "primary",
  disabled,
  className = "",
  ...props
}: Props) {
  const colors = useThemeColors();
  const isDark = useColorScheme() === "dark";
  const backgrounds =
    variant === "primary"
      ? "bg-brand"
      : variant === "secondary"
        ? "bg-navy"
        : "border border-line bg-white dark:border-slate-600 dark:bg-slate-800";
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      disabled={disabled || loading}
      className={`min-h-12 items-center justify-center rounded-full px-5 py-3 ${backgrounds} ${disabled || loading ? "opacity-50" : ""} ${className}`}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === "outline" ? (isDark ? "#E2E8F0" : colors.navy) : colors.white}
        />
      ) : (
        <Text
          className={`font-medium text-sm ${variant === "outline" ? "text-navy dark:text-slate-100" : "text-white"}`}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
