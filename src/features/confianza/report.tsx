import { useState } from "react";
import { Modal, Pressable, Text, TextInput } from "react-native";
import { PrimaryButton } from "@/components/primary-button";
import { trustRpc } from "./api";

export const reportReasons = [
  { value: "estafa", label: "Posible estafa" },
  { value: "prohibido", label: "Producto o servicio prohibido" },
  { value: "falso", label: "Información falsa o engañosa" },
  { value: "ofensivo", label: "Contenido ofensivo" },
  { value: "spam", label: "Spam o repetido" },
  { value: "otro", label: "Otro motivo" },
] as const;

export const userReportReasons = [
  { value: "estafa", label: "Posible estafa o fraude" },
  { value: "suplantacion", label: "Se hace pasar por otra persona" },
  { value: "acoso", label: "Acoso o amenazas" },
  { value: "ofensivo", label: "Lenguaje ofensivo" },
  { value: "spam", label: "Spam" },
  { value: "otro", label: "Otro motivo" },
] as const;

function ReportSheet({
  title,
  thanks,
  reasons,
  visible,
  onClose,
  onSend,
}: {
  title: string;
  thanks: string;
  reasons: readonly { value: string; label: string }[];
  visible: boolean;
  onClose: () => void;
  onSend: (reason: string, details: string) => Promise<void>;
}) {
  const [reason, setReason] = useState<string>();
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const close = () => {
    setReason(undefined);
    setDetails("");
    setMessage("");
    setSent(false);
    onClose();
  };

  const send = async () => {
    if (!reason) return setMessage("Elige un motivo.");
    setBusy(true);
    try {
      await onSend(reason, details);
      setSent(true);
      setMessage(thanks);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No se pudo enviar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable className="flex-1 justify-end bg-black/40" onPress={close}>
        <Pressable
          className="gap-2 rounded-t-[32px] bg-white dark:bg-slate-800 p-6 pb-10"
          onPress={(event) => event.stopPropagation()}
        >
          <Text className="font-display text-2xl text-navy">{title}</Text>
          {!sent &&
            reasons.map((r) => (
              <Pressable
                key={r.value}
                onPress={() => setReason(r.value)}
                className={`rounded-xl border px-4 py-3 ${reason === r.value ? "border-brand bg-red-50 dark:bg-rose-950" : "border-line dark:border-slate-700"}`}
              >
                <Text className="text-ink">{r.label}</Text>
              </Pressable>
            ))}
          {!sent && (
            <TextInput
              value={details}
              onChangeText={setDetails}
              placeholder="Detalles (opcional)"
              maxLength={500}
              multiline
              className="min-h-16 rounded-xl border border-line dark:border-slate-700 px-4 py-3 text-ink"
            />
          )}
          {Boolean(message) && (
            <Text className={sent ? "text-success dark:text-emerald-300" : "text-brand dark:text-rose-300"}>{message}</Text>
          )}
          {sent ? (
            <PrimaryButton label="Cerrar" onPress={close} />
          ) : (
            <PrimaryButton
              label={busy ? "Enviando…" : "Enviar reporte"}
              disabled={busy}
              onPress={() => void send()}
            />
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function ReportListingModal({
  listingId,
  visible,
  onClose,
}: {
  listingId: string;
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <ReportSheet
      title="Reportar publicación"
      thanks="Gracias. Revisaremos esta publicación."
      reasons={reportReasons}
      visible={visible}
      onClose={onClose}
      onSend={async (reason, details) => {
        await trustRpc("report_listing", { p_listing_id: listingId, p_reason: reason, p_details: details });
      }}
    />
  );
}

export function ReportUserModal({
  userId,
  visible,
  onClose,
}: {
  userId: string;
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <ReportSheet
      title="Denunciar a esta persona"
      thanks="Gracias. Un administrador revisará tu denuncia. La persona no sabrá quién la hizo."
      reasons={userReportReasons}
      visible={visible}
      onClose={onClose}
      onSend={async (reason, details) => {
        await trustRpc("report_user", { p_user_id: userId, p_reason: reason, p_details: details });
      }}
    />
  );
}
