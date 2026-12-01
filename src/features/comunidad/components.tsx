import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { usePhotoPicker } from "@/hooks/use-photo-picker";
import { PHOTO_GUIDANCE } from "@/utils/image-format";
import { useState, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";

import { Avatar } from "@/components/avatar";
import { useAppTheme } from "@/constants/theme";
import type { SavedType } from "@/features/guardados/api";
import { FavoriteButton } from "@/features/guardados/favorite-button";
import { useThemeColors } from '@/hooks/use-theme-colors';
import { photoUrl } from "./api";
import { getSectionAccentColor, sections, type SectionKey } from "./theme";
import type { Tone } from "./types";

export type Photo = { uri: string; path?: string };

const toneClasses: Record<Tone, [string, string]> = {
  green: ["bg-green-50 dark:bg-emerald-950", "text-green-800 dark:text-emerald-200"],
  amber: ["bg-amber-50 dark:bg-amber-950", "text-amber-800 dark:text-amber-200"],
  navy: ["bg-blue-50 dark:bg-blue-950", "text-blue-800 dark:text-blue-200"],
  gray: ["bg-gray-100 dark:bg-slate-700", "text-slate-600 dark:text-slate-200"],
  red: ["bg-red-50 dark:bg-rose-950", "text-rose-700 dark:text-rose-200"],
};

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  const [background, text] = toneClasses[tone];
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 4,
        backgroundColor: theme.isDark ? palette.darkBg : palette.lightBg,
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: "500",
          color: theme.isDark ? palette.darkText : palette.lightText,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useAppTheme();
  return (
    <View className="mb-4">
      <Text
        style={{ color: theme.text }}
        className="mb-2 font-medium text-sm"
      >
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {(Object.keys(options) as T[]).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: value === key }}
            onPress={() => onChange(key)}
            className={`rounded-full border px-4 py-2 ${value === key ? "border-brand bg-brand" : "border-line dark:border-slate-700 bg-white dark:bg-slate-800"}`}
          >
            <Text
              className={`font-medium text-xs ${value === key ? "text-white" : "text-navy"}`}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "500",
                  color: selected ? "#FFFFFF" : theme.navy,
                }}
              >
                {options[key]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function PhotoPicker({
  photos,
  onChange,
  onError,
  onProcessingChange,
  max = 6,
  label = "Fotografías (hasta seis)",
}: {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  onError: (message: string) => void;
  max?: number;
  label?: string;
  onProcessingChange?: (processing: boolean) => void;
}) {
  const colors = useThemeColors();
  const { pick: selectPhotos, isProcessing } = usePhotoPicker(onError);
  async function pick() {
    if (isProcessing) return;
    onProcessingChange?.(true);
    try {
      const selected = await selectPhotos('library', {
        limit: max - photos.length,
      });
      if (selected.length) {
        onChange([
          ...photos,
          ...selected.map(({ uri }) => ({ uri })),
        ].slice(0, max));
      }
    } finally {
      onProcessingChange?.(false);
    }
  }

  return (
    <View className="mb-4">
      <Text className="mb-2 font-medium text-sm text-ink">{label}</Text>
      <Text className="mb-3 text-xs text-muted">{isProcessing ? "Preparando fotografías…" : PHOTO_GUIDANCE}</Text>
      <View className="flex-row flex-wrap gap-2">
        {photos.map((photo, index) => (
          <View key={photo.path ?? photo.uri} className="relative">
            <Image
              source={{ uri: photo.uri }}
              style={{ width: 96, height: 96, borderRadius: 14 }}
              contentFit="cover"
            />
            <Pressable
              accessibilityLabel={`Quitar foto ${index + 1}`}
              onPress={() => onChange(photos.filter((_, i) => i !== index))}
              className="absolute right-1 top-1 h-7 w-7 items-center justify-center rounded-full bg-white dark:bg-slate-800"
            >
              <Ionicons name="close" size={16} color={theme.red} />
            </Pressable>
          </View>
        ))}
        {photos.length < max && (
          <Pressable
            accessibilityRole="button"
            disabled={isProcessing}
            accessibilityLabel="Añadir fotos"
            onPress={() => void pick()}
            className="h-24 w-24 items-center justify-center rounded-2xl border border-dashed border-navy bg-white dark:bg-slate-800"
          >
            <Ionicons name="camera-outline" size={26} color={theme.navy} />
            <Text
              style={{ color: theme.navy }}
              className="mt-1 font-medium text-[11px]"
            >
              Añadir
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function PhotoGallery({ paths }: { paths: string[] }) {
  const theme = useAppTheme();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(event) =>
          setIndex(Math.round(event.nativeEvent.contentOffset.x / width))
        }
        style={{ backgroundColor: theme.isDark ? "#0B1220" : theme.navy }}
      >
        {paths.map((path) => (
          <Image
            key={path}
            source={{ uri: photoUrl(path) }}
            style={{ width, height: 300 }}
            contentFit="cover"
            transition={150}
          />
        ))}
      </ScrollView>
      {paths.length > 1 && (
        <View className="absolute bottom-10 w-full flex-row justify-center gap-1.5">
          {paths.map((path, i) => (
            <View
              key={path}
              className={`h-2 rounded-full ${i === index ? "w-5 bg-white dark:bg-slate-800" : "w-2 bg-white/60"}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}

// Hoja que se monta sobre la foto en los detalles.
export function DetailSheet({ children }: { children: ReactNode }) {
  return <View className="-mt-6 rounded-t-3xl bg-white dark:bg-slate-800 p-5">{children}</View>;
}

export function QuickFacts({
  facts,
  color,
}: {
  facts: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    value: string;
  }[];
  color: string;
}) {
  const isDark = useColorScheme() === 'dark';
  return (
    <View className="mt-4 flex-row gap-2">
      {facts.map((fact) => (
        <View
          key={fact.label}
          className="flex-1 items-center rounded-2xl bg-canvas dark:bg-slate-900 px-2 py-3"
        >
          <Ionicons name={fact.icon} size={20} color={isDark ? '#CBD5E1' : color} />
          <Text numberOfLines={1} className="mt-1 font-medium text-sm text-ink">
            {fact.value}
          </Text>
          <Text
            style={{ color: theme.muted }}
            className="font-sans text-[11px]"
          >
            {fact.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function OwnerCard({
  name,
  avatar,
  label,
}: {
  name: string;
  avatar?: string | null;
  label: string;
}) {
  const colors = useThemeColors();
  return (
    <View className="mt-4 flex-row items-center rounded-2xl bg-canvas dark:bg-slate-900 p-3">
      <View className="h-11 w-11 rounded-full bg-line">
        <Avatar uri={avatar ?? undefined} name={name} size={44} />
      </View>
      <View className="ml-3 flex-1">
        <Text style={{ color: theme.muted }} className="font-sans text-xs">
          {label}
        </Text>
        <Text style={{ color: theme.text }} className="font-medium">
          {name}
        </Text>
      </View>
      <Ionicons
        name="shield-checkmark-outline"
        size={18}
        color={theme.success}
      />
    </View>
  );
}

export function ActionFeedback({
  error,
  notice,
}: {
  error: string;
  notice: string;
}) {
  const colors = useThemeColors();
  if (!error && !notice) return null;
  const isError = Boolean(error);
  const bgColor = isError
    ? theme.isDark
      ? "#3B141C"
      : "#FEF2F2"
    : theme.isDark
      ? "#113226"
      : "#ECFDF5";
  const fgColor = isError ? theme.red : theme.success;

  return (
    <View
      accessibilityRole="alert"
      className={`mt-3 flex-row items-center rounded-2xl px-4 py-3 ${error ? "bg-red-50 dark:bg-rose-950" : "bg-green-50 dark:bg-emerald-950"}`}
    >
      <Ionicons
        name={isError ? "alert-circle" : "checkmark-circle"}
        size={18}
        color={fgColor}
      />
      <Text
        className={`ml-2 flex-1 font-medium text-sm ${error ? "text-brand dark:text-rose-300" : "text-success dark:text-emerald-300"}`}
      >
        {error || notice}
      </Text>
    </View>
  );
}

export function InfoRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  const colors = useThemeColors();
  if (!value) return null;
  return (
    <View className="flex-row border-t border-line dark:border-slate-700 py-3">
      <Ionicons name={icon} size={20} color={colors.navy} />
      <View className="ml-3 flex-1">
        <Text style={{ color: theme.muted }} className="font-sans text-xs">
          {label}
        </Text>
        <Text
          style={{ color: theme.text }}
          className="mt-0.5 font-sans text-sm leading-5"
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

export function CommunityCard({
  photo,
  title,
  subtitle,
  zone,
  owner,
  badge,
  section,
  saved,
  onPress,
}: {
  photo?: string;
  title: string;
  subtitle: string;
  zone: string;
  owner: string;
  badge: { label: string; tone: Tone };
  section: SectionKey;
  saved: { type: SavedType; id: string };
  onPress: () => void;
}) {
  const isDark = useColorScheme() === 'dark';
  const accent = sections[section];
  const accentColor = getSectionAccentColor(section, theme.isDark);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      className="overflow-hidden rounded-3xl bg-white dark:bg-slate-800"
    >
      {photo ? (
        <Image
          source={{ uri: photoUrl(photo) }}
          style={{ width: "100%", height: 180 }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <View
          style={{
            height: 180,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.isDark ? accent.softDarkBg : "#F8FAFC",
          }}
          className={theme.isDark ? undefined : accent.soft}
        >
          <Ionicons name={accent.icon} size={40} color={isDark ? '#CBD5E1' : accent.color} />
        </View>
      )}
      <View className="absolute left-3 top-3">
        <StatusBadge {...badge} />
      </View>
      <View className="absolute right-3 top-3">
        <FavoriteButton type={saved.type} id={saved.id} size="sm" />
      </View>
      <View className="p-4">
        <Text
          numberOfLines={2}
          style={{ color: theme.navy }}
          className="font-display text-lg leading-6"
        >
          {title}
        </Text>
        <Text
          numberOfLines={1}
          style={{ color: theme.muted }}
          className="mt-1 font-sans text-sm"
        >
          {subtitle}
        </Text>
        <View className="mt-3 flex-row items-center border-t border-line dark:border-slate-700 pt-3">
          <Ionicons name="location-outline" size={15} color={isDark ? '#CBD5E1' : accent.color} />
          <Text
            numberOfLines={1}
            style={{ color: theme.text }}
            className="ml-1 flex-1 font-sans text-xs"
          >
            {zone}
          </Text>
          <Text
            numberOfLines={1}
            style={{ color: theme.muted }}
            className="ml-2 max-w-[45%] font-sans text-xs"
          >
            {owner}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export function SectionHero({
  section,
  actionLabel,
  onAction,
}: {
  section: SectionKey;
  actionLabel: string;
  onAction: () => void;
}) {
  const colors = useThemeColors();
  const item = sections[section];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onAction}
      className="min-h-12 flex-row items-center justify-between rounded-full bg-white dark:bg-slate-800 px-4 py-3"
    >
      <View className="flex-row items-center gap-3">
        <Ionicons name={item.icon} size={20} color={theme.navy} />
        <Text
          style={{ color: theme.navy }}
          className="font-medium text-sm"
        >
          {actionLabel}
        </Text>
      </View>
      <Ionicons name="add" size={23} color={theme.red} />
    </Pressable>
  );
}

export function FilterChips<T>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useAppTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerClassName="gap-2"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            className={`rounded-full border px-4 py-2 ${active ? "border-navy bg-navy" : "border-line dark:border-slate-700 bg-white dark:bg-slate-800"}`}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "500",
                color: active
                  ? theme.isDark
                    ? "#0F172A"
                    : "#FFFFFF"
                  : theme.navy,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function matches(query: string, ...fields: string[]) {
  const text = query.trim().toLocaleLowerCase("es-PE");
  return !text || fields.join(" ").toLocaleLowerCase("es-PE").includes(text);
}