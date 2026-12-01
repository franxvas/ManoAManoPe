import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { useAppTheme } from '@/constants/theme';
import { useProtectedAction } from '@/hooks/use-protected-action';
import { registrationClosed } from '../talleres/model';
import { eventPhase, seatsInfo, type CommunityEvent } from './model';
import { cancelRegistration, isRegistered, registerForEvent } from './api';
import { ActionFeedback } from '../components';
import { useCommunityAction } from '../use-action';

export function RegistrationPanel({ event, userId }: { event: CommunityEvent; userId?: string }) {
  const theme = useAppTheme();
  const protect = useProtectedAction();
  const registered = useQuery({ queryKey: ['event-registration', event.id, userId], queryFn: () => isRegistered(event.id, userId!), enabled: Boolean(userId) });
  const action = useCommunityAction([['event-registration', event.id], ['event', event.id], ['events'], ['workshops']]);
  const finished = eventPhase(event) === 'finished';
  const closed = registrationClosed(event);
  const seats = seatsInfo(event);

  const panelStyle = {
    marginTop: 12,
    backgroundColor: theme.surface,
    borderTopWidth: theme.isDark ? 1 : 0,
    borderBottomWidth: theme.isDark ? 1 : 0,
    borderColor: theme.border,
    padding: 20,
  };

  if (!event.requires_registration) {
    return (
      <View style={panelStyle}>
        <Text style={{ color: theme.text }} className="font-medium">
          No necesita inscripción
        </Text>
        <Text style={{ color: theme.muted }} className="mt-1 font-sans text-sm">
          {finished ? 'Este evento ya finalizó.' : 'Solo acércate en el horario indicado.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={panelStyle}>
      <Text style={{ color: theme.navy }} className="font-display text-xl">
        Inscripción
      </Text>
      <Text
        style={{ color: seats.full ? theme.red : theme.success }}
        className="mt-1 font-medium text-sm"
      >
        {seats.text}
      </Text>
      {finished ? (
        <Text style={{ color: theme.muted }} className="mt-3 font-sans text-sm">
          Este evento ya finalizó. Estar inscrito no significa que se haya asistido.
        </Text>
      ) : event.organizer_id === userId ? (
        <Text style={{ color: theme.muted }} className="mt-3 font-sans text-sm">
          Eres quien organiza este evento.
        </Text>
      ) : registered.data ? (
        <>
          <Text style={{ color: theme.text }} className="mt-3 font-sans text-sm">
            Ya estás inscrito.
          </Text>
          <PrimaryButton
            className="mt-3"
            variant="outline"
            label="Cancelar mi inscripción"
            loading={action.busy}
            onPress={() =>
              void action.run(() => cancelRegistration(event.id), {
                confirm: {
                  title: 'Cancelar inscripción',
                  message: 'Tu cupo quedará libre para otra persona.',
                  confirmLabel: 'Cancelar inscripción',
                },
                success: 'Cancelaste tu inscripción.',
              })
            }
          />
        </>
      ) : closed ? (
        <Text style={{ color: theme.muted }} className="mt-3 font-sans text-sm">
          Las inscripciones ya cerraron.
        </Text>
      ) : (
        <PrimaryButton
          className="mt-3"
          label={seats.full ? 'Sin cupos' : 'Inscribirme'}
          disabled={seats.full || registered.isLoading}
          loading={action.busy}
          onPress={() =>
            protect(() =>
              void action.run(() => registerForEvent(event.id), {
                success: '¡Listo, ya estás inscrito!',
              }),
            )
          }
        />
      )}
      <ActionFeedback error={action.error} notice={action.notice} />
    </View>
  );
}