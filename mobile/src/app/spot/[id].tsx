import { useCallback } from 'react';
import { Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApp } from '../../lib/app-context';
import { dateTimeOf } from '../../lib/format';
import { invalidate, useCachedQuery } from '../../lib/query';
import type { Conditions } from '../../lib/types';
import { ConditionsCard } from '../../components/ConditionsCard';
import { ForecastChart } from '../../components/ForecastChart';
import { SunMoonCard } from '../../components/SunMoonCard';
import { Windows } from '../../components/Windows';
import { Banner, Button, Loading, s } from '../../components/ui';

export default function SpotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useApp();
  const q = useCachedQuery<Conditions>(`conditions:${id}`, () => api.conditions(id));
  const c = q.data;

  const refresh = useCallback(() => q.reload(), [q]);

  function remove() {
    Alert.alert(t('deleteSpotQ'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'), style: 'destructive', onPress: async () => {
          await api.deleteSpot(id);
          invalidate('spots');
          router.back();
        },
      },
    ]);
  }

  if (!c) {
    return q.loading ? <Loading text={t('loading')} /> : (
      <View style={[s.screen, s.scroll]}>
        <Banner kind="error" text={q.error?.message ?? t('error')} />
        <Button title={t('retry')} onPress={refresh} />
      </View>
    );
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.scroll} refreshControl={<RefreshControl refreshing={q.loading} onRefresh={refresh} />}>
      <Stack.Screen options={{ title: c.spot.name }} />
      {q.offlineSince && <Banner text={t('offlineBanner', { time: dateTimeOf(q.offlineSince, lang) })} />}
      {c.stale && <Banner text={t('staleBanner', { time: dateTimeOf(c.fetchedAt, lang) })} />}
      {c.spot.notes ? <Text style={s.muted}>{c.spot.notes}</Text> : null}

      {c.now && <ConditionsCard now={c.now} />}
      <Windows days={c.days} />
      <ForecastChart hours={c.hours} maxWindKmh={c.limits.maxWindKmh} maxWaveM={c.limits.maxWaveM} />
      <SunMoonCard lat={c.spot.lat} lon={c.spot.lon} />

      <Button title={t('logCatch')} onPress={() => router.push({ pathname: '/catch/new', params: { spotId: c.spot.id } })} />
      {c.spot.isMine && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Button kind="secondary" title={t('edit')} onPress={() => router.push({ pathname: '/spot/edit', params: { id: c.spot.id } })} /></View>
          <View style={{ flex: 1 }}><Button kind="danger" title={t('delete')} onPress={remove} /></View>
        </View>
      )}

      <Text style={s.small}>{t('updated', { time: dateTimeOf(c.fetchedAt, lang) })}</Text>
      <Text style={s.small}>{t('safety')}</Text>
      <Text style={s.small}>{t('attribution')}</Text>
    </ScrollView>
  );
}
