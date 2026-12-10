import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/empty-state';
import { ScreenHeader } from '@/components/screen-header';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-provider';
import { eventPhase, seatsInfo } from '@/features/comunidad/eventos/model';
import { fetchAttendees, fetchEvent, setAttendance, type Attendee } from '@/features/comunidad/eventos/api';
import { ActionFeedback } from '@/features/comunidad/components';
import { useCommunityAction } from '@/features/comunidad/use-action';
import { formatRelativeDate } from '@/utils/format';

export default function AttendeesScreen() {
  const theme = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const event = useQuery({ queryKey: ['event', id], queryFn: () => fetchEvent(id) });
  const attendees = useQuery({ queryKey: ['attendees', id], queryFn: () => fetchAttendees(id), enabled: Boolean(event.data) });
  const action = useCommunityAction([['attendees', id]]);

  if (event.isLoading || attendees.isLoading) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: theme.background }}>
        <ScreenHeader title="Inscritos" showBack />
        <ActivityIndicator className="mt-10" color={theme.red} />
      </SafeAreaView>
    );
  }
  if (!event.data || event.data.organizer_id !== session?.user.id) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: theme.background }}>
        <ScreenHeader title="Inscritos" showBack />
        <EmptyState icon="lock-closed-outline" title="Solo para quien organiza" description="La lista de inscritos es privada." />
      </SafeAreaView>
    );
  }

  const active = (attendees.data ?? []).filter((item) => item.status === 'active');
  const cancelled = (attendees.data ?? []).filter((item) => item.status === 'cancelled').length;
  const started = eventPhase(event.data) !== 'upcoming';
  const attended = active.filter((item) => item.attended).length;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenHeader title="Inscritos" showBack />
      <FlatList
        data={active}
        keyExtractor={(item) => item.id}
        contentContainerClassName="gap-3 p-5 pb-12"
        refreshing={attendees.isRefetching}
        onRefresh={() => void attendees.refetch()}
        ListHeaderComponent={
          <View
            style={{
              marginBottom: 4,
              borderRadius: 16,
              backgroundColor: theme.surface,
              borderWidth: theme.isDark ? 1 : 0,
              borderColor: theme.border,
              padding: 16,
            }}
          >
            <Text style={{ color: theme.navy }} className="font-display text-xl">
              {event.data.title}
            </Text>
            <Text style={{ color: theme.text }} className="mt-1 font-sans text-sm">
              {active.length} {active.length === 1 ? 'inscrito' : 'inscritos'}
              {event.data.capacity ? ` · ${seatsInfo(event.data).text}` : ''}
            </Text>
            {started && (
              <Text style={{ color: theme.success }} className="mt-1 font-sans text-sm">
                {attended} {attended === 1 ? 'asistió' : 'asistieron'}
              </Text>
            )}
            {cancelled > 0 && (
              <Text style={{ color: theme.muted }} className="mt-1 font-sans text-xs">
                {cancelled} cancelaron su inscripción
              </Text>
            )}
            <Text style={{ color: theme.muted }} className="mt-2 font-sans text-xs">
              {started ? 'Marca quién llegó. Estar inscrito no significa haber asistido.' : 'Podrás marcar la asistencia cuando empiece el evento.'}
            </Text>
            <ActionFeedback error={action.error} notice={action.notice} />
          </View>
        }
        ListEmptyComponent={<EmptyState icon="people-outline" title="Aún no hay inscritos" description="Cuando alguien se inscriba aparecerá aquí." />}
        renderItem={({ item }) => <AttendeeRow attendee={item} canMark={started} busy={action.busy} onMark={(value) => void action.run(() => setAttendance(item.id, value))} />}
      />
    </SafeAreaView>
  );
}

function AttendeeRow({ attendee, canMark, busy, onMark }: { attendee: Attendee; canMark: boolean; busy: boolean; onMark: (attended: boolean) => void }) {
  const theme = useAppTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        backgroundColor: theme.surface,
        borderWidth: theme.isDark ? 1 : 0,
        borderColor: theme.border,
        padding: 12,
      }}
    >
      <Avatar name={attendee.name} size={42} />
      <View className="ml-3 flex-1">
        <Text style={{ color: theme.text }} className="font-medium">
          {attendee.name}
        </Text>
        <Text style={{ color: theme.muted }} className="font-sans text-xs">
          Se inscribió {formatRelativeDate(attendee.created_at)}
        </Text>
      </View>
      {canMark && (
        <View className="flex-row gap-2">
          <AttendanceButton label="Asistió" active={attendee.attended === true} disabled={busy} onPress={() => onMark(true)} />
          <AttendanceButton label="No vino" active={attendee.attended === false} disabled={busy} onPress={() => onMark(false)} />
        </View>
      )}
    </View>
  );
}

function AttendanceButton({ label, active, disabled, onPress }: { label: string; active: boolean; disabled: boolean; onPress: () => void }) {
  const theme = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      disabled={disabled}
      onPress={onPress}
      style={{
        borderRadius: 999,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: active ? theme.navy : theme.surface,
        borderColor: active ? theme.navy : theme.border,
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: '500',
          color: active ? (theme.isDark ? '#0F172A' : '#FFFFFF') : theme.navy,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}