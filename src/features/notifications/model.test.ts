import { notificationSections } from "./model";
import type { AppNotification } from "@/types/domain";
const notice = (
  id: string,
  type: AppNotification["type"],
  createdAt: string,
  read = false,
): AppNotification => ({ id, type, createdAt, read, title: id, body: "Aviso" });
const now = new Date(2026, 11, 1, 12);
const today = new Date(2026, 11, 1, 10).toISOString();
const yesterday = new Date(2026, 10, 30, 23).toISOString();
test("agrupa por día local incluso al cambiar de mes y conserva el orden de entrada", () => {
  const items = [
    notice("old", "review", yesterday),
    notice("new", "message", today),
  ];
  const sections = notificationSections(items, "all", now);
  expect(sections.map(({ title }) => title)).toEqual(["Hoy", "Ayer"]);
  expect(sections[0]?.data[0]?.id).toBe("new");
  expect(items[0]?.id).toBe("old");
});
test("No leídas excluye avisos leídos y no crea grupos vacíos", () => {
  expect(
    notificationSections(
      [
        notice("read", "message", yesterday, true),
        notice("unread", "message", today),
      ],
      "unread",
      now,
    ).map(({ data }) => data.map(({ id }) => id)),
  ).toEqual([["unread"]]);
});
test("Ofertas incluye contraofertas y respuestas pero excluye mensajes y reseñas", () => {
  const types: AppNotification["type"][] = [
    "offer",
    "offer_accepted",
    "offer_rejected",
    "counteroffer",
    "message",
    "review",
  ];
  const result = notificationSections(
    types.map((type) => notice(type, type, today)),
    "offers",
    now,
  );
  expect(
    result.flatMap(({ data }) => data.map(({ type }) => type)).sort(),
  ).toEqual(types.slice(0, 4).sort());
});
test("admite una lista vacía y muestra fechas ausentes sin fallar", () => {
  expect(notificationSections([], "all", now)).toEqual([]);
  expect(
    notificationSections([notice("unknown", "message", "")], "all", now)[0]
      ?.title,
  ).toBe("Sin fecha");
});
