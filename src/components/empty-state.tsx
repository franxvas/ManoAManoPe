import { useColorScheme } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";

import { colors } from "@/constants/theme";

export function EmptyState({
  icon = "search-outline",
  title,
  description,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
}) {
  const isDark = useColorScheme() === "dark";
  return (
    <View className="items-center px-8 py-10">
      <View className="mb-4 h-12 w-12 items-center justify-center rounded-full bg-white dark:bg-slate-800">
        <Ionicons name={icon} size={22} color={isDark ? "#E2E8F0" : colors.navy} />
      </View>
      <Text className="text-center font-medium text-base text-navy dark:text-slate-100">
        {title}
      </Text>
      <Text className="mt-2 text-center font-sans text-sm leading-5 text-muted dark:text-slate-400">
        {description}
      </Text>
    </View>
  );
}
