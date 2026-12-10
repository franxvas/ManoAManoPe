import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { ScreenHeader } from '@/components/screen-header';
import { useAuth } from '@/features/auth/auth-provider';
import {
  MAX_DOCS, myRucCheck, myVerifications, offersServices, submitVerification, validateDoc, verifyRuc,
  type DocType, type MyVerification, type PickedDoc, type VerificationKind,
} from '@/features/confianza/professional';
import { useThemeColors } from '@/hooks/use-theme-colors';

const KINDS: { id: VerificationKind; title: string; hint: string }[] = [
  { id: 'professional', title: 'Profesional', hint: 'CV y certificados de tu oficio o profesión.' },
  { id: 'business', title: 'Negocio / local', hint: 'RUC, licencia de funcionamiento o fotos del local.' },
];
const DOC_TYPES: Record<VerificationKind, { id: DocType; label: string }[]> = {
  professional: [{ id: 'cv', label: 'CV' }, { id: 'certificate', label: 'Certificado' }, { id: 'other', label: 'Otro' }],
  business: [{ id: 'ruc', label: 'RUC' }, { id: 'license', label: 'Licencia' }, { id: 'other', label: 'Otro' }],
};
const STATUS = { pending: 'En revisión', approved: 'Aprobada', rejected: 'Rechazada' } as const;

export default function ProfessionalVerificationScreen() {
  const colors = useThemeColors();
  const { session } = useAuth();
  const [kind, setKind] = useState<VerificationKind>('professional');
  const [docType, setDocType] = useState<DocType>('cv');
  const [docs, setDocs] = useState<PickedDoc[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [requests, setRequests] = useState<MyVerification[]>([]);
  // null = comprobando. El CV solo aplica a quienes ofrecen servicios.
  const [isServiceProvider, setIsServiceProvider] = useState<boolean | null>(null);
  // RUC del negocio: debe estar ACTIVO y HABIDO en SUNAT antes de poder enviar la solicitud.
  const [ruc, setRuc] = useState('');
  const [rucBusy, setRucBusy] = useState(false);
  const [rucError, setRucError] = useState('');
  const [rucResult, setRucResult] = useState<{ valid: boolean; razon_social: string; estado: string; condicion: string; ruc_hint: string; tipo: string } | null>(null);

  const refresh = useCallback(() => { myVerifications().then(setRequests).catch(() => {}); }, []);
  useEffect(() => { if (session) refresh(); }, [session, refresh]);
  useEffect(() => {
    if (!session) return;
    let live = true;
    void offersServices().then((v) => { if (live) setIsServiceProvider(v); });
    return () => { live = false; };
  }, [session]);

  const professionalLocked = isServiceProvider === false;

  useEffect(() => {
    if (!session) return;
    let live = true;
    void myRucCheck().then((r) => { if (live && r) setRucResult(r); }).catch(() => {});
    return () => { live = false; };
  }, [session]);

  const checkRuc = async () => {
    setRucBusy(true);
    setRucError('');
    try {
      const result = await verifyRuc(ruc);
      setRucResult(result);
      if (!result.valid && result.message) setRucError(result.message);
    } catch (e) {
      setRucError((e as Error).message);
    }
    setRucBusy(false);
  };

  const pending = requests.some((r) => r.kind === kind && r.status === 'pending');

  const pick = async () => {
    setError('');
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true, multiple: true,
    });
    if (result.canceled) return;
    const next = [...docs];
    for (const asset of result.assets) {
      const mimeType = asset.mimeType ?? 'application/octet-stream';
      const problem = validateDoc({ mimeType, size: asset.size });
      if (problem) { setError(`${asset.name}: ${problem}`); continue; }
      if (next.length >= MAX_DOCS) { setError(`Máximo ${MAX_DOCS} documentos.`); break; }
      next.push({ uri: asset.uri, name: asset.name, mimeType, type: docType });
    }
    setDocs(next);
  };

  const send = async () => {
    setBusy(true);
    setError('');
    try {
      await submitVerification(kind, message, docs);
      setSent(true);
      setDocs([]);
      setMessage('');
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const needsDoc = kind === 'professional' && !docs.some((d) => d.type === 'cv' || d.type === 'certificate');

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-canvas dark:bg-slate-900">
      <ScreenHeader title="Verificación profesional" showBack backFallback="/(tabs)/profile" />
      <ScrollView contentContainerClassName="gap-4 p-5 pb-12" keyboardShouldPersistTaps="handled">
        {requests.length > 0 && (
          <View className="gap-2 rounded-3xl border border-line bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <Text className="font-display text-lg text-navy">Mis solicitudes</Text>
            {requests.map((r) => (
              <View key={r.id} className="gap-0.5">
                <Text className="text-sm text-ink">
                  {r.kind === 'professional' ? 'Profesional' : 'Negocio'} · {STATUS[r.status]}
                </Text>
                {r.status === 'rejected' && Boolean(r.reject_reason) && (
                  <Text className="text-xs text-brand">Motivo: {r.reject_reason}</Text>
                )}
              </View>
            ))}
          </View>
        )}

        <View className="gap-4 rounded-3xl border border-line bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <Text className="font-display text-xl text-navy">Solicitar verificación</Text>
          <View className="flex-row gap-2">
            {KINDS.map((k) => (
              <Pressable key={k.id} accessibilityRole="button" accessibilityState={{ selected: kind === k.id, disabled: k.id === 'professional' && professionalLocked }}
                disabled={k.id === 'professional' && professionalLocked}
                onPress={() => { setKind(k.id); setDocType(DOC_TYPES[k.id][0]!.id); setDocs([]); setSent(false); }}
                className={`flex-1 rounded-2xl border p-3 ${k.id === 'professional' && professionalLocked ? 'opacity-50' : ''} ${kind === k.id ? 'border-brand bg-rose-50 dark:bg-rose-950' : 'border-line dark:border-slate-600'}`}>
                <Text className="font-medium text-sm text-navy">{k.title}</Text>
                <Text className="mt-0.5 text-[11px] text-muted">{k.hint}</Text>
              </Pressable>
            ))}
          </View>

          {professionalLocked && (
            <Text className="rounded-xl bg-canvas p-3 text-xs leading-5 text-ink dark:bg-slate-900">
              La verificación profesional (CV y certificados) es solo para quienes ofrecen servicios. Publica un servicio y vuelve aquí.
              Si tienes un local, usa «Negocio / local».
            </Text>
          )}
          {kind === 'business' && (
            <View className="gap-2 rounded-2xl bg-canvas p-4 dark:bg-slate-900">
              <Text className="font-medium text-sm text-navy">1. Valida tu RUC en SUNAT</Text>
              <Text className="text-[11px] leading-4 text-muted">
                Debe figurar ACTIVO y HABIDO. Si es un RUC de persona natural (empieza con 10), debe corresponder al DNI que verificaste.
              </Text>
              <TextInput value={ruc} onChangeText={(t) => { setRuc(t.replace(/\D/g, '').slice(0, 11)); if (rucError) setRucError(''); }}
                keyboardType="number-pad" maxLength={11} placeholder="Ej. 20601030013" placeholderTextColor={colors.muted}
                accessibilityLabel="Número de RUC de 11 dígitos"
                className="rounded-xl border border-line bg-white px-4 py-3 text-lg tracking-widest text-ink dark:border-slate-700 dark:bg-slate-800" />
              <PrimaryButton label={rucBusy ? 'Consultando SUNAT…' : 'Validar RUC'} variant="outline" loading={rucBusy}
                disabled={rucBusy || ruc.length !== 11} onPress={() => void checkRuc()} />
              {Boolean(rucError) && <Text accessibilityRole="alert" className="text-xs text-brand">{rucError}</Text>}
              {rucResult && (
                <Text className={`text-xs leading-5 ${rucResult.valid ? 'text-green-700' : 'text-brand'}`}>
                  {rucResult.valid ? '✓ ' : '✗ '}{rucResult.razon_social} · RUC {rucResult.ruc_hint} · {rucResult.estado} / {rucResult.condicion}
                </Text>
              )}
              <Text className="mt-1 font-medium text-sm text-navy">2. Adjunta tus documentos</Text>
            </View>
          )}
          <Text className="text-xs leading-5 text-muted">
            Un administrador revisará tus documentos. Solo tú y el equipo de administración pueden verlos; no se
            muestran en tu perfil. Aceptamos PDF, JPG, PNG o WebP de hasta 10 MB (máx. {MAX_DOCS}).
          </Text>

          <View className="flex-row flex-wrap gap-2">
            {DOC_TYPES[kind].map((t) => (
              <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: docType === t.id }}
                onPress={() => setDocType(t.id)}
                className={`rounded-full border px-3 py-1.5 ${docType === t.id ? 'border-brand bg-brand' : 'border-line dark:border-slate-600'}`}>
                <Text className={`text-xs ${docType === t.id ? 'text-white' : 'text-ink'}`}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton label="Elegir archivo" variant="outline" disabled={busy || pending} onPress={() => void pick()} />

          {docs.map((d, i) => (
            <View key={`${d.uri}-${i}`} className="flex-row items-center gap-2 rounded-xl bg-canvas p-3 dark:bg-slate-900">
              <Ionicons name={d.mimeType === 'application/pdf' ? 'document-text-outline' : 'image-outline'} size={20} color={colors.navy} />
              <Text className="flex-1 text-xs text-ink" numberOfLines={1}>{d.name}</Text>
              <Text className="text-[11px] text-muted">{d.type}</Text>
              <Pressable accessibilityLabel={`Quitar ${d.name}`} onPress={() => setDocs(docs.filter((_, k) => k !== i))}>
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            </View>
          ))}

          <TextInput value={message} onChangeText={setMessage} multiline maxLength={500}
            placeholder="Mensaje para el revisor (opcional)" placeholderTextColor={colors.muted}
            className="min-h-20 rounded-xl border border-line bg-canvas px-4 py-3 text-base text-ink dark:border-slate-700 dark:bg-slate-900" />

          {Boolean(error) && <Text accessibilityRole="alert" className="text-sm text-brand">{error}</Text>}
          {sent && <Text className="text-sm text-green-700">Solicitud enviada. Te avisaremos cuando la revisen.</Text>}
          {pending && <Text className="text-xs text-muted">Ya tienes una solicitud en revisión para esta categoría.</Text>}
          {needsDoc && docs.length > 0 && <Text className="text-xs text-muted">Incluye al menos tu CV o un certificado.</Text>}

          <PrimaryButton label={busy ? 'Enviando…' : 'Enviar para revisión'} loading={busy}
            disabled={busy || pending || docs.length === 0 || needsDoc || !session || (kind === 'professional' && professionalLocked) || (kind === 'business' && !rucResult?.valid)} onPress={() => void send()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
