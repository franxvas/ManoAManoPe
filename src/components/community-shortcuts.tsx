import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { useAppTheme } from "@/constants/theme";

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
  const theme = useAppTheme();

  return (
    <View className="flex-row flex-wrap gap-3 px-5 py-3">
      {entries.map((item) => {
        const isFeatured = Boolean(item.featured);
        const cardBg = isFeatured
          ? theme.isDark
            ? "#1E3A8A"
            : "#0B2D5D"
          : theme.surface;
        const iconAndTitleColor = isFeatured ? "#FFFFFF" : theme.navy;
        const arrowColor = isFeatured
          ? "#BFCDE0"
          : theme.isDark
            ? "#94A3B8"
            : "#A3AFBD";

        return (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={() => router.push(item.path)}
            style={{
              width: "45%",
              minHeight: 112,
              flexGrow: 1,
              borderRadius: 24,
              padding: 16,
              backgroundColor: cardBg,
              borderWidth: isFeatured ? 0 : theme.isDark ? 1 : 0,
              borderColor: theme.border,
            }}
          >
            <View className="flex-row items-start justify-between">
              <Ionicons name={item.icon} size={25} color={iconAndTitleColor} />
              <Ionicons name="arrow-forward" size={15} color={arrowColor} />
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