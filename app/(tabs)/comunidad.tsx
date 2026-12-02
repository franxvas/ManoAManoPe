import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/screen-header";
import { useAppTheme } from "@/constants/theme";
import { fetchAdoptions } from "@/features/comunidad/adopciones/api";
import { fetchDonations } from "@/features/comunidad/donaciones/api";
import { fetchEvents } from "@/features/comunidad/eventos/api";
import {
  eventPhase,
  timeText,
  type CommunityEvent,
} from "@/features/comunidad/eventos/model";
import {
  getSectionAccentColor,
  sections,
  type SectionKey,
} from "@/features/comunidad/theme";
import { isSupabaseConfigured } from "@/lib/supabase";

const activity: {
  tab: string;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    tab: "solicitudes",
    title: "Mis solicitudes",
    description: "Donaciones y adopciones que pediste",
    icon: "file-tray-outline",
  },
  {
    tab: "inscripciones",
    title: "Mis inscripciones",
    description: "Eventos y talleres donde tienes cupo",
    icon: "ticket-outline",
  },
  {
    tab: "publicaciones",
    title: "Mis publicaciones",
    description: "Lo que publicaste y sus solicitudes",
    icon: "megaphone-outline",
  },
];

export default function CommunityScreen() {
  const theme = useAppTheme();
  const enabled = isSupabaseConfigured;
  const donations = useQuery({
    queryKey: ["donations"],
    queryFn: fetchDonations,
    enabled,
  });
  const adoptions = useQuery({
    queryKey: ["adoptions"],
    queryFn: fetchAdoptions,
    enabled,
  });
  const events = useQuery({
    queryKey: ["events"],
    queryFn: () => fetchEvents("event"),
    enabled,
  });
  const workshops = useQuery({
    queryKey: ["workshops"],
    queryFn: () => fetchEvents("workshop"),
    enabled,
  });

  const upcomingEvents = (events.data ?? []).filter(
    (event) => eventPhase(event) !== "finished",
  );
  const upcomingWorkshops = (workshops.data ?? []).filter(
    (workshop) => eventPhase(workshop) !== "finished",
  );
  const next = [...upcomingEvents, ...upcomingWorkshops]
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, 5);

  const counts: Record<SectionKey, string | undefined> = {
    donaciones:
      donations.data &&
      plural(
        donations.data.filter((item) => item.status === "available").length,
        "disponible",
        "disponibles",
      ),
    adopciones:
      adoptions.data &&
      plural(
        adoptions.data.filter(
          (item) => item.status === "seeking" || item.status === "evaluating",
        ).length,
        "busca hogar",
        "buscan hogar",
      ),
    eventos:
      events.data && plural(upcomingEvents.length, "próximo", "próximos"),
    talleres:
      workshops.data &&
      `${upcomingWorkshops.filter((w) => w.capacity == null || w.registered_count < w.capacity).length} con cupos`,
  };

  return (
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: theme.background }}
    >
      <ScreenHeader title="Comunidad" />
      <ScrollView
        contentContainerClassName="p-5 pb-36"
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-5 rounded-3xl bg-brand p-5 shadow-sm">
          <Text className="font-display text-2xl text-white">Tu comunidad local</Text>
          <Text className="mt-1 font-sans text-sm leading-5 text-white/90">
            Donaciones, adopciones, eventos y talleres cerca de ti.
          </Text>
        </View>
        <View className="flex-row flex-wrap justify-between gap-y-3">
          {(Object.keys(sections) as SectionKey[]).map((key) => (
            <SectionTile key={key} section={key} count={counts[key]} />
          ))}
        </View>

        <View className="mb-3 mt-7 flex-row items-end justify-between">
          <Text style={{ color: theme.navy }} className="font-display text-xl">
            Próximamente
          </Text>
          <Pressable
            hitSlop={10}
            onPress={() => router.push("/comunidad/eventos")}
          >
            <Text style={{ color: theme.red }} className="font-medium text-sm">
              Ver calendario
            </Text>
          </Pressable>
        </View>
        {next.length === 0 ? (
          <View
            style={{
              borderRadius: 16,
              backgroundColor: theme.surface,
              borderWidth: theme.isDark ? 1 : 0,
              borderColor: theme.border,
              padding: 20,
            }}
          >
            <Text style={{ color: theme.muted }} className="font-sans text-sm">
              Sin próximos eventos.
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-3"
          >
            {next.map((event) => (
              <UpcomingCard key={event.id} event={event} />
            ))}
          </ScrollView>
        )}

        <Text
          style={{ color: theme.navy }}
          className="mb-3 mt-7 font-display text-xl"
        >
          Tu actividad
        </Text>
        <View
          style={{
            overflow: "hidden",
            borderRadius: 16,
            backgroundColor: theme.surface,
            borderWidth: theme.isDark ? 1 : 0,
            borderColor: theme.border,
          }}
        >
          {activity.map((item, index) => (
            <Pressable
              key={item.tab}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/comunidad/mi-actividad",
                  params: { tab: item.tab },
                })
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                borderTopWidth: index ? 1 : 0,
                borderTopColor: theme.border,
              }}
            >
              <View
                style={{
                  height: 44,
                  width: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 12,
                  backgroundColor: theme.surfaceElevated,
                }}
              >
                <Ionicons name={item.icon} size={22} color={theme.navy} />
              </View>
              <View className="ml-3 flex-1">
                <Text style={{ color: theme.text }} className="font-medium">
                  {item.title}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.muted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function SectionTile({
  section,
  count,
}: {
  section: SectionKey;
  count?: string;
}) {
  const theme = useAppTheme();
  const item = sections[section];
  const accentColor = getSectionAccentColor(section, theme.isDark);
  const isEmptyCount = Boolean(count?.startsWith("0 "));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() => router.push(item.href)}
      style={{
        minHeight: 140,
        width: "48%",
        justifyContent: "space-between",
        borderRadius: 24,
        backgroundColor: theme.surface,
        borderWidth: theme.isDark ? 1 : 0,
        borderColor: theme.border,
        padding: 16,
      }}
    >
      <View>
        <View
          style={{
            height: 48,
            width: 48,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 16,
            backgroundColor: theme.isDark ? item.softDarkBg : "#F8FAFC",
          }}
          className={theme.isDark ? undefined : item.soft}
        >
          <Ionicons name={item.icon} size={24} color={accentColor} />
        </View>
        <Text
          style={{ color: theme.navy }}
          className="mt-3 font-display text-lg leading-6"
        >
          {item.title}
        </Text>
      </View>
      <Text
        style={{
          color: isEmptyCount ? theme.muted : accentColor,
        }}
        className="mt-3 font-medium text-xs"
      >
        {count ?? " "}
      </Text>
    </Pressable>
  );
}

function UpcomingCard({ event }: { event: CommunityEvent }) {
  const theme = useAppTheme();
  const start = new Date(event.starts_at);
  const sectionKey: SectionKey =
    event.kind === "workshop" ? "talleres" : "eventos";
  const section = sections[sectionKey];
  const badgeColor = getSectionAccentColor(sectionKey, theme.isDark);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={event.title}
      onPress={() =>
        router.push({
          pathname: "/comunidad/eventos/[id]",
          params: { id: event.id },
        })
      }
      style={{
        width: 256,
        flexDirection: "row",
        borderRadius: 16,
        backgroundColor: theme.surface,
        borderWidth: theme.isDark ? 1 : 0,
        borderColor: theme.border,
        padding: 12,
      }}
    >
      <View
        style={{
          height: 64,
          width: 56,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 12,
          backgroundColor: badgeColor,
        }}
      >
        <Text
          style={{ color: theme.isDark ? "#0F172A" : "#FFFFFF" }}
          className="font-display text-xl leading-6"
        >
          {start.getDate()}
        </Text>
        <Text
          style={{ color: theme.isDark ? "#0F172A" : "#FFFFFF" }}
          className="font-medium text-[10px] uppercase"
        >
          {format(start, "MMM", { locale: es }).replace(".", "")}
        </Text>
      </View>
      <View className="ml-3 flex-1 justify-center">
        <Text
          numberOfLines={2}
          style={{ color: theme.text }}
          className="font-medium text-sm"
        >
          {event.title}
        </Text>
        <Text
          numberOfLines={1}
          style={{ color: theme.muted }}
          className="mt-1 font-sans text-xs"
        >
          {timeText(start)} · {event.place}
        </Text>
      </View>
    </Pressable>
  );
}