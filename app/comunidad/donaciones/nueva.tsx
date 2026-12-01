import { ZonePicker } from "@/components/zone-picker";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormField } from '@/components/form-field';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';
import { photoUrl } from '@/features/comunidad/api';
import { ChoiceChips, PhotoPicker, type Photo } from '@/features/comunidad/components';
import { fetchDonation, saveDonation } from '@/features/comunidad/donaciones/api';
import { conditionLabels, validateDonation, type Donation } from '@/features/comunidad/donaciones/model';

type DonationFieldErrors = Partial<Record<'title' | 'quantity' | 'zone' | 'pickupTerms', string>>;

function collectDonationFieldErrors(input: {
  title: string;
  quantity: string;
  zone: string;
  pickupTerms: string;
}): DonationFieldErrors {
  const errors: DonationFieldErrors = {};
  if (!input.title.trim()) {
    errors.title = 'Indica qué estás donando.';
  } else if (input.title.trim().length < 3) {
    errors.title = 'Escribe al menos 3 caracteres en el título.';
  }
  const parsedQty = Number(input.quantity.trim());
  if (!input.quantity.trim() || !Number.isInteger(parsedQty) || parsedQty < 1) {
    errors.quantity = 'Ingresa una cantidad entera de al menos 1.';
  }
  if (!input.zone.trim()) {
    errors.zone = 'Selecciona o ingresa la zona de recojo.';
  }
  if (!input.pickupTerms.trim()) {
    errors.pickupTerms = 'Indica las condiciones o el horario de recojo.';
  }
  return errors;
}

export default function DonationFormScreen() {
  const theme = useAppTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useQuery({ queryKey: ['donation', id], queryFn: () => fetchDonation(id!), enabled: Boolean(id) });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title={id ? 'Editar donación' : 'Donar algo'} showBack />
      {id && existing.isLoading ? <ActivityIndicator className="mt-10" color={theme.red} /> : <DonationForm id={id} donation={existing.data ?? undefined} />}
    </SafeAreaView>
  );
}

function DonationForm({ id, donation }: { id?: string; donation?: Donation }) {
  const theme = useAppTheme();
  const cache = useQueryClient();
  const [title, setTitle] = useState(donation?.title ?? '');
  const [description, setDescription] = useState(donation?.description ?? '');
  const [condition, setCondition] = useState<Donation['condition']>(donation?.condition ?? 'buen_estado');
  const [quantity, setQuantity] = useState(String(donation?.quantity ?? 1));
  const [zone, setZone] = useState(donation?.zone ?? '');
  const [pickupTerms, setPickupTerms] = useState(donation?.pickup_terms ?? '');
  const [photos, setPhotos] = useState<Photo[]>(donation?.photos.map((path) => ({ path, uri: photoUrl(path) })) ?? []);
  const [fieldErrors, setFieldErrors] = useState<DonationFieldErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preparingPhotos, setPreparingPhotos] = useState(false);

  async function submit() {
    if (preparingPhotos || busy) return;
    setError('');
    const trimmedQty = quantity.trim();
    const nextFieldErrors = collectDonationFieldErrors({
      title,
      quantity: trimmedQty,
      zone,
      pickupTerms,
    });
    setFieldErrors(nextFieldErrors);

    try {
      validateDonation({
        title: title.trim(),
        zone: zone.trim(),
        pickupTerms: pickupTerms.trim(),
        quantity: trimmedQty,
        photos: photos.length,
      });
      if (Object.keys(nextFieldErrors).length > 0) {
        setError('Revisa los campos marcados antes de continuar.');
        return;
      }
      setBusy(true);
      const savedId = await saveDonation(
        {
          title: title.trim(),
          description: description.trim(),
          condition,
          quantity: Number(trimmedQty),
          zone: zone.trim(),
          pickupTerms: pickupTerms.trim(),
          photos,
        },
        id,
      );
      await cache.invalidateQueries({ queryKey: ['donations'] });
      await cache.invalidateQueries({ queryKey: ['donation', savedId] });
      router.replace({ pathname: '/comunidad/donaciones/[id]', params: { id: savedId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la donación.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-5 pb-12">
        <Text style={{ color: theme.muted }} className="mb-4 font-sans text-sm leading-5">
          Las donaciones son gratis: no se pone precio ni se negocia.
        </Text>
        <FormField
          label="¿Qué donas?"
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
          }}
          error={fieldErrors.title}
          maxLength={100}
          placeholder="Ej. Mesa de madera en buen estado"
        />
        <FormField
          label="Detalles (opcional)"
          value={description}
          onChangeText={setDescription}
          maxLength={1000}
          multiline
          placeholder="Medidas, color, si tiene algún detalle…"
        />
        <ChoiceChips label="Estado" options={conditionLabels} value={condition} onChange={setCondition} />
        <FormField
          label="Cantidad"
          value={quantity}
          onChangeText={(v) => {
            const digitsOnly = v.replace(/[^0-9]/g, '');
            setQuantity(digitsOnly);
            if (fieldErrors.quantity) setFieldErrors((prev) => ({ ...prev, quantity: undefined }));
          }}
          error={fieldErrors.quantity}
          keyboardType="number-pad"
          maxLength={3}
        />
        <ZonePicker
          value={zone}
          onChange={(v) => {
            setZone(v);
            if (fieldErrors.zone) setFieldErrors((prev) => ({ ...prev, zone: undefined }));
          }}
        />
        {Boolean(fieldErrors.zone) && (
          <Text style={{ color: theme.red }} className="-mt-2 mb-3 font-sans text-xs">
            {fieldErrors.zone}
          </Text>
        )}
        <FormField
          label="Condiciones y horario de recojo"
          value={pickupTerms}
          onChangeText={(v) => {
            setPickupTerms(v);
            if (fieldErrors.pickupTerms) setFieldErrors((prev) => ({ ...prev, pickupTerms: undefined }));
          }}
          error={fieldErrors.pickupTerms}
          maxLength={500}
          multiline
          placeholder="Ej. Se recoge por el centro, sábados de 9 a 12"
        />
        <PhotoPicker onProcessingChange={setPreparingPhotos}
          photos={photos}
          onChange={(next) => {
            setPhotos(next);
            setError('');
          }}
          onError={setError}
        />
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={{ color: theme.red }} className="mb-3 font-sans text-sm">
            {error}
          </Text>
        )}
        <PrimaryButton disabled={preparingPhotos} label={id ? 'Guardar cambios' : 'Publicar donación'} loading={busy} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}