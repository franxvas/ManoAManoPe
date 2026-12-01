import type { AppNotification } from "@/types/domain";
export type NotificationFilter = "all" | "unread" | "offers";
export interface NotificationSection {
  key: string;
  title: string;
  data: AppNotification[];
}
const offerTypes = new Set<AppNotification["type"]>([
  "offer",
  "offer_accepted",
  "offer_rejected",
  "counteroffer",
]);
function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function notificationSections(
  items: AppNotification[],
  filter: NotificationFilter,
  now = new Date(),
): NotificationSection[] {
  const today = dayKey(now);
  const yesterday = dayKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
  );
  const groups = new Map<string, NotificationSection>();
  const sorted = [...items]
    .filter(
      (item) =>
        filter === "all" ||
        (filter === "unread" ? !item.read : offerTypes.has(item.type)),
    )
    .sort(
      (a, b) =>
        (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) ||
        a.id.localeCompare(b.id),
    );
  for (const item of sorted) {
    const date = new Date(item.createdAt);
    const valid = Number.isFinite(date.getTime());
    const key = valid ? dayKey(date) : "unknown";
    let title = "Sin fecha";
    if (valid)
      title =
        key === today
          ? "Hoy"
          : key === yesterday
            ? "Ayer"
            : date.toLocaleDateString("es-PE", {
                day: "numeric",
                month: "long",
                year: "numeric",
              });
    if (!groups.has(key)) groups.set(key, { key, title, data: [] });
    groups.get(key)!.data.push(item);
  }
  return [...groups.values()];
}
