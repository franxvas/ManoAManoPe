import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useThemeColors } from '@/hooks/use-theme-colors';
const entries: {
  title: string;
  path: Href;
  icon: keyof typeof Ionicons.glyphMap;
  featured?: boolean;
}[] = [
  {
    title: "Pide una mano",
    path: "/mano",
    icon: "hand-left-outline",
    featured: true,
  },
  { title: "Comunidad", path: "/comunidad", icon: "people-outline" },
  {
    title: "Objetos compartidos",
    path: "/prestamos",
    icon: "swap-horizontal-outline",
  },
  { title: "Alquileres", path: "/alquileres", icon: "key-outline" },
];

export function CommunityShortcuts() {
  const colors = useThemeColors();
  return (
    <View className="flex-row flex-wrap gap-3 px-5 py-3">
      {entries.map((item) => (
        <Pressable
          key={item.title}
          accessibilityRole="button"
          accessibilityLabel={item.title}
          onPress={() => router.push(item.path)}
          className={`min-h-24 flex-grow rounded-3xl p-4 ${item.featured ? "bg-navy" : "border border-line dark:border-slate-700 bg-white dark:bg-slate-800"}`}
          style={{ width: "45%" }}
        >
          <View className="flex-row items-start justify-between">
            <Ionicons
              name={item.icon}
              size={25}
              color={item.featured ? "#FFFFFF" : colors.navy}
            />
            <Ionicons
              name="arrow-forward"
              size={16}
              color={item.featured ? "#E2E8F0" : colors.muted}
            />
          </View>
          <Text
            className={`mt-5 font-medium text-sm ${item.featured ? "text-white" : "text-navy"}`}
          >
            <View className="flex-row items-start justify-between">
              <Ionicons name={item.icon} size={25} color={iconAndTitleColor} />
              <Ionicons name="arrow-forward" size={16} color={arrowColor} />
            </View>
            <Text
              style={{ color: iconAndTitleColor }}
              className="mt-5 font-medium text-sm"
            >
              {item.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}