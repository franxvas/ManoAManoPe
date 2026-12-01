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
import { fetchAdoption, saveAdoption } from '@/features/comunidad/adopciones/api';
import { photoUrl } from '@/features/comunidad/api';
import { ChoiceChips, PhotoPicker, type Photo } from '@/features/comunidad/components';
import { sizeLabels, speciesLabels, validateAdoption, type Adoption } from '@/features/comunidad/adopciones/model';

type FieldErrors = Partial<Record<'petName' | 'ageText' | 'description' | 'conditions' | 'zone', string>>;

function collectAdoptionFieldErrors(input: {
  petName: string;
  ageText: string;
  description: string;
  conditions: string;
  zone: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.petName.trim()) {
    errors.petName = 'Ingresa el nombre del animal.';
  } else if (input.petName.trim().length < 2) {
    errors.petName = 'El nombre debe tener al menos 2 caracteres.';
  }
  if (!input.ageText.trim()) {
    errors.ageText = 'Indica la edad aproximada.';
  }
  if (!input.description.trim()) {
    errors.description = 'Describe cómo es y su comportamiento.';
  } else if (input.description.trim().length < 10) {
    errors.description = 'Escribe al menos 10 caracteres en la descripción.';
  }
  if (!input.conditions.trim()) {
    errors.conditions = 'Indica las condiciones de adopción.';
  }
  if (!input.zone.trim()) {
    errors.zone = 'Selecciona o ingresa una zona.';
  }
  return errors;
}

export default function AdoptionFormScreen() {
  const theme = useAppTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useQuery({ queryKey: ['adoption', id], queryFn: () => fetchAdoption(id!), enabled: Boolean(id) });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title={id ? 'Editar ficha' : 'Dar en adopción'} showBack />
      {id && existing.isLoading ? <ActivityIndicator className="mt-10" color={theme.red} /> : <AdoptionForm id={id} adoption={existing.data ?? undefined} />}
    </SafeAreaView>
  );
}

function AdoptionForm({ id, adoption }: { id?: string; adoption?: Adoption }) {
  const theme = useAppTheme();
  const cache = useQueryClient();
  const [petName, setPetName] = useState(adoption?.pet_name ?? '');
  const [species, setSpecies] = useState<Adoption['species']>(adoption?.species ?? 'perro');
  const [ageText, setAgeText] = useState(adoption?.age_text ?? '');
  const [size, setSize] = useState<Adoption['size']>(adoption?.size ?? 'mediano');
  const [description, setDescription] = useState(adoption?.description ?? '');
  const [careInfo, setCareInfo] = useState(adoption?.care_info ?? '');
  const [conditions, setConditions] = useState(adoption?.conditions ?? '');
  const [zone, setZone] = useState(adoption?.zone ?? '');
  const [photos, setPhotos] = useState<Photo[]>(adoption?.photos.map((path) => ({ path, uri: photoUrl(path) })) ?? []);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preparingPhotos, setPreparingPhotos] = useState(false);

  async function submit() {
    if (preparingPhotos || busy) return;
    setError('');
    const nextFieldErrors = collectAdoptionFieldErrors({ petName, ageText, description, conditions, zone });
    setFieldErrors(nextFieldErrors);

    try {
      validateAdoption({
        petName: petName.trim(),
        ageText: ageText.trim(),
        description: description.trim(),
        conditions: conditions.trim(),
        zone: zone.trim(),
        photos: photos.length,
      });
      if (Object.keys(nextFieldErrors).length > 0) {
        setError('Revisa los campos marcados antes de continuar.');
        return;
      }
      setBusy(true);
      const savedId = await saveAdoption(
        {
          petName: petName.trim(),
          species,
          ageText: ageText.trim(),
          size,
          description: description.trim(),
          careInfo: careInfo.trim(),
          conditions: conditions.trim(),
          zone: zone.trim(),
          photos,
        },
        id,
      );
      await cache.invalidateQueries({ queryKey: ['adoptions'] });
      await cache.invalidateQueries({ queryKey: ['adoption', savedId] });
      router.replace({ pathname: '/comunidad/adopciones/[id]', params: { id: savedId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la ficha.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-5 pb-12">
        <Text style={{ color: theme.muted }} className="mb-4 font-sans text-sm leading-5">
          La adopción no tiene precio. Tú revisas las solicitudes y eliges con calma.
        </Text>
        <FormField
          label="Nombre del animal"
          value={petName}
          onChangeText={(v) => {
            setPetName(v);
            if (fieldErrors.petName) setFieldErrors((prev) => ({ ...prev, petName: undefined }));
          }}
          error={fieldErrors.petName}
          maxLength={60}
        />
        <ChoiceChips label="Especie" options={speciesLabels} value={species} onChange={setSpecies} />
        <FormField
          label="Edad aproximada"
          value={ageText}
          onChangeText={(v) => {
            setAgeText(v);
            if (fieldErrors.ageText) setFieldErrors((prev) => ({ ...prev, ageText: undefined }));
          }}
          error={fieldErrors.ageText}
          maxLength={40}
          placeholder="Ej. 2 años, 6 meses"
        />
        <ChoiceChips label="Tamaño" options={sizeLabels} value={size} onChange={setSize} />
        <FormField
          label="Descripción y comportamiento"
          value={description}
          onChangeText={(v) => {
            setDescription(v);
            if (fieldErrors.description) setFieldErrors((prev) => ({ ...prev, description: undefined }));
          }}
          error={fieldErrors.description}
          maxLength={2000}
          multiline
          placeholder="Cómo es, si convive con niños u otros animales…"
        />
        <FormField
          label="Cuidados y salud que conoces (opcional)"
          value={careInfo}
          onChangeText={setCareInfo}
          maxLength={1000}
          multiline
          placeholder="Vacunas, esterilización, alimentación…"
        />
        <FormField
          label="Condiciones de adopción"
          value={conditions}
          onChangeText={(v) => {
            setConditions(v);
            if (fieldErrors.conditions) setFieldErrors((prev) => ({ ...prev, conditions: undefined }));
          }}
          error={fieldErrors.conditions}
          maxLength={1000}
          multiline
          placeholder="Ej. Casa con espacio, compromiso de esterilizar"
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
        <PrimaryButton disabled={preparingPhotos} label={id ? 'Guardar cambios' : 'Publicar ficha'} loading={busy} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}