import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormField } from '@/components/form-field';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';
import { photoUrl } from '@/features/comunidad/api';
import { ChoiceChips, PhotoPicker, type Photo } from '@/features/comunidad/components';
import { DayStrip, nextDays } from '@/features/comunidad/eventos/components';
import { fetchEvent, saveEvent } from '@/features/comunidad/eventos/api';
import { categoryLabels, dayKey, parseCapacity, timeText, validateEvent, type CommunityEvent } from '@/features/comunidad/eventos/model';
import { deadlineFrom, levelLabels, modalityLabels, validateWorkshop } from '@/features/comunidad/talleres/model';

const costOptions = { free: 'Gratuito', paid: 'Tiene un costo' };
const registrationOptions = { no: 'No, entrada libre', yes: 'Sí, con inscripción' };
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

type EventFieldErrors = Partial<
  Record<
    | 'title'
    | 'topic'
    | 'instructor'
    | 'organizerName'
    | 'description'
    | 'day'
    | 'startTime'
    | 'endTime'
    | 'place'
    | 'costNote'
    | 'capacity',
    string
  >
>;

function formatTimeInput(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function collectEventFieldErrors(input: {
  isWorkshop: boolean;
  title: string;
  topic: string;
  instructor: string;
  organizerName: string;
  description: string;
  day: string;
  startTime: string;
  endTime: string;
  place: string;
  isFree: boolean;
  costNote: string;
  requiresRegistration: boolean;
  capacity: string;
}): EventFieldErrors {
  const errors: EventFieldErrors = {};
  if (!input.title.trim()) {
    errors.title = 'Ingresa un nombre.';
  }
  if (input.isWorkshop) {
    if (!input.topic.trim()) {
      errors.topic = 'Indica el tema del taller.';
    }
    if (!input.instructor.trim()) {
      errors.instructor = 'Indica quién dicta el taller.';
    }
  }
  if (!input.organizerName.trim()) {
    errors.organizerName = 'Indica el organizador.';
  }
  if (!input.description.trim()) {
    errors.description = 'Escribe una descripción.';
  }
  if (!input.day.trim()) {
    errors.day = 'Selecciona el día.';
  }
  if (!timePattern.test(input.startTime.trim())) {
    errors.startTime = 'Usa formato HH:MM (ej. 09:00).';
  }
  if (!timePattern.test(input.endTime.trim())) {
    errors.endTime = 'Usa formato HH:MM (ej. 13:00).';
  }
  if (!input.place.trim()) {
    errors.place = 'Indica el lugar o enlace.';
  }
  if (!input.isFree && !input.costNote.trim()) {
    errors.costNote = 'Indica el costo o referencia.';
  }
  if (input.isWorkshop) {
    const cap = Number(input.capacity.trim());
    if (!input.capacity.trim() || !Number.isInteger(cap) || cap < 1) {
      errors.capacity = 'Indica un número de cupos válido.';
    }
  } else if (input.requiresRegistration && input.capacity.trim()) {
    const cap = Number(input.capacity.trim());
    if (!Number.isInteger(cap) || cap < 1) {
      errors.capacity = 'La capacidad debe ser un número entero mayor a 0.';
    }
  }
  return errors;
}

export default function EventFormScreen() {
  const theme = useAppTheme();
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: CommunityEvent['kind'] }>();
  const existing = useQuery({ queryKey: ['event', id], queryFn: () => fetchEvent(id!), enabled: Boolean(id) });
  const isWorkshop = (existing.data?.kind ?? kind) === 'workshop';
  const noun = isWorkshop ? 'taller' : 'evento';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title={id ? `Editar ${noun}` : `Nuevo ${noun}`} showBack />
      {id && existing.isLoading ? (
        <ActivityIndicator className="mt-10" color={theme.red} />
      ) : (
        <EventForm id={id} event={existing.data ?? undefined} isWorkshop={isWorkshop} />
      )}
    </SafeAreaView>
  );
}

function EventForm({ id, event, isWorkshop }: { id?: string; event?: CommunityEvent; isWorkshop: boolean }) {
  const theme = useAppTheme();
  const cache = useQueryClient();
  const days = useMemo(() => nextDays(60), []);
  const start = event ? new Date(event.starts_at) : undefined;
  const [category, setCategory] = useState<keyof typeof categoryLabels>(event && event.category !== 'taller' ? event.category : 'campana');
  const [title, setTitle] = useState(event?.title ?? '');
  const [organizerName, setOrganizerName] = useState(event?.organizer_name ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [day, setDay] = useState(start ? dayKey(start) : '');
  const [startTime, setStartTime] = useState(start ? timeText(start) : '');
  const [endTime, setEndTime] = useState(event ? timeText(new Date(event.ends_at)) : '');
  const [place, setPlace] = useState(event?.place ?? '');
  const [photos, setPhotos] = useState<Photo[]>(event?.photo ? [{ path: event.photo, uri: photoUrl(event.photo) }] : []);
  const [cost, setCost] = useState<keyof typeof costOptions>(event && !event.is_free ? 'paid' : 'free');
  const [costNote, setCostNote] = useState(event?.cost_note ?? '');
  const [requirements, setRequirements] = useState(event?.requirements ?? '');
  const [registration, setRegistration] = useState<keyof typeof registrationOptions>(event?.requires_registration ? 'yes' : 'no');
  const [capacity, setCapacity] = useState(event?.capacity ? String(event.capacity) : '');
  const [topic, setTopic] = useState(event?.topic ?? '');
  const [instructor, setInstructor] = useState(event?.instructor ?? '');
  const [level, setLevel] = useState<keyof typeof levelLabels>(event?.level ?? 'basico');
  const [modality, setModality] = useState<keyof typeof modalityLabels>(event?.modality ?? 'presencial');
  const [materials, setMaterials] = useState(event?.materials ?? '');
  const [deadlineDay, setDeadlineDay] = useState(event?.registration_deadline ? dayKey(new Date(event.registration_deadline)) : '');
  const [fieldErrors, setFieldErrors] = useState<EventFieldErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preparingPhotos, setPreparingPhotos] = useState(false);

  async function submit() {
    if (preparingPhotos || busy) return;
    setError('');
    const isFree = cost === 'free';
    const requiresRegistration = isWorkshop || registration === 'yes';
    const nextFieldErrors = collectEventFieldErrors({
      isWorkshop,
      title,
      topic,
      instructor,
      organizerName,
      description,
      day,
      startTime,
      endTime,
      place,
      isFree,
      costNote,
      requiresRegistration,
      capacity,
    });
    setFieldErrors(nextFieldErrors);

    try {
      const dates = validateEvent({
        title: title.trim(),
        organizerName: organizerName.trim(),
        description: description.trim(),
        place: place.trim(),
        day,
        startTime: startTime.trim(),
        endTime: endTime.trim(),
        isFree,
        costNote: costNote.trim(),
      });
      const workshop = isWorkshop
        ? {
            kind: 'workshop' as const,
            category: 'taller' as const,
            capacity: validateWorkshop({ topic: topic.trim(), instructor: instructor.trim(), capacity: capacity.trim() }),
            topic: topic.trim(),
            instructor: instructor.trim(),
            level,
            modality,
            materials: materials.trim(),
            registration_deadline: deadlineFrom(deadlineDay, dates.start).toISOString(),
          }
        : { kind: 'event' as const, category, capacity: requiresRegistration ? parseCapacity(capacity.trim()) : null };

      if (Object.keys(nextFieldErrors).length > 0) {
        setError('Revisa los campos marcados antes de guardar.');
        return;
      }

      setBusy(true);
      const savedId = await saveEvent(
        {
          title: title.trim(),
          organizer_name: organizerName.trim(),
          description: description.trim(),
          starts_at: dates.start.toISOString(),
          ends_at: dates.end.toISOString(),
          place: place.trim(),
          photo: photos[0] ?? null,
          is_free: isFree,
          cost_note: isFree ? '' : costNote.trim(),
          requirements: requirements.trim(),
          requires_registration: requiresRegistration,
          ...workshop,
        },
        id,
      );
      await cache.invalidateQueries({ queryKey: [isWorkshop ? 'workshops' : 'events'] });
      await cache.invalidateQueries({ queryKey: ['event', savedId] });
      router.replace({ pathname: '/comunidad/eventos/[id]', params: { id: savedId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-5 pb-12">
        {!isWorkshop && <ChoiceChips label="Tipo" options={categoryLabels} value={category} onChange={setCategory} />}
        <FormField
          label="Nombre"
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
          }}
          error={fieldErrors.title}
          maxLength={100}
          placeholder={isWorkshop ? 'Ej. Taller básico de reparación de bicicletas' : 'Ej. Campaña de evaluación visual'}
        />
        {isWorkshop && (
          <>
            <FormField
              label="Tema"
              value={topic}
              onChangeText={(v) => {
                setTopic(v);
                if (fieldErrors.topic) setFieldErrors((prev) => ({ ...prev, topic: undefined }));
              }}
              error={fieldErrors.topic}
              maxLength={100}
              placeholder="Ej. Mecánica de bicicletas"
            />
            <FormField
              label="Instructor"
              value={instructor}
              onChangeText={(v) => {
                setInstructor(v);
                if (fieldErrors.instructor) setFieldErrors((prev) => ({ ...prev, instructor: undefined }));
              }}
              error={fieldErrors.instructor}
              maxLength={100}
            />
            <ChoiceChips label="Nivel" options={levelLabels} value={level} onChange={setLevel} />
            <ChoiceChips label="Modalidad" options={modalityLabels} value={modality} onChange={setModality} />
          </>
        )}
        <FormField
          label="Organizador"
          value={organizerName}
          onChangeText={(v) => {
            setOrganizerName(v);
            if (fieldErrors.organizerName) setFieldErrors((prev) => ({ ...prev, organizerName: undefined }));
          }}
          error={fieldErrors.organizerName}
          maxLength={100}
          placeholder="Persona, institución o grupo"
        />
        <FormField
          label="Descripción"
          value={description}
          onChangeText={(v) => {
            setDescription(v);
            if (fieldErrors.description) setFieldErrors((prev) => ({ ...prev, description: undefined }));
          }}
          error={fieldErrors.description}
          maxLength={2000}
          multiline
        />
        <Text style={{ color: theme.text }} className="mb-2 font-medium text-sm">
          Día
        </Text>
        <DayStrip
          days={days}
          selected={day}
          onSelect={(v) => {
            setDay(v);
            if (fieldErrors.day) setFieldErrors((prev) => ({ ...prev, day: undefined }));
          }}
        />
        {Boolean(fieldErrors.day) && (
          <Text style={{ color: theme.red }} className="mt-1.5 font-sans text-xs">
            {fieldErrors.day}
          </Text>
        )}
        <View className="mt-4 flex-row gap-3">
          <View className="flex-1">
            <FormField
              label="Hora de inicio"
              value={startTime}
              onChangeText={(v) => {
                setStartTime(formatTimeInput(v));
                if (fieldErrors.startTime) setFieldErrors((prev) => ({ ...prev, startTime: undefined }));
              }}
              error={fieldErrors.startTime}
              keyboardType="number-pad"
              maxLength={5}
              placeholder="09:00"
            />
          </View>
          <View className="flex-1">
            <FormField
              label="Hora de fin"
              value={endTime}
              onChangeText={(v) => {
                setEndTime(formatTimeInput(v));
                if (fieldErrors.endTime) setFieldErrors((prev) => ({ ...prev, endTime: undefined }));
              }}
              error={fieldErrors.endTime}
              keyboardType="number-pad"
              maxLength={5}
              placeholder="13:00"
            />
          </View>
        </View>
        <FormField
          label={isWorkshop && modality === 'virtual' ? 'Plataforma o enlace' : 'Lugar'}
          value={place}
          onChangeText={(v) => {
            setPlace(v);
            if (fieldErrors.place) setFieldErrors((prev) => ({ ...prev, place: undefined }));
          }}
          error={fieldErrors.place}
          maxLength={200}
          placeholder={isWorkshop && modality === 'virtual' ? 'Ej. Google Meet, el enlace se envía a inscritos' : 'Ej. Plaza de Armas de Bagua'}
        />
        {isWorkshop && (
          <FormField
            label="Materiales necesarios (opcional)"
            value={materials}
            onChangeText={setMaterials}
            maxLength={500}
            multiline
            placeholder="Ej. Traer tu bicicleta y una llave inglesa"
          />
        )}
        <PhotoPicker onProcessingChange={setPreparingPhotos} label="Imagen (opcional)" max={1} photos={photos} onChange={setPhotos} onError={setError} />
        <ChoiceChips label="Costo" options={costOptions} value={cost} onChange={setCost} />
        {cost === 'paid' && (
          <FormField
            label="¿Cuánto cuesta?"
            value={costNote}
            onChangeText={(v) => {
              setCostNote(v);
              if (fieldErrors.costNote) setFieldErrors((prev) => ({ ...prev, costNote: undefined }));
            }}
            error={fieldErrors.costNote}
            maxLength={100}
            placeholder="Ej. S/ 5 por persona, se paga en el lugar"
          />
        )}
        <FormField
          label="Requisitos (opcional)"
          value={requirements}
          onChangeText={setRequirements}
          maxLength={500}
          multiline
          placeholder="Ej. Traer DNI, ropa cómoda"
        />
        {isWorkshop ? (
          <>
            <FormField
              label="Cupos"
              value={capacity}
              onChangeText={(v) => {
                setCapacity(v.replace(/[^0-9]/g, ''));
                if (fieldErrors.capacity) setFieldErrors((prev) => ({ ...prev, capacity: undefined }));
              }}
              error={fieldErrors.capacity}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="Ej. 15"
            />
            <Text style={{ color: theme.text }} className="mb-2 font-medium text-sm">
              Cierre de inscripción
            </Text>
            <DayStrip days={days} selected={deadlineDay} onSelect={setDeadlineDay} />
            <View className="h-4" />
          </>
        ) : (
          <>
            <ChoiceChips label="¿Necesita inscripción?" options={registrationOptions} value={registration} onChange={setRegistration} />
            {registration === 'yes' && (
              <FormField
                label="Capacidad (opcional)"
                value={capacity}
                onChangeText={(v) => {
                  setCapacity(v.replace(/[^0-9]/g, ''));
                  if (fieldErrors.capacity) setFieldErrors((prev) => ({ ...prev, capacity: undefined }));
                }}
                error={fieldErrors.capacity}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="Déjalo vacío si no hay límite"
              />
            )}
          </>
        )}
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={{ color: theme.red }} className="mb-3 font-sans text-sm">
            {error}
          </Text>
        )}
        <PrimaryButton disabled={preparingPhotos} label={id ? 'Guardar cambios' : isWorkshop ? 'Publicar taller' : 'Publicar evento'} loading={busy} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}